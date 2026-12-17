import { handleApiRequest } from './api-router.ts';
import { withSecurityHeaders, type WorkerEnv } from './cf-access.ts';
import { D1NimbusStore, type D1DatabaseLike } from './d1-store.ts';

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) {
        return withSecurityHeaders(
          new Response(JSON.stringify({ ok: false, error: 'D1 database binding DB is missing' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      const store = new D1NimbusStore(env.DB as D1DatabaseLike);
      return handleApiRequest(request, env, store);
    }

    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      return withSecurityHeaders(assetResponse);
    }

    return new Response('Nimbus OS Static Assets binding not configured', { status: 404 });
  },
};
