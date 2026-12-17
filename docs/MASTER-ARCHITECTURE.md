# Master Architecture — Nimbus OS

## System Overview

```
Browser (Desktop / Tablet / Phone)
  │
  ▼  (Protected by Cloudflare Access — Email One-Time PIN, single owner)
Cloudflare Workers + Workers Static Assets
  ├── Static Frontend (./dist — React SPA, Monaco Editor, xterm.js)
  ├── Worker API (/api/v1/* — worker/index.ts + worker/api-router.ts)
  ├── Cloudflare D1 (DB binding — workspace, settings, files_metadata, execution_jobs, audit_logs)
  └── GitHub REST API Proxy (server-side GITHUB_TOKEN secret)
        │
        ▼
GitHub Actions (Temporary Isolated Runners)
  ├── general-execution.yml
  ├── python-execution.yml
  ├── node-execution.yml
  ├── java-execution.yml
  ├── kotlin-execution.yml
  ├── cpp-execution.yml
  ├── android-build.yml (APK compilation)
  ├── android-test.yml (Emulator instrumented tests)
  ├── zip-utility.yml
  └── project-test.yml
```

## Design Boundaries & Honest Architecture

1. **Single-Owner Access Model**: No user registration, no password login tables, no multi-tenant isolation. Cloudflare Access enforces identity at the edge AND the Worker validates `Cf-Access-Jwt-Assertion` against `CF_ACCESS_TEAM_DOMAIN/cdn-cgi/access/certs` and `OWNER_EMAIL`.
2. **Storage Abstraction**: `NimbusStore` (`worker/d1-store.ts`) decouples UI and API logic from storage providers. D1 holds structured metadata and inline text sources up to 5 MB; private GitHub repositories back versioned source trees; GitHub Actions artifacts hold temporary build outputs (APKs, test logs, archives).
3. **Temporary Remote Runners**: GitHub Actions runners are ephemeral virtual machines created per job dispatch. They are not permanent SSH servers or persistent interactive VNC Android emulators. Continuous interactive shell or interactive emulator streaming is intentionally marked as a future extension requiring a dedicated persistent compute service.
