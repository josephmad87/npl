# Application security controls

## Deployed API configuration

Set `APP_ENVIRONMENT=production` in production and `APP_ENVIRONMENT=staging` in staging. The API now refuses to start in either environment when:

- `SECRET_KEY` is a placeholder or shorter than 32 characters;
- `DATABASE_URL` is the local/default database;
- `CORS_ORIGINS` is empty or contains `*`;
- a production browser origin or `PUBLIC_BASE_URL` is not HTTPS; or
- only part of the Supabase Storage configuration is present.

Generate separate secrets for staging and production. Never copy the production JWT or Supabase service-role key into Netlify browser variables.

Production and staging accept explicit browser origins only. List any reviewed preview URL individually in `CORS_ORIGINS`. The local and CI preview pattern is disabled on deployed environments. The API uses explicit authorization headers without cross-origin cookies.

When moving the API, update the approved origins in `website/netlify/edge-functions/link-preview.js` and the two Netlify CSP connection lists alongside the API environment setting. The static archive has a separate manual deployment and uses same-origin data.

## HTML and browser controls

Rich article and legal-page HTML is allow-list sanitised at API input/output and again before browser rendering. Netlify responses enforce CSP, frame denial, MIME sniffing protection, a permissions policy, a strict referrer policy and HSTS. API media responses use a sandboxed CSP so a legacy uploaded active document cannot run in the API origin.

## Authentication and anonymous forms

All `/admin` API routes continue to require JWT authentication and role checks. Login, token refresh, contact, merchandise order and fan-vote POST requests are rate-limited before request-body parsing. The repository limiter is deliberately dependency-free and process-local; retain platform/CDN rate limiting as the outer layer before scaling the API to multiple workers or instances.

The Heroku limiter uses the final address appended by the router when running on a dyno with a private ASGI peer. Elsewhere, configure the trusted ASGI proxy explicitly. API reads and writes use separate rolling counters. The 429 response exposes Retry-After to approved browser clients. Current limits per client are:

- API reads 1,200 per minute and writes 300 per minute, excluding health checks
- routes with an `ai` path segment 10 per minute if added in future
- supporter signup 5 per hour
- supporter engagement 120 per minute

- login: 20 requests per 15 minutes;
- refresh: 120 requests per 15 minutes;
- contact: 5 requests per hour;
- merchandise orders: 10 requests per hour; and
- fan votes: 30 requests per minute.

## Server requests

Storage and push calls only use operator-configured HTTPS service endpoints. The API checks every resolved address and uses the approved numeric address directly while verifying the service TLS hostname. Redirects never receive credentials. Netlify page previews use only the approved public API path and fail closed on redirects. No AI endpoint currently exists.

## Uploads

Upload types are determined from file contents, not the supplied name. Images are limited to valid JPEG, PNG, GIF or WebP files, 15 MB, 12,000 pixels on either axis and 40 megapixels. SVG and other active formats are rejected. Gallery video signatures are checked and capped at 120 MB. Provider error bodies are not returned to users.

Keep the Supabase media bucket restricted to uploads made by the API service role. Browser clients must never receive the service-role key.
