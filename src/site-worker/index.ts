/**
 * The ara3dgen.com Worker. The site is static files (dist/), served without running this; only the paths listed in
 * wrangler.site.jsonc's run_worker_first come here.
 */
import { handleCount, type CountEnv } from '../count-service';

interface Env extends CountEnv { ASSETS: { fetch(request: Request): Promise<Response> } }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/count') return handleCount(request, env);
    return env.ASSETS.fetch(request);
  },
};
