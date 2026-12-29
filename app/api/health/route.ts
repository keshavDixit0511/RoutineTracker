import { configuration } from "@/lib/auth/config";
export async function GET() {
  const config = configuration();
  let ok = false;
  if (config)
    try {
      const response = await fetch(config.url + "/auth/v1/health", {
        headers: { apikey: config.key },
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      ok = response.ok;
    } catch {
      ok = false;
    }
  return Response.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
