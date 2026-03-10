// API route dispatcher with module auto-discovery.
// Scans modules/*/routes.ts at startup and auto-prefixes routes to /api/{name}/*.
// Skills never edit this file — they drop a routes.ts into their module folder.

import { readdirSync, existsSync, statSync } from "fs";
import { join } from "path";
import type { RouteModule, RouteHandler } from "../module.js";

interface Route {
  method: string;
  pattern: string;
  handler: RouteHandler;
}

const allRoutes: Route[] = [];
const modulesDir = join(import.meta.dir, "../../modules");

if (existsSync(modulesDir)) {
  for (const name of readdirSync(modulesDir)) {
    const modDir = join(modulesDir, name);
    if (!statSync(modDir).isDirectory()) continue;
    const routesPath = join(modDir, "routes.ts");
    if (existsSync(routesPath)) {
      const imported = await import(routesPath);
      // Support both `export default { routes }` and `export { routes }`
      const mod = (imported.default ?? imported) as RouteModule;
      for (const route of mod.routes) {
        // Auto-prefix: /progress → /api/budget/progress
        allRoutes.push({ ...route, pattern: `/api/${name}${route.pattern}` });
      }
    }
  }
}

export function handleApiRequest(req: Request, url: URL): Response {
  const method = req.method;
  const pathname = url.pathname;

  for (const route of allRoutes) {
    if (route.method === method && pathname === route.pattern) {
      return route.handler(req, url) as Response;
    }
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
