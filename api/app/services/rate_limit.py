"""Bounded, rolling per-process limits. Each rule expires its own clients."""

from __future__ import annotations

import os
from collections import OrderedDict, deque
from ipaddress import ip_address
from math import ceil
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request, status

_MAX_CLIENTS_PER_RULE = 16_384
_attempts: dict[tuple[str, int], OrderedDict[str, deque[float]]] = {}
_lock = Lock()


def _client_key(request: Request) -> str:
    host = request.client.host if request.client else "unknown"
    # Heroku appends the connecting address on the right. Only use that hop
    # on a dyno when ASGI still reports the platform's internal router.
    if os.environ.get("DYNO") and request.headers.get("x-forwarded-for"):
        try:
            if ip_address(host).is_private:
                last_hop = request.headers.getlist("x-forwarded-for")[-1].rsplit(",", 1)[-1]
                return str(ip_address(last_hop.strip()))
        except ValueError:
            pass
    return host


def _limited(delay: float) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail={"code": "rate_limited", "message": "Too many requests. Please try again later."},
        headers={"Retry-After": str(max(1, ceil(delay))), "Cache-Control": "no-store"},
    )


def check_rate_limit(
    request: Request,
    *,
    scope: str,
    limit: int,
    window_seconds: int,
) -> None:
    key = _client_key(request)
    with _lock:
        now = monotonic()
        cutoff = now - window_seconds
        clients = _attempts.setdefault((scope, window_seconds), OrderedDict())
        # Last accepted request orders the clients within this window.
        while clients and next(iter(clients.values()))[-1] <= cutoff:
            clients.popitem(last=False)
        if key not in clients and len(clients) >= _MAX_CLIENTS_PER_RULE:
            raise _limited(next(iter(clients.values()))[-1] - cutoff)
        entries = clients.setdefault(key, deque())
        while entries and entries[0] <= cutoff:
            entries.popleft()
        if len(entries) >= limit:
            raise _limited(entries[0] - cutoff)
        entries.append(now)
        clients.move_to_end(key)


def clear_rate_limits() -> None:
    """Clear process-local counters (used by tests)."""
    with _lock:
        _attempts.clear()
