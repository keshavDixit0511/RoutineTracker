import Link from "next/link";
import { notFound } from "next/navigation";
import { Layers3 } from "lucide-react";
import { account } from "@/lib/auth/server";
import { configuration } from "@/lib/auth/config";
import { Submit } from "@/components/ui/Submit";
import { signOut, submit } from "../actions";

const pages = new Map([
  ["login", ["Welcome back", "Sign in to your account.", "Sign in"]],
  [
    "register",
    [
      "Create your account",
      "Get a private space to plan your day.",
      "Create account",
    ],
  ],
  [
    "forgot",
    [
      "Reset your password",
      "Open the email link in this browser to continue.",
      "Send reset link",
    ],
  ],
  [
    "password",
    [
      "Choose a password",
      "Use 8 to 128 characters. Sign in again after saving.",
      "Save password",
    ],
  ],
  [
    "onboarding",
    [
      "Make it yours",
      "Choose the name you want to use in RoutineTrack.",
      "Open my board",
    ],
  ],
  [
    "profile",
    ["Your profile", "Manage your account and display name.", "Save changes"],
  ],
]);
const messages = new Map([
  ["deleted", "Your account has been deleted."],
  [
    "confirm",
    "Check your email and open the confirmation link in this browser.",
  ],
  ["reset", "If an account exists, check your email for a reset link."],
  ["invalid", "Check your entries and try again."],
  [
    "credentials",
    "Check your email and password, and confirm your email before signing in.",
  ],
  ["failed", "Could not complete the request. Please try again later."],
  [
    "signup",
    "Could not create this account. Try signing in or using a different password.",
  ],
  ["password", "Try a new password and make sure both entries match."],
  [
    "expired",
    "This link is invalid or expired. Request a new link in the same browser.",
  ],
]);

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { mode } = await params;
  const page = pages.get(mode);
  if (!page) notFound();
  const [heading, description, label] = page;
  const message = messages.get((await searchParams).notice ?? "");
  const profile = mode === "profile" || mode === "onboarding";
  const current = profile || mode === "password" ? await account() : null;
  const login = mode === "login";
  const register = mode === "register";
  const configured = configuration();
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,var(--accent-gold-bg),transparent_58%)] p-5">
      <div className="w-full max-w-[420px] space-y-7">
        <div className="flex items-center justify-center gap-2 text-xl font-semibold tracking-tight">
          <Layers3 className="text-primary" />
          RoutineTrack
        </div>
        <section className="space-y-6 rounded-3xl border border-border bg-surface p-6 text-sm shadow-xl sm:p-9">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
            <p className="mt-2 text-text-muted">{description}</p>
          </div>
          {!configured ? (
            <p role="alert">
              Account setup is incomplete. Configure Supabase and the site URL
              using the README, then restart the app.
            </p>
          ) : (
            <>
              {message && (
                <p
                  role="status"
                  className="rounded-xl bg-gold-bg p-3 text-primary"
                >
                  {message}
                </p>
              )}
              {(login || register) &&
                process.env.GOOGLE_AUTH_ENABLED === "true" && (
                  <form action={submit.bind(null, "google")}>
                    <Submit outline>Continue with Google</Submit>
                  </form>
                )}
              <form action={submit.bind(null, mode)} className="space-y-5">
                {current && (
                  <>
                    <input type="hidden" name="owner" value={current.user.id} />
                    <p className="break-all text-text-muted">
                      {current.user.email}
                    </p>
                  </>
                )}
                {profile ? (
                  <label>
                    Display name
                    <input
                      className="account-input"
                      name="name"
                      required
                      maxLength={60}
                      autoComplete="name"
                      defaultValue={current?.name}
                    />
                  </label>
                ) : (
                  <>
                    {mode !== "password" && (
                      <label>
                        Email
                        <input
                          className="account-input"
                          type="email"
                          name="email"
                          autoComplete="email"
                          required
                        />
                      </label>
                    )}
                    {mode !== "forgot" && (
                      <label>
                        Password
                        <input
                          className="account-input"
                          type="password"
                          name="password"
                          autoComplete={
                            login ? "current-password" : "new-password"
                          }
                          minLength={8}
                          maxLength={128}
                          required
                          placeholder={
                            register ? "At least 8 characters" : undefined
                          }
                        />
                      </label>
                    )}
                    {mode === "password" && (
                      <label>
                        Confirm password
                        <input
                          className="account-input"
                          type="password"
                          name="confirmation"
                          autoComplete="new-password"
                          required
                        />
                      </label>
                    )}
                  </>
                )}
                {login && (
                  <Link
                    className="block text-right text-primary"
                    href="/account/forgot"
                  >
                    Forgot password?
                  </Link>
                )}
                <Submit>{label}</Submit>
              </form>
              <div className="flex flex-wrap justify-between gap-3 text-primary">
                {login ? (
                  <Link href="/account/register">Create an account</Link>
                ) : current ? (
                  <>
                    {mode !== "onboarding" && (
                      <Link href="/">Back to board</Link>
                    )}
                    {mode === "profile" && (
                      <>
                        <Link href="/account/password">Change password</Link>
                        <a href="/api/export">Download my data</a>
                        <Link className="text-error" href="/account/delete">
                          Delete account
                        </Link>
                      </>
                    )}
                    <form action={signOut}>
                      <button className="cursor-pointer">Sign out</button>
                    </form>
                  </>
                ) : (
                  <Link href="/account/login">Back to sign in</Link>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
