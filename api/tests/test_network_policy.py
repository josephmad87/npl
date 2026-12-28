"""Local synthetic checks. No outbound requests or database connections."""

from contextlib import closing
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient

from app.main import app, cors_policy
from app.services import outbound, rate_limit
from starlette.middleware.cors import CORSMiddleware


def test_production_origins_are_explicit_and_bearer_only() -> None:
    policy = cors_policy("production", "https://admin.npl.co.zw,https://npl.co.zw")
    middleware = CORSMiddleware(app, **policy)
    assert middleware.is_allowed_origin("https://admin.npl.co.zw")
    assert not middleware.is_allowed_origin("https://stage-1--npl-admin.netlify.app")
    assert not middleware.is_allowed_origin("https://npl.co.zw.example.org")
    assert not policy["allow_credentials"]


def test_preflight_and_errors_also_receive_headers(monkeypatch) -> None:
    from app.main import settings
    monkeypatch.setattr(settings, "app_environment", "production")
    with TestClient(app) as client:
        for response in (
            client.options("/api/v1/auth/login", headers={
                "Origin": "https://example.org", "Access-Control-Request-Method": "POST",
            }),
            client.get("/api/v1/example-missing-resource"),
        ):
            assert response.headers["x-content-type-options"] == "nosniff"
            assert "default-src 'none'" in response.headers["Content-Security-Policy"]
            assert "max-age=31536000" in response.headers["Strict-Transport-Security"]


def test_limits_have_independent_expiry_and_bounded_state(monkeypatch) -> None:
    rate_limit.clear_rate_limits()
    monkeypatch.setattr(rate_limit, "_MAX_CLIENTS_PER_RULE", 1)
    request = Request({"type": "http", "client": ("203.0.113.10", 80), "headers": []})
    other = Request({"type": "http", "client": ("203.0.113.11", 80), "headers": []})
    clock = 10
    monkeypatch.setattr(rate_limit, "monotonic", lambda: clock)
    rate_limit.check_rate_limit(request, scope="long", limit=1, window_seconds=3600)
    rate_limit.check_rate_limit(request, scope="short", limit=1, window_seconds=60)
    clock += 61
    rate_limit.check_rate_limit(other, scope="short", limit=1, window_seconds=60)
    with pytest.raises(HTTPException) as error:
        rate_limit.check_rate_limit(request, scope="long", limit=1, window_seconds=3600)
    assert error.value.status_code == 429
    assert error.value.headers["Retry-After"] == "3539"
    rate_limit.clear_rate_limits()


@pytest.mark.parametrize("route,limit", [
    ("supporters/auth/register", 5), ("auth/login", 20), ("supporters/auth/login", 20),
    ("auth/mfa/enroll", 20), ("auth/mfa/confirm-enrollment", 20), ("auth/mfa/verify", 20),
    ("supporters/auth/refresh", 120), ("ai/future", 10),
])
def test_limits_apply_before_body_validation(route, limit) -> None:
    rate_limit.clear_rate_limits()
    try:
        with TestClient(app) as client:
            for _ in range(limit):
                assert client.post("/api/v1/" + route, json={}).status_code in (422, 404)
            blocked = client.post("/api/v1/" + route, json={})
            assert blocked.status_code == 429
            assert blocked.headers["Cache-Control"] == "no-store"
            assert int(blocked.headers["Retry-After"]) > 0
    finally:
        rate_limit.clear_rate_limits()


def test_service_uses_only_public_dns_and_rejects_mixed_answers(monkeypatch) -> None:
    def lookup(*args, **kwargs):
        return [(2, 1, 6, "", (addr, 443)) for addr in ("8.8.8.8", "127.0.0.1")]
    monkeypatch.setattr(outbound.socket, "getaddrinfo", lookup)
    monkeypatch.setattr(outbound.socket, "socket", lambda *_: pytest.fail("unexpected socket"))
    for url in ["http://example.org", "https://example.org", "https://example.org:8443"]:
        with pytest.raises(ValueError):
            outbound.post_service(url, data=b"{}", headers={})


def test_service_sends_once_without_following_redirects(monkeypatch) -> None:
    stub = MagicMock()
    stub.getaddrinfo.return_value = [(2, 1, 6, "", ("8.8.8.8", 443))]
    tls = MagicMock()
    connection = MagicMock()
    connection.getresponse.return_value = closing(type("Reply", (), {"status": 307, "close": lambda self: None})())
    monkeypatch.setattr(outbound, "socket", stub)
    monkeypatch.setattr(outbound.ssl, "create_default_context", lambda: tls)
    monkeypatch.setattr(outbound.http.client, "HTTPSConnection", lambda *a, **kw: closing(connection))
    assert outbound.post_service("https://example.org/publish", data=b"{}", headers={}) == 307
    stub.getaddrinfo.assert_called_once()
    stub.socket.return_value.__enter__.return_value.connect.assert_called_once_with(("8.8.8.8", 443))
    assert tls.wrap_socket.call_args.kwargs["server_hostname"] == "example.org"
    connection.request.assert_called_once_with("POST", "/publish", body=b"{}", headers={})
