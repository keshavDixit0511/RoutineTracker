import { redirect } from "next/navigation";
import { database } from "@/lib/auth/server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  if (code) {
    const db = await database(true);
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      redirect(params.get("recovery") === "1" ? "/account/password" : "/");
  }
  redirect("/account/login?notice=expired");
}
