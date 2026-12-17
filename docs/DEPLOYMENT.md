# Deployment Guide — Cloudflare Workers & D1

## Prerequisites

- Cloudflare account (Free plan supports Workers, Workers Static Assets, D1, and Cloudflare Access for up to 50 users).
- Node.js 20+ and npm.
- Private GitHub repository configured per [GITHUB-SETUP.md](./GITHUB-SETUP.md).

## Step-by-Step Deployment

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Create & Bind Cloudflare D1 Database**:
   ```bash
   npx wrangler d1 create nimbus-os-db
   # Paste the returned database_id into wrangler.toml
   npm run cf:migrate:remote
   ```
3. **Configure `wrangler.toml` Variables**:
   - `OWNER_EMAIL`: Your exact email address.
   - `CF_ACCESS_TEAM_DOMAIN`: Your Zero Trust team URL (`https://<team>.cloudflareaccess.com`).
   - `CF_ACCESS_AUD`: Your Cloudflare Access application AUD tag.
   - `GITHUB_OWNER` & `GITHUB_EXECUTION_REPO`: Your GitHub username and private runner repo.
4. **Set Private Secret**:
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```
5. **Build & Deploy**:
   ```bash
   npm run cf:deploy
   ```
6. **Lock Down Access**:
   - Attach your custom domain under **Workers & Pages → nimbus-os → Settings → Domains & Routes** and disable `*.workers.dev` (or protect both domains with Cloudflare Access).
