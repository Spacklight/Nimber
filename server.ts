import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { handleApiRequest } from './worker/api-router.ts';
import type { WorkerEnv } from './worker/cf-access.ts';
import { LocalSnapshotNimbusStore, type PersistedLocalSnapshot } from './worker/d1-store.ts';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.nimbus-data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'nimbus-d1.json');
const PROD_ZIP_FILE = path.resolve(process.cwd(), 'Nimbus-OS-Cloudflare-Production.zip');

function loadSnapshot(): PersistedLocalSnapshot | undefined {
  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      return JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf-8')) as PersistedLocalSnapshot;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function saveSnapshot(snapshot: PersistedLocalSnapshot): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${SNAPSHOT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(snapshot, null, 2), 'utf-8');
  fs.renameSync(tmpFile, SNAPSHOT_FILE);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const store = new LocalSnapshotNimbusStore(loadSnapshot(), saveSnapshot);
  const env: WorkerEnv = {
    OWNER_EMAIL: process.env.OWNER_EMAIL || 'owner@example.com',
    CF_ACCESS_TEAM_DOMAIN: process.env.CF_ACCESS_TEAM_DOMAIN || '',
    CF_ACCESS_AUD: process.env.CF_ACCESS_AUD || '',
    GITHUB_TOKEN: process.env.GITHUB_TOKEN || '',
    GITHUB_OWNER: process.env.GITHUB_OWNER || '',
    GITHUB_EXECUTION_REPO: process.env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner',
    GITHUB_DEFAULT_BRANCH: process.env.GITHUB_DEFAULT_BRANCH || 'main',
    MAX_CONCURRENT_JOBS: process.env.MAX_CONCURRENT_JOBS || '3',
    MAX_UPLOAD_BYTES: process.env.MAX_UPLOAD_BYTES || String(5 * 1024 * 1024),
  };

  // Handle all /api/v1/* routes via the shared Cloudflare Worker router
  app.use('/api', express.raw({ type: '*/*', limit: '6mb' }), async (req, res) => {
    const protocol = req.protocol || 'http';
    const host = req.get('host') || `localhost:${PORT}`;
    const targetUrl = `${protocol}://${host}${req.originalUrl}`;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(key, value);
      else if (Array.isArray(value)) headers.set(key, value.join(', '));
    }

    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase()) && Buffer.isBuffer(req.body) && req.body.length > 0;
    const webRequest = new Request(targetUrl, {
      method: req.method,
      headers,
      body: hasBody ? new Uint8Array(req.body) : undefined,
    });

    const webResponse = await handleApiRequest(webRequest, env, store, {
      getProductionZipBuffer: async () => {
        if (!fs.existsSync(PROD_ZIP_FILE)) return null;
        return new Uint8Array(fs.readFileSync(PROD_ZIP_FILE));
      },
    });

    res.status(webResponse.status);
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const arrayBuffer = await webResponse.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nimbus OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
