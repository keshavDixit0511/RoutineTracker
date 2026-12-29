"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authenticated, database } from "@/lib/auth/server";
import { configuration, credentials, displayName } from "@/lib/auth/config";

function notice(page: string, message: string): never {
  redirect("/account/" + page + "?notice=" + message);
}

export async function signOut() {
  const db = await database(true);
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) notice("profile", "failed");
  revalidatePath("/", "layout");
  redirect("/account/login");
}

export async function submit(mode: string, form: FormData) {
  const config = configuration();
  if (!config) redirect("/account/login");
  const callback = config.site + "/auth/callback";
  const db = await database(true);
  if (mode === "google" && process.env.GOOGLE_AUTH_ENABLED === "true") {
    const { data, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback },
    });
    if (error) notice("login", "failed");
    redirect(data.url);
  }
  if (mode === "profile" || mode === "onboarding" || mode === "password") {
    const { user, db: session } = await authenticated(true);
    if (user.id !== form.get("owner")) redirect("/account/login");
    if (mode === "password") {
      const password = credentials.shape.password.safeParse(
        form.get("password"),
      );
      if (!password.success || password.data !== form.get("confirmation"))
        notice(mode, "password");
      const { error } = await session.auth.updateUser({
        password: password.data,
      });
      if (error) notice(mode, "password");
      await signOut();
      return;
    }
    const name = displayName.safeParse(form.get("name"));
    if (!name.success) notice(mode, "invalid");
    const { error } = await session
      .from("profiles")
      .upsert({ id: user.id, display_name: name.data });
    if (error) notice(mode, "failed");
    revalidatePath("/", "layout");
    redirect("/");
  }
  const email = credentials.shape.email.safeParse(
    String(form.get("email")).trim(),
  );
  if (!email.success) notice("login", "invalid");
  if (mode === "forgot") {
    const { error } = await db.auth.resetPasswordForEmail(email.data, {
      redirectTo: callback + "?recovery=1",
    });
    if (error) notice("forgot", "failed");
    notice("login", "reset");
  }
  const input = credentials.safeParse({
    email: email.data,
    password: form.get("password"),
  });
  if (!input.success)
    notice(mode === "register" ? "register" : "login", "invalid");
  if (mode === "register") {
    const { data, error } = await db.auth.signUp({
      ...input.data,
      options: { emailRedirectTo: callback },
    });
    if (error) notice(mode, "signup");
    if (!data.session) notice("login", "confirm");
  } else if (mode === "login") {
    const { error } = await db.auth.signInWithPassword(input.data);
    if (error) notice(mode, "credentials");
  } else redirect("/account/login");
  revalidatePath("/", "layout");
  redirect("/");
}

export async function closeAccount(form: FormData) {
  const { db } = await authenticated(true);
  const successors = Object.fromEntries(
    [...form]
      .filter(([key]) => key.startsWith("owner-"))
      .map(([key, value]) => [key.slice(6), value]),
  );
  const { error } = await db.rpc("close_account", {
    confirmation: form.get("confirmation"),
    successors,
    remove_solo: form.has("solo"),
  });
  if (error) notice("delete", "failed");
  await db.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  notice("login", "deleted");
}
