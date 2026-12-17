# Security Architecture — Nimbus OS

## Safeguards Implemented

1. **Cloudflare Access Edge + Worker Verification**:
   - Every `/api/v1/*` request (except `/api/v1/health`) verifies `Cf-Access-Jwt-Assertion` RS256 signatures using Web Crypto against `${CF_ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`, checks `aud` against `CF_ACCESS_AUD`, checks `exp`, and requires `payload.email` to match `OWNER_EMAIL`.
2. **Secret Isolation**:
   - `GITHUB_TOKEN` lives strictly in Cloudflare Worker Secrets (or server `.env` in local development). It is never serialized to frontend JS, URLs, or D1 tables.
3. **Path Traversal Confinement**:
   - `normalizeVirtualPath` (`shared/security.ts`) rejects `..`, `.`, null bytes, backslashes, control characters, and paths outside `/home/owner`.
4. **Workflow & Command Isolation**:
   - Only the 10 allowlisted workflow types in `ALLOWED_WORKFLOW_TYPES` can be dispatched.
   - GitHub Actions workflows run with `permissions: contents: read`, explicit `timeout-minutes`, and `env:` variable binding instead of inline `${{ inputs.* }}` shell interpolation.
5. **Upload Limits & Rate/Concurrency Caps**:
   - Inline uploads enforce a 5 MB safe API cap (`MAX_FILE_BYTES`).
   - `MAX_CONCURRENT_JOBS` limits simultaneous execution dispatches.
6. **SSRF & URL Validation**:
   - The Web Browser URL validator blocks loopback (`127.0.0.1`, `localhost`), link-local metadata (`169.254.169.254`), private RFC1918 subnets, and non-HTTP/HTTPS schemes (`javascript:`, `data:`).
7. **Security Headers & Audit Trail**:
   - Responses include `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
   - File, settings, app, execution, and GitHub mutations are recorded in `audit_logs`.
