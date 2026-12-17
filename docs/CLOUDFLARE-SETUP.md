# Cloudflare Setup — Workers, D1 & Cloudflare Access

## 1. Create the D1 Database

```bash
npx wrangler login
npx wrangler d1 create nimbus-os-db
```

Copy the returned `database_id` into `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "nimbus-os-db"
database_id = "YOUR_D1_DATABASE_ID"
```

Apply schema migrations locally and remotely:

```bash
npm run cf:migrate:local
npm run cf:migrate:remote
```

## 2. Configure Cloudflare Access (Strict Single-Owner Gate)

Nimbus OS intentionally has no login screen or password database. Protect the entire domain and API using **Cloudflare Zero Trust → Access → Applications**:

1. **Enable Cloudflare Access for Nimbus OS**:
   - In Cloudflare Zero Trust Dashboard, open **Access → Applications → Add an application → Self-hosted**.
   - Set **Application name**: `Nimbus OS`.
   - Set **Application domain**: `nimbus.yourdomain.com` (and path `/*` so both frontend assets and `/api/v1/*` require Access).
2. **Configure Email One-Time PIN Authentication**:
   - Under **Zero Trust → Settings → Authentication → Login methods**, ensure **One-time PIN** is enabled.
   - Assign **One-time PIN** as the allowed identity provider on the Nimbus OS application.
3. **Create Exact Single-Owner Allow Policy**:
   - Policy name: `Owner Only`
   - Action: `Allow`
   - Include rule: **Emails** → enter your exact owner email address (`OWNER_EMAIL`).
4. **Prevent Unauthorized Visitors & Alternate Hostname Bypasses**:
   - Do **not** leave `*.workers.dev` publicly exposed! Disable the `workers.dev` route in **Workers & Pages → nimbus-os → Settings → Domains & Routes**, OR add a second Cloudflare Access Self-Hosted Application covering `nimbus-os.<your-subdomain>.workers.dev/*` with the exact same single-owner Allow policy.
   - Set `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` (from the Access Application Overview tab), and `OWNER_EMAIL` in `wrangler.toml` `[vars]` so the Worker verifies `Cf-Access-Jwt-Assertion` cryptographically on every `/api/v1/*` request.
