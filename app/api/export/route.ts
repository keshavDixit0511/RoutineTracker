import { authenticated } from "@/lib/auth/server";
export async function GET() {
  const { db } = await authenticated(true);
  const { data, error } = await db.rpc("export_personal");
  const headers = { "Cache-Control": "private, no-store" };
  if (error)
    return Response.json(
      { error: "Export unavailable. Try again later." },
      { status: 503, headers },
    );
  return Response.json(data, {
    headers: {
      ...headers,
      "Content-Disposition": 'attachment; filename="routinetrack.json"',
    },
  });
}
