import { z } from "zod";
import { database } from "@/lib/auth/server";
import { snapshot } from "@/lib/board/snapshot";

const update = z.object({
  owner: z.uuid(),
  revision: z.int().nonnegative(),
  snapshot,
});

export async function PUT(request: Request) {
  if (request.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const db = await database(true);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  const input = update.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const { owner, revision, snapshot: payload } = input.data;
  if (owner !== user.id) return new Response(null, { status: 403 });
  const table = db.from("private_boards");
  const write =
    revision === 0
      ? table.insert({ id: owner, snapshot: payload })
      : table
          .update({ snapshot: payload, revision: revision + 1 })
          .eq("id", owner)
          .eq("revision", revision);
  const { data, error } = await write.select("revision").maybeSingle();
  if (error && error.code !== "23505")
    return new Response(null, { status: 503 });
  if (!data) return new Response(null, { status: 409 });
  return Response.json(data);
}
