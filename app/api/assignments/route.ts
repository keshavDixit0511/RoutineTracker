import { database } from "@/lib/auth/server";
import { assignments } from "@/lib/planner/day";

export async function GET() {
  const db = await database(true);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  const { data, error } = await db.rpc("my_assignments");
  const result = assignments.safeParse(data);
  if (error || !result.success) return new Response(null, { status: 503 });
  return Response.json(
    { owner: user.id, items: result.data },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
