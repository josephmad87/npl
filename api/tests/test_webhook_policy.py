"""Keep inbound provider callbacks out of the ordinary browser and mobile API."""

import re

from fastapi import FastAPI
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from app.api.deps import get_current_supporter, get_current_user
from app.api.v1 import auth, public_routes, supporter_routes
from app.main import app, settings


# These existing POSTs accept first-party input without requiring a logged-in user.
# An external event receiver must have its own verification contract and tests.
PUBLIC_FORMS = {
    "/auth/login": auth.login,
    # First-party MFA forms require a signed, purpose-specific challenge, before a session exists.
    "/auth/mfa/enroll": auth.enroll_mfa,
    "/auth/mfa/confirm-enrollment": auth.confirm_mfa_enrollment,
    "/auth/mfa/verify": auth.verify_mfa_login,
    "/auth/logout": auth.logout,
    "/auth/refresh": auth.refresh,
    "/supporters/auth/register": supporter_routes.register_supporter,
    "/supporters/auth/login": supporter_routes.login_supporter,
    "/supporters/auth/refresh": supporter_routes.refresh_supporter,
    "/supporters/engagement": supporter_routes.record_engagement,
    "/public/contact": public_routes.submit_contact_message,
    "/public/merchandise/orders": public_routes.submit_merchandise_order,
}

CALLBACK = re.compile(
    r"(?:^|[/_.-])(?:web[-_]?hooks?|hooks?|callbacks?|postbacks?|ipn|payments?|paynow|stripe|paypal|"
    r"provider[-_]?events?|server[-_]?notifications?)(?:$|[/_.-])",
    re.IGNORECASE,
)


def _requires_login(dependant):
    # Writer permissions also depend on get_current_user. Optional sign-in does not count.
    return any(
        child.call in (get_current_user, get_current_supporter) or _requires_login(child)
        for child in getattr(dependant, "dependencies", ())
    )


def _unreviewed_routes(application):
    # Inspect actual registrations, including endpoints hidden from OpenAPI.
    for route in application.routes:
        if isinstance(route, Mount) and not isinstance(route.app, StaticFiles):
            yield f"Mount {route.path}"
        if not isinstance(route, Route):
            continue
        for method in sorted(route.methods or {"*"}):
            if CALLBACK.search(route.path) or CALLBACK.search(route.name):
                yield f"{method} {route.path}"
            elif method not in {"GET", "HEAD", "OPTIONS"} and not _requires_login(getattr(route, "dependant", None)):
                path = route.path.removeprefix(settings.api_v1_prefix)
                if method != "POST" or PUBLIC_FORMS.get(path) is not route.endpoint:
                    yield f"{method} {route.path}"


def test_no_unreviewed_inbound_callbacks():
    unexpected = list(_unreviewed_routes(app))
    assert not unexpected, (
        f"Review new inbound routes {unexpected}. For a provider callback, test provider-specific signature "
        "verification over the original payload before side effects, reject missing or invalid signatures and "
        "stale events, and enforce durable duplicate-event protection. Do not add callbacks to PUBLIC_FORMS."
    )


def test_guard_catches_hidden_callbacks_and_unclassified_writes():
    sample = FastAPI()

    @sample.get("/payment/callback", include_in_schema=False)
    @sample.post("/incoming", include_in_schema=False)
    def receiver():
        pass

    assert set(_unreviewed_routes(sample)) == {"GET /payment/callback", "POST /incoming"}
