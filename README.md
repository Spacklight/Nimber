# Nimbus OS

**Nimbus OS** is a private, single-owner, browser-based personal operating system hosted permanently on **Cloudflare Workers + Workers Static Assets** and **Cloudflare D1**, protected by **Cloudflare Access**, with **GitHub Actions** serving as its remote temporary compute, build, and Android APK engine.

## Core Architecture

- **Frontend Desktop Shell**: React + TypeScript + Tailwind CSS v4 with draggable/resizable/snappable windows, multiple virtual desktops, light/dark themes, keyboard shortcuts, Monaco Editor (`Code Studio`), and `xterm.js` (`Terminal`).
- **Cloudflare Worker API (`/api/v1/*`)**: Request validation, Cloudflare Access JWT verification, D1 persistence, GitHub REST API proxy, and execution engine orchestration (`worker/index.ts`, `worker/api-router.ts`).
- **Cloudflare D1 Database**: Single-owner workspace configuration, application registry, virtual filesystem metadata, execution job history, and security audit logs (`migrations/0001_initial.sql`).
- **GitHub Actions Remote Runners**: Isolated workflows for General Commands, Python, Node.js, Java, Kotlin, C/C++, Android APK builds, Android Emulator tests, ZIP utilities, and automated tests (`.github/workflows/*.yml`).

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Run automated tests and type checking:

```bash
npm run lint
npm test
```

Package production deployment archive:

```bash
npm run package:zip
```

## Documentation Index

- [Master Architecture](docs/MASTER-ARCHITECTURE.md)
- [Cloudflare Workers, D1 & Access Setup](docs/CLOUDFLARE-SETUP.md)
- [GitHub Execution Repository Setup](docs/GITHUB-SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [Versioned API Reference](docs/API.md)
- [Execution Engine & Workflows](docs/EXECUTION-ENGINE.md)
- [Security Architecture](docs/SECURITY.md)
- [User Guide](docs/USER-GUIDE.md)
