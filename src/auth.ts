// Optional password authentication using HMAC session cookies.
// Enabled when KOLSHEK_PASSWORD env var is set.

const PASSWORD = process.env.KOLSHEK_PASSWORD || "";
const SESSION_TTL = 24 * 60 * 60 * 1000; // 24 hours
const COOKIE_NAME = "kolshek_session";

// In-memory session store: token → expiry timestamp
const sessions = new Map<string, number>();

export function isAuthEnabled(): boolean {
  return PASSWORD.length > 0;
}

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get("cookie") || "";
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key) cookies[key] = rest.join("=");
  }
  return cookies;
}

export function checkAuth(req: Request): { ok: boolean } {
  if (!isAuthEnabled()) return { ok: true };

  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return { ok: false };

  const expiry = sessions.get(token);
  if (!expiry || Date.now() > expiry) {
    sessions.delete(token);
    return { ok: false };
  }

  return { ok: true };
}

export async function handleLogin(req: Request): Promise<Response> {
  if (!isAuthEnabled()) {
    return Response.json({ ok: true });
  }

  const body = await req.json() as { password?: string };
  if (body.password !== PASSWORD) {
    return Response.json({ error: "Invalid password" }, { status: 401 });
  }

  const token = generateToken();
  sessions.set(token, Date.now() + SESSION_TTL);

  // Clean expired sessions
  const now = Date.now();
  for (const [t, exp] of sessions) {
    if (now > exp) sessions.delete(t);
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL / 1000}`,
    },
  });
}

export async function handleLogout(req: Request): Promise<Response> {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (token) sessions.delete(token);

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`,
    },
  });
}
