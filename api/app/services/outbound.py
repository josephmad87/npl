"""HTTPS POST to operator-configured services. No redirects, proxies or second DNS lookup."""

from __future__ import annotations

import http.client
import ipaddress
import socket
import ssl
from urllib.parse import urlsplit


def _public_addresses(host: str):
    # Validate the entire answer before opening the socket. Pin the connection
    # to a validated numeric address, retaining the configured DNS name for TLS.
    entries = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    for _, _, _, _, address in entries:
        ip = ipaddress.ip_address(address[0])
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        if not ip.is_global or ip.is_multicast or ip.is_reserved:
            raise ValueError("Service must resolve only to public addresses")
    if not entries:
        raise ValueError("No service addresses")
    return entries


def post_service(url: str, *, data: bytes, headers: dict[str, str], timeout: int = 10) -> int:
    target = urlsplit(url)
    host = target.hostname
    if (target.scheme != "https" or not host or target.username is not None
            or target.port not in (None, 443) or target.fragment or "\\" in url
            or any(ord(c) < 33 or ord(c) == 127 for c in url)):
        raise ValueError("Expected a fixed HTTPS service URL")
    path = target.path or "/"
    if target.query:
        path += "?" + target.query
    addresses = _public_addresses(host)
    context = ssl.create_default_context()
    for index, (family, kind, protocol, _, address) in enumerate(addresses):
        with socket.socket(family, kind, protocol) as sock:
            sock.settimeout(timeout)
            try:
                sock.connect(address)
            except OSError:
                if index + 1 < len(addresses):
                    continue
                raise
            # http.client never automatically follows redirects. Do not retry
            # a POST once it could have reached the upstream.
            with http.client.HTTPSConnection(host, timeout=timeout, context=context) as connection:
                connection.sock = context.wrap_socket(sock, server_hostname=host)
                connection.request("POST", path, body=data, headers=headers)
                with connection.getresponse() as response:
                    return response.status
    raise OSError("Service connection unavailable")
