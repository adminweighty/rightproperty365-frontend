import { connection } from "next/server";

/**
 * Liveness and readiness of the web server (A16): 200 `{"status":"ok"}` when
 * this process answers requests. It reads nothing else, so a slow or absent
 * API does not take the website's pods out of service, and it is under
 * `/api/`, which the maintenance proxy (src/proxy.ts) leaves alone: the
 * health check stays green while the site shows the maintenance page.
 */
export async function GET() {
  // Answered by the running server on every request, never from the build.
  await connection();
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
