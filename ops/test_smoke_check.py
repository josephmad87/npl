"""Local checks for live and off-season monitoring. No network requests."""

import io
import json
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

import smoke_check

PUBLIC = "https://public.test/"
ADMIN = "https://admin.test/"
API = "https://api.test/"
PRODUCTION = ["--public-url", PUBLIC, "--admin-url", ADMIN, "--api-url", API]
ARCHIVE = ["--production-mode", "archive"]
CONFIG = PUBLIC + "archive/config.json"
MANIFEST = PUBLIC + "archive/manifest.json"
CAPTURE = "2026-12-09T13:23:12Z"


class SmokeTests(unittest.TestCase):
    def setUp(self):
        self.urls = []
        self.responses = {
            PUBLIC: (200, '<div id="root">'),
            PUBLIC + "sitemap.xml": (200, "<urlset></urlset>"),
            PUBLIC + "codex-smoke-missing-page": (404, 'name="robots" content="noindex,follow"'),
            ADMIN: (200, '<div id="root">'),
            CONFIG: (200, {"mode": "archive", "capturedAt": CAPTURE}),
            MANIFEST: (200, {
                "capturedAt": CAPTURE, "lists": {"results": "list-results.json"}, "resources": {"/news/one": "1.json"},
            }),
            API + "health/live": (200, {"status": "ok"}),
            API + "health/ready": (200, {"status": "ok"}),
        }

    def respond(self, request, timeout):
        self.urls.append(request.full_url)
        status, body = self.responses[request.full_url]
        response = io.BytesIO((body if isinstance(body, str) else json.dumps(body)).encode())
        response.status = status
        response.headers = {
            "Content-Security-Policy": "default-src 'self'",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
        }
        return response

    def run_checks(self, *args):
        with (
            patch.object(sys, "argv", ["smoke_check.py", "--attempts", "1", *args]),
            patch.object(smoke_check, "urlopen", self.respond),
            redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()),
        ):
            smoke_check.main()

    def test_live_service_is_checked_by_default(self):
        self.responses[API + "health/live"] = (503, "offline")
        with self.assertRaises(SystemExit):
            self.run_checks(*PRODUCTION)
        self.assertNotIn(CONFIG, self.urls)
        self.assertIn(API + "health/ready", self.urls)

    def test_archive_skips_only_api_probes(self):
        self.run_checks(*PRODUCTION, *ARCHIVE)
        self.assertCountEqual(self.urls, [
            PUBLIC, PUBLIC + "sitemap.xml", PUBLIC + "codex-smoke-missing-page", ADMIN, CONFIG, MANIFEST,
        ])

    def test_critical_archive_failure_is_not_hidden(self):
        for url, response in [
            (ADMIN, (503, "")), (MANIFEST, (200, "<html>")), (PUBLIC, (500, "")),
            (MANIFEST, (200, {"capturedAt": "stale", "resources": {"x": "y"}, "lists": {"results": "foo"}})),
            (MANIFEST, (200, {"capturedAt": CAPTURE, "resources": {}, "lists": {"results": "foo"}})),
        ]:
            with self.subTest(url=url), patch.dict(self.responses, {url: response}), self.assertRaises(SystemExit):
                self.run_checks(*PRODUCTION, *ARCHIVE)

    def test_invalid_config_fails_and_keeps_both_api_probes(self):
        for response in [(404, ""), (200, []), (200, {"mode": "archive"}), (200, {"mode": "maintenance"})]:
            with self.subTest(response=response), patch.dict(self.responses, {CONFIG: response}):
                self.urls.clear()
                with self.assertRaises(SystemExit):
                    self.run_checks(*PRODUCTION, *ARCHIVE)
                self.assertIn(API + "health/live", self.urls)
                self.assertIn(API + "health/ready", self.urls)

    def test_publishing_live_mode_reenables_api_probes(self):
        self.responses[CONFIG] = (200, {"mode": "live"})
        self.run_checks(*PRODUCTION, *ARCHIVE)
        self.assertNotIn(MANIFEST, self.urls)
        self.assertIn(API + "health/live", self.urls)
        self.assertIn(API + "health/ready", self.urls)

    def test_cannot_skip_an_api_only_check_or_a_preview(self):
        with self.assertRaises(SystemExit):
            self.run_checks(*ARCHIVE, "--api-url", API)
        with self.assertRaises(SystemExit):
            self.run_checks(*ARCHIVE, *PRODUCTION, "--site-url", PUBLIC)
        self.assertFalse(self.urls)
        self.run_checks("--api-url", API)
        self.assertCountEqual(self.urls, [API + "health/live", API + "health/ready"])
