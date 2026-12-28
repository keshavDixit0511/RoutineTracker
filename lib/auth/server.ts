import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { configuration } from "./config";

export async function database(writable = false) {
  const config = configuration();
  if (!config) redirect("/account/login");
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: {
      httpOnly: true,
      secure: config.site.startsWith("https:"),
      sameSite: "lax",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        // Proxy refreshes cookies for read-only Server Components.
        if (writable)
          for (const { name, value, options } of values)
            jar.set(name, value, options);
      },
    },
  });
}

export async function authenticated(writable = false) {
  const db = await database(writable);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/account/login");
  return { db, user };
}

export async function account() {
  const { db, user } = await authenticated();
  const { data, error } = await db
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  if (error)
    throw new Error("Cannot load profile. Check the accounts migration.");
  return { db, user, name: data?.display_name as string | undefined };
}
