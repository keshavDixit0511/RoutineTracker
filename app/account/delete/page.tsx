import Link from "next/link";
import { authenticated } from "@/lib/auth/server";
import { owned } from "@/lib/analytics";
import { closeAccount } from "../actions";

export default async function DeletePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { db, user } = await authenticated();
  const { data, error } = await db.rpc("owned_spaces");
  if (error) throw new Error("Unable to check workspace ownership");
  const spaces = owned.parse(data);
  const solo = spaces.filter((s) => !s.people.length);
  return (
    <main className="mx-auto max-w-xl space-y-5 p-6 [overflow-wrap:anywhere]">
      <Link href="/account/profile" className="text-primary">
        ← Your profile
      </Link>
      <h1 className="text-2xl font-semibold">Delete account</h1>
      <p>
        This permanently deletes your account, private board, habits and focus
        history. Shared work and comments remain with your team. Open
        assignments return to the backlog.
      </p>
      <a className="block text-primary" href="/api/export">
        Download my data first
      </a>
      <p>Sign in within 10 minutes before deleting your account.</p>
      {(await searchParams).notice && (
        <p role="alert" className="text-error">
          Deletion failed. Check the confirmation and ownership choices, or sign
          out and sign back in.
        </p>
      )}
      <form action={closeAccount} className="space-y-5">
        {spaces
          .filter((s) => s.people.length)
          .map((s) => (
            <label key={s.id}>
              New owner for {s.name}
              <select
                name={"owner-" + s.id}
                required
                defaultValue=""
                className="account-input"
              >
                <option value="">Select teammate</option>
                {s.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id.slice(0, 8)})
                  </option>
                ))}
              </select>
            </label>
          ))}
        {!!solo.length && (
          <label className="block">
            <input required type="checkbox" name="solo" /> Permanently delete my
            solo workspaces and all their projects (
            {solo.map((s) => s.name).join(", ")})
          </label>
        )}
        <label>
          Type DELETE {user.email} to confirm
          <input
            autoComplete="off"
            className="account-input"
            required
            name="confirmation"
          />
        </label>
        <button className="rounded-xl border border-error px-4 py-3 text-error">
          Permanently delete account
        </button>
      </form>
    </main>
  );
}
