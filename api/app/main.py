from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError, SQLAlchemyError
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.observability import configure_error_monitoring
from app.db.session import engine
from app.services.rate_limit import check_rate_limit

settings = get_settings()
configure_error_monitoring(settings)

app = FastAPI(
    title=settings.app_name,
    description="Zimbabwe Cricket NPL CMS API (from SRS).",
    version="0.1.0",
    openapi_url=None if settings.app_environment == "production" else f"{settings.api_v1_prefix}/openapi.json",
    docs_url=None if settings.app_environment == "production" else f"{settings.api_v1_prefix}/docs",
    redoc_url=None if settings.app_environment == "production" else f"{settings.api_v1_prefix}/redoc",
)

def cors_policy(environment: str, origins: str) -> dict:
    # The clients explicitly send bearer tokens. No ambient cookies are needed.
    return {
        "allow_origins": [o.strip().rstrip("/") for o in origins.split(",") if o.strip() and "*" not in o],
        "allow_origin_regex": (
            r"^https://[a-z0-9-]+--npl-(website|admin)\.netlify\.app$"
            if environment in {"test", "ci", "development"} else None
        ),
        "allow_credentials": False,
        "expose_headers": ["Retry-After"],
    }



@app.middleware("http")
async def request_limits(request: Request, call_next):
    try:
        path = request.url.path.rstrip("/")
        prefix = settings.api_v1_prefix
        if path.startswith(prefix + "/"):
            if request.method in {"GET", "HEAD"}:
                check_rate_limit(request, scope="api-read", limit=1200, window_seconds=60)
            else:
                check_rate_limit(request, scope="api-write", limit=300, window_seconds=60)
            if "ai" in path[len(prefix):].lower().split("/"):
                check_rate_limit(request, scope="ai", limit=10, window_seconds=60)
        if request.method == "POST":
            if path == f"{prefix}/auth/login":
                check_rate_limit(request, scope="auth-login", limit=20, window_seconds=15 * 60)
            elif path in {
                f"{prefix}/auth/mfa/enroll",
                f"{prefix}/auth/mfa/confirm-enrollment",
                f"{prefix}/auth/mfa/verify",
            }:
                check_rate_limit(request, scope="auth-mfa", limit=20, window_seconds=15 * 60)
            elif path == f"{prefix}/auth/refresh":
                check_rate_limit(request, scope="auth-refresh", limit=120, window_seconds=15 * 60)
            elif path == f"{prefix}/supporters/auth/refresh":
                check_rate_limit(request, scope="supporter-refresh", limit=120, window_seconds=15 * 60)
            elif path == f"{prefix}/public/contact":
                check_rate_limit(request, scope="contact-form", limit=5, window_seconds=60 * 60)
            elif path == f"{prefix}/public/merchandise/orders":
                check_rate_limit(request, scope="merchandise-order", limit=10, window_seconds=60 * 60)
            elif path.startswith(f"{prefix}/public/matches/") and path.endswith("/fan-player-vote"):
                check_rate_limit(request, scope="fan-player-vote", limit=30, window_seconds=60)
            elif path == f"{prefix}/supporters/auth/register":
                check_rate_limit(request, scope="supporter-register", limit=5, window_seconds=60 * 60)
            elif path == f"{prefix}/supporters/auth/login":
                check_rate_limit(request, scope="supporter-login", limit=20, window_seconds=15 * 60)
            elif path == f"{prefix}/supporters/engagement":
                check_rate_limit(request, scope="fan-engagement", limit=120, window_seconds=60)
        response = await call_next(request)
    except HTTPException as exc:
        response = JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=exc.headers,
        )
    return response


async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if settings.app_environment == "production" or request.url.path not in {app.docs_url, app.redoc_url}:
        response.headers["Content-Security-Policy"] = "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    if request.url.path.startswith(f"{settings.api_v1_prefix}/media/"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
        if response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    if request.url.path.startswith(f"{settings.api_v1_prefix}/auth") or request.url.path.startswith(
        f"{settings.api_v1_prefix}/supporters"
    ):
        response.headers["Cache-Control"] = "no-store"
    public_prefix = f"{settings.api_v1_prefix}/public"
    if request.method == "GET" and response.status_code < 400 and request.url.path.startswith(public_prefix):
        if (
            request.url.path.endswith("/live")
            or request.url.path.endswith("/fan-player-vote")
            or "/merchandise/order-tracking/" in request.url.path
            or request.url.path == f"{public_prefix}/homepage-news"
        ):
            response.headers["Cache-Control"] = "no-store"
        elif request.url.path == f"{public_prefix}/homepage":
            response.headers["Cache-Control"] = "public, max-age=30, s-maxage=60, stale-while-revalidate=300"
        elif request.url.path in {
            f"{public_prefix}/navigation",
            f"{public_prefix}/hero-images",
        }:
            response.headers["Cache-Control"] = "public, max-age=300, s-maxage=600, stale-while-revalidate=1800"
        elif request.url.path in {
            f"{public_prefix}/fixtures",
            f"{public_prefix}/results",
        }:
            response.headers["Cache-Control"] = "public, max-age=30, s-maxage=60, stale-while-revalidate=300"
    if settings.app_environment == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# Compress larger API responses before sending them over slower connections.
app.add_middleware(GZipMiddleware, minimum_size=1024)

# CORS wraps rate limits so allowed clients can read Retry-After.
app.add_middleware(
    CORSMiddleware,
    **cors_policy(settings.app_environment, settings.cors_origins),
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Accept",
        "Authorization",
        "Content-Type",
        "X-Score-Version",
        "X-Scoring-Session",
    ],
)

# Include CORS preflights and early rate-limit responses in the header policy.
app.middleware("http")(security_headers)
app.include_router(api_router, prefix=settings.api_v1_prefix)

_media_root = Path(settings.media_root)
if not _media_root.is_absolute():
    _media_root = Path.cwd() / _media_root
_media_root.mkdir(parents=True, exist_ok=True)
app.mount(
    f"{settings.api_v1_prefix}/media",
    StaticFiles(directory=str(_media_root)),
    name="media",
)


@app.exception_handler(ProgrammingError)
async def programming_error_handler(_request: Request, _exc: ProgrammingError) -> JSONResponse:
    """Return JSON (not uvicorn's plain 500) so CORS headers are applied and the admin UI can read the body."""
    return JSONResponse(
        status_code=503,
        content={
            "code": "database_schema_error",
            "message": "Database tables are missing or out of date. Run: alembic upgrade head",
        },
    )


@app.get("/health", tags=["health"], include_in_schema=False)
@app.get("/health/live", tags=["health"], include_in_schema=False)
def health_live() -> dict[str, str]:
    """Liveness probe: the API process is running and can answer requests."""
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"], include_in_schema=False)
def health_ready() -> JSONResponse:
    """Readiness probe: the API can make a minimal database query."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable", "checks": {"database": "failed"}},
        )

    return JSONResponse(
        status_code=200,
        content={"status": "ok", "checks": {"database": "ok"}},
    )
