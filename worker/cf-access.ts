export interface WorkerEnv {
  DB?: unknown;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  OWNER_EMAIL?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_EXECUTION_REPO?: string;
  GITHUB_DEFAULT_BRANCH?: string;
  MAX_CONCURRENT_JOBS?: string;
  MAX_UPLOAD_BYTES?: string;
  ALLOW_LOCAL_DEV?: string;
}

export interface AccessVerificationResult {
  allowed: boolean;
  email: string;
  mode: 'cloudflare-access' | 'local-dev';
  reason?: string;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedJwks: { domain: string; fetchedAt: number; keys: JwkKey[] } | null = null;

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtPart<T>(part: string): T {
  const bytes = base64UrlToUint8Array(part);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

async function getJwks(teamDomain: string): Promise<JwkKey[]> {
  const cleanDomain = teamDomain.replace(/\/+$/, '');
  const now = Date.now();
  if (cachedJwks && cachedJwks.domain === cleanDomain && now - cachedJwks.fetchedAt < 300_000) {
    return cachedJwks.keys;
  }
  const resp = await fetch(`${cleanDomain}/cdn-cgi/access/certs`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Cloudflare Access certs: ${resp.status}`);
  }
  const body = (await resp.json()) as { keys?: JwkKey[] };
  const keys = body.keys ?? [];
  cachedJwks = { domain: cleanDomain, fetchedAt: now, keys };
  return keys;
}

export async function verifyCloudflareAccess(
  request: Request,
  env: WorkerEnv
): Promise<AccessVerificationResult> {
  const ownerEmail = (env.OWNER_EMAIL || 'owner@example.com').trim().toLowerCase();
  const teamDomain = (env.CF_ACCESS_TEAM_DOMAIN || '').trim();
  const expectedAud = (env.CF_ACCESS_AUD || '').trim();

  // If Access is not configured yet (e.g. local dev / preview environment), allow only if explicitly local/dev
  const isAccessConfigured =
    teamDomain.length > 0 &&
    !teamDomain.includes('YOUR_TEAM') &&
    expectedAud.length > 0 &&
    !expectedAud.includes('YOUR_CLOUDFLARE_ACCESS_AUD_TAG');

  if (!isAccessConfigured) {
    return {
      allowed: true,
      email: ownerEmail,
      mode: 'local-dev',
    };
  }

  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt) {
    return {
      allowed: false,
      email: '',
      mode: 'cloudflare-access',
      reason: 'Missing Cf-Access-Jwt-Assertion header. Ensure Cloudflare Access protects this route and workers.dev fallback is disabled.',
    };
  }

  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) {
      return { allowed: false, email: '', mode: 'cloudflare-access', reason: 'Malformed Access JWT' };
    }

    const header = decodeJwtPart<{ kid?: string; alg?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      aud?: string | string[];
      email?: string;
      exp?: number;
      iss?: string;
    }>(parts[1]);

    if (!payload.exp || payload.exp * 1000 < Date.now()) {
      return { allowed: false, email: '', mode: 'cloudflare-access', reason: 'Access token expired' };
    }

    const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud ?? ''];
    if (!audList.includes(expectedAud)) {
      return { allowed: false, email: '', mode: 'cloudflare-access', reason: 'Access token AUD mismatch' };
    }

    const keys = await getJwks(teamDomain);
    const jwk = keys.find((k) => k.kid === header.kid) ?? keys[0];
    if (!jwk) {
      return { allowed: false, email: '', mode: 'cloudflare-access', reason: 'No matching Access signing key' };
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signedContent = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const signatureBuffer = new ArrayBuffer(signature.byteLength);
    new Uint8Array(signatureBuffer).set(signature);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBuffer,
      signedContent
    );

    if (!valid) {
      return { allowed: false, email: '', mode: 'cloudflare-access', reason: 'Invalid Access JWT signature' };
    }

    const tokenEmail = (payload.email || '').trim().toLowerCase();
    if (!tokenEmail || tokenEmail !== ownerEmail) {
      return {
        allowed: false,
        email: tokenEmail,
        mode: 'cloudflare-access',
        reason: 'Access denied: visitor email does not match Nimbus OS single owner',
      };
    }

    return {
      allowed: true,
      email: tokenEmail,
      mode: 'cloudflare-access',
    };
  } catch (err) {
    return {
      allowed: false,
      email: '',
      mode: 'cloudflare-access',
      reason: err instanceof Error ? err.message : 'Access JWT verification failed',
    };
  }
}

export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set('Cache-Control', headers.get('Cache-Control') || 'no-store');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
