// KolShek web dashboard server.
// Serves API routes, static assets from dist/, and SPA fallback.

import { join } from "path";
import { existsSync } from "fs";
import { checkAuth, handleLogin, handleLogout, isAuthEnabled } from "./auth.js";
import { handleApiRequest } from "./api/router.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "localhost";
const DIST = join(import.meta.dir, "..", "dist");

if (!existsSync(DIST)) {
  console.error("dist/ not found. Run `bun run build` first.");
  process.exit(1);
}

const indexHtml = await Bun.file(join(DIST, "index.html")).text();

Bun.serve({
  port: PORT,
  hostname: HOST,

  async fetch(req) {
    const url = new URL(req.url);

    // Auth endpoints
    if (url.pathname === "/api/login" && req.method === "POST") {
      return handleLogin(req);
    }
    if (url.pathname === "/api/logout" && req.method === "POST") {
      return handleLogout(req);
    }

    // Auth check for protected routes
    if (isAuthEnabled()) {
      const authResult = checkAuth(req);
      if (!authResult.ok) {
        if (url.pathname.startsWith("/api/")) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        // Allow static assets through for the login page to render
        if (!url.pathname.startsWith("/assets/") && url.pathname !== "/manifest.json" && url.pathname !== "/sw.js") {
          // SPA fallback — the frontend handles showing a login form
        }
      }
    }

    // API routes
    if (url.pathname.startsWith("/api/")) {
      return handleApiRequest(req, url);
    }

    // Static files from dist/
    const filePath = join(DIST, url.pathname);
    const file = Bun.file(filePath);
    if (await file.exists()) {
      return new Response(file);
    }

    // SPA fallback — serve index.html for all other routes
    return new Response(indexHtml, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
});

console.log(`KolShek dashboard running at http://${HOST}:${PORT}`);
