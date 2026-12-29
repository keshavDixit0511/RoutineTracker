import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authenticated } from "@/lib/auth/server";
import { report } from "@/lib/analytics";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { TeamReport } from "@/components/dashboard/TeamReport";

async function save(form: FormData) {
  "use server";
  const { db } = await authenticated(true);
  const ws = String(form.get("space"));
  const { error } = await db.rpc("save_milestone", {
    ws,
    proj: form.get("project"),
    label: form.get("name"),
    deadline: form.get("target"),
    items: form.getAll("items"),
    existing: form.get("existing"),
    previous: form.getAll("previous"),
  });
  revalidatePath("/dashboard");
  redirect(
    "/dashboard?team=" +
      encodeURIComponent(ws) +
      (error ? "&failed=1" : "&saved=1"),
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; failed?: string; saved?: string }>;
}) {
  const { team, failed, saved } = await searchParams;
  let content = <DashboardView />;
  if (team !== undefined) {
    const { db } = await authenticated();
    const { data, error } = await db.rpc("team_report", {
      selected: team || null,
    });
    content = error ? (
      <p role="alert">
        Workspace unavailable.{" "}
        <Link href="/dashboard?team=">Reload my workspaces</Link>
      </p>
    ) : (
      <>
        {failed ? (
          <p role="alert">
            Could not save. Check your permissions and select available tasks
            again.
          </p>
        ) : saved ? (
          <p role="status">Milestone saved.</p>
        ) : null}
        <TeamReport data={report.parse(data)} save={save} />
      </>
    );
  }
  return (
    <div className="h-full overflow-y-auto">
      <div className="insights mx-auto max-w-6xl space-y-5 p-4 text-sm md:p-8">
        <nav
          aria-label="Reports"
          className="flex w-fit rounded-xl border border-border bg-surface p-1"
        >
          {["Personal", "Workspace"].map((name, i) => (
            <Link
              key={name}
              aria-current={
                (team === undefined) === (i === 0) ? "page" : undefined
              }
              href={i ? "/dashboard?team=" : "/dashboard"}
              className="rounded-lg px-4 py-2 aria-[current=page]:bg-gold-bg aria-[current=page]:text-primary"
            >
              {name}
            </Link>
          ))}
        </nav>
        {content}
      </div>
    </div>
  );
}
