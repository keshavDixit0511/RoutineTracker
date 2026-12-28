import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { configuration } from "./lib/auth/config";

export async function proxy(request: NextRequest) {
  const config = configuration();
  if (!config) return NextResponse.next();
  let response = NextResponse.next({ request });
  const db = createServerClient(config.url, config.key, {
    cookieOptions: {
      httpOnly: true,
      secure: config.site.startsWith("https:"),
      sameSite: "lax",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values)
          response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers))
          response.headers.set(key, value);
      },
    },
  });
  await db.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|auth/callback).*)"],
};
