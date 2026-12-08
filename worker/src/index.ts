import { handle, type Env } from './handler';

// The Worker's entry point; the logic lives in handler.ts so it can be tested without Cloudflare.
export default {
  fetch: (request: Request, env: Env) => handle(request, env),
};
