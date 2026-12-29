"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { groupTasks, percent, type Report, type Tasks } from "@/lib/analytics";
import { Metrics, useToday } from "./DashboardView";

type Save = (form: FormData) => Promise<void>;
function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      className="rounded-lg bg-primary px-4 py-2 text-background"
      disabled={pending}
    >
      {pending ? "Saving…" : "Save milestone"}
    </button>
  );
}
function Editor({
  space,
  project,
  tasks,
  item,
  save,
}: {
  space: string;
  project: string;
  tasks: Tasks;
  item?: Report["milestones"][number];
  save: Save;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="my-3"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="cursor-pointer text-primary">
        {item ? "Edit milestone" : "+ New milestone"}
      </summary>
      {opened && (
        <form action={save} className="work my-4 space-y-3">
          <input type="hidden" name="space" value={space} />
          <input type="hidden" name="project" value={project} />
          {item && <input type="hidden" name="existing" value={item.id} />}
          <label>
            Milestone name
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={item?.name}
            />
          </label>
          <label>
            Target date
            <input
              type="date"
              name="target"
              required
              defaultValue={item?.target}
            />
          </label>
          <fieldset className="max-h-52 space-y-2 overflow-auto">
            <legend className="mb-2">Available tasks</legend>
            {tasks
              .filter((t) => !t.milestone || t.milestone === item?.id)
              .map((t) => (
                <label key={t.id}>
                  {t.milestone && (
                    <input type="hidden" name="previous" value={t.id} />
                  )}
                  <input
                    type="checkbox"
                    name="items"
                    value={t.id}
                    defaultChecked={!!t.milestone}
                  />{" "}
                  {t.title}
                </label>
              ))}
          </fieldset>
          <Submit />
        </form>
      )}
    </details>
  );
}
function Progress({ name, tasks }: { name: string; tasks: Tasks }) {
  const done = tasks.filter((t) => t.status === "Done").length;
  return (
    <>
      <div className="row">
        {name}
        <span>
          {done}/{tasks.length} · {percent(done, tasks.length)}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-border">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: tasks.length ? percent(done, tasks.length) : 0 }}
        />
      </div>
    </>
  );
}
export function TeamReport({ data, save }: { data: Report; save: Save }) {
  const today = useToday(),
    router = useRouter();
  const { id, projects, people, spaces, tasks, role, milestones } = data;
  if (!id)
    return (
      <p>
        Join or <Link href="/team">create a workspace</Link> to see shared
        progress.
      </p>
    );
  const manage = role === "Manager" || role === "Owner";
  const byProject = groupTasks(tasks, "project"),
    byMember = groupTasks(tasks, "assignee"),
    byGoal = groupTasks(tasks, "milestone");
  const reviews = tasks.filter((t) => t.status === "In Review");
  const late = tasks.filter(
    (t) => t.status !== "Done" && t.due && t.due < today,
  );
  const done = tasks.filter((t) => t.status === "Done").length;
  const base = "/team?space=" + id;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>Workspace progress</h2>
          <p>Active projects · Shared tasks only</p>
        </div>
        <select
          className="max-w-full rounded-lg border border-border bg-surface p-2"
          aria-label="Report workspace"
          value={id}
          onChange={(e) => router.push("/dashboard?team=" + e.target.value)}
        >
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <Metrics
        items={[
          ["Tasks", tasks.length],
          ["Completed", percent(done, tasks.length)],
          ["Overdue", today ? late.length : "…"],
          ["Pending review", reviews.length],
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel">
          <h2>Projects & milestones</h2>
          {!projects.length && (
            <p>
              No active projects. <Link href={base}>Open workspace →</Link>
            </p>
          )}
          {projects.map((p) => {
            const list = byProject.get(p.id) ?? [];
            return (
              <article key={p.id}>
                <Link href={base + "&project=" + p.id}>
                  <Progress name={p.name} tasks={list} />
                </Link>
                {milestones
                  .filter((m) => m.project === p.id)
                  .map((m) => (
                    <div
                      key={m.id}
                      className="ml-3 border-l border-border pl-4"
                    >
                      <Progress name={m.name} tasks={byGoal.get(m.id) ?? []} />
                      <p className="mt-2">Target {m.target}</p>
                      {manage && (
                        <Editor
                          save={save}
                          project={p.id}
                          space={id}
                          item={m}
                          tasks={list}
                        />
                      )}
                    </div>
                  ))}
                {manage && (
                  <Editor save={save} project={p.id} space={id} tasks={list} />
                )}
              </article>
            );
          })}
        </section>
        <section className="panel">
          <h2>Task distribution</h2>
          <p>Open and total tasks by assignee</p>
          {[...people, { id: null, name: "Unassigned" }].map((person) => {
            const list = byMember.get(person.id) ?? [];
            return (
              <div className="row" key={person.id ?? "none"}>
                {person.name}
                <span>
                  {list.filter((t) => t.status !== "Done").length} open ·{" "}
                  {list.length} total
                </span>
              </div>
            );
          })}
        </section>
        {[late, reviews].map((list, i) => (
          <section key={i} className="panel">
            <h2>{i ? "Pending review" : "Overdue tasks"}</h2>
            {!list.length && (
              <p>{!today && !i ? "Checking dates…" : "All clear"}</p>
            )}
            {list.map((t) => (
              <Link
                className="row"
                key={t.id}
                href={base + "&project=" + t.project + "&task=" + t.id}
              >
                {t.title}
                <span>{t.due ?? "No due date"}</span>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
