"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { SlideOver } from "@/components/ui/SlideOver";
import type { View } from "@/lib/work/model";
import { useWorkspace } from "./useWorkspace";
import { TaskPanel, TaskEditor, values, type Send } from "./TaskPanel";
import { WorkBoard } from "./WorkBoard";

function Members({ data, send }: { data: View; send: Send }) {
  const space = data.current!;
  const owner = data.role === "Owner";
  return (
    <div className="max-w-3xl space-y-5">
      {owner && (
        <form
          className="flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send({
              op: "rename",
              space,
              name: values(e.currentTarget)("name"),
            });
          }}
        >
          <label className="grow">
            Workspace name
            <input
              required
              name="name"
              maxLength={80}
              defaultValue={data.spaces.find((s) => s.id === space)?.name}
            />
          </label>
          <Button variant="outline">Rename</Button>
        </form>
      )}
      {data.role !== "Member" && (
        <>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              if (
                await send({ op: "invite", space, email: values(f)("email") })
              )
                f.reset();
            }}
          >
            <label className="grow">
              Invite by email
              <input
                required
                type="email"
                name="email"
                placeholder="teammate@example.com"
                maxLength={254}
              />
            </label>
            <Button>Send invitation</Button>
          </form>
          {data.invites.map((i) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-text-muted"
              key={i.id}
            >
              {i.email} · Pending
              <Button
                variant="ghost"
                onClick={() => send({ op: "cancel", space, id: i.id })}
              >
                Cancel invite
              </Button>
            </div>
          ))}
        </>
      )}
      <h3 className="font-semibold">Members · {data.members.length}</h3>
      {data.members.map((m) => (
        <div
          key={m.id}
          className="flex flex-wrap items-center gap-3 border-t border-border pt-3"
        >
          <span className="mr-auto break-all">
            {m.name}
            {m.id === data.me ? " (you)" : ""}
          </span>
          {owner && m.role !== "Owner" ? (
            <>
              <div>
                <select
                  aria-label={"Role for " + m.name}
                  value={m.role}
                  onChange={(e) =>
                    send({
                      op: "role",
                      space,
                      id: m.id,
                      role: e.target.value === "Manager" ? "Manager" : "Member",
                    })
                  }
                >
                  <option>Member</option>
                  <option>Manager</option>
                </select>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  if (
                    confirm(
                      "Remove " +
                        m.name +
                        " and return their open tasks to the backlog?",
                    )
                  )
                    void send({ op: "remove", space, id: m.id });
                }}
              >
                Remove
              </Button>
            </>
          ) : (
            <span className="text-primary">{m.role}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function ProjectForm({
  space,
  project,
  send,
  close,
}: {
  space: string;
  project?: View["projects"][number];
  send: Send;
  close: () => void;
}) {
  const [initial] = useState(project);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const field = values(e.currentTarget);
        const fields = {
          space,
          name: field("name"),
          description: field("description"),
        };
        if (
          await send(
            initial
              ? {
                  op: "editProject",
                  ...fields,
                  id: initial.id,
                  version: initial.version,
                }
              : { op: "project", ...fields },
          )
        )
          close();
      }}
    >
      <label>
        Project name
        <input
          name="name"
          maxLength={80}
          required
          defaultValue={initial?.name}
        />
      </label>
      <label>
        Description
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={initial?.description}
        />
      </label>
      <Button>{initial ? "Save project" : "Create project"}</Button>
    </form>
  );
}

export function TeamView() {
  const { data, pending, notice, error, setNotice, setError, load, change } =
    useWorkspace();
  const query = useSearchParams();
  const inbox = query.has("inbox");
  return (
    <div className="work h-full overflow-y-auto p-4 text-sm md:p-7">
      {(error || notice) && (
        <div
          role="status"
          className="fixed inset-x-4 top-3 z-[80] mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl border border-primary bg-surface p-4 shadow-xl"
        >
          {error || notice}
          <button
            className="text-primary"
            onClick={() => {
              setError("");
              setNotice("");
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      {data ? (
        <fieldset disabled={pending} className="min-w-0 space-y-5">
          {data.offers.map((i) => (
            <section
              key={i.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/40 bg-gold-bg p-4"
            >
              <span className="mr-auto">
                Invitation to <strong>{i.name}</strong>
              </span>
              <Button
                onClick={() =>
                  change({ op: "accept", id: i.id, space: i.space })
                }
              >
                Accept
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  change({ op: "decline", id: i.id, space: i.space })
                }
              >
                Decline
              </Button>
            </section>
          ))}
          <Workspace
            key={data.current ?? "empty"}
            data={data}
            inbox={inbox}
            pending={pending}
            send={change}
            load={load}
            setError={setError}
          />
        </fieldset>
      ) : (
        <p role="status">Loading workspaces…</p>
      )}
    </div>
  );
}

type Props = {
  data: View;
  inbox: boolean;
  pending: boolean;
  send: Send;
  load: (id: string) => Promise<void>;
  setError: (text: string) => void;
};

function Workspace({ data, inbox, pending, send, load, setError }: Props) {
  const query = useSearchParams();
  const [projectId, setProjectId] = useState(query.get("project") ?? "");
  const [panel, setPanel] = useState("");
  const [tab, setTab] = useState("Projects");
  const [filter, setFilter] = useState("All tasks");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(query.get("task") ?? "");
  const [newSpace, setNewSpace] = useState(false);
  const space = data.current;
  const manager = data.role !== "Member";
  const project =
    data.projects.find((p) => p.id === projectId) ?? data.projects[0];
  const task = data.tasks.find((t) => t.id === selected);
  const close = () => {
    setPanel("");
    setSelected("");
    if (query.has("task")) window.history.replaceState(null, "", "/team");
  };
  const total = data.alerts.filter((a) => !a.seen).length;
  const tasks = data.tasks.filter(
    (t) =>
      t.project === project?.id &&
      (filter === "All tasks" ||
        (filter === "Assigned to me" && t.assignee === data.me) ||
        (filter === "Created by me" && t.creator === data.me) ||
        (filter === "Awaiting review" && t.status === "In Review")) &&
      t.title.toLowerCase().includes(search.toLowerCase()),
  );
  const assigned = data.tasks.filter(
    (t) =>
      t.assignee === data.me &&
      t.status !== "Done" &&
      data.projects.some((p) => p.id === t.project && !p.archived),
  );
  const boardTab = inbox ? "Inbox" : tab;
  const navigate = (value: string) => {
    setTab(value);
    if (inbox) window.history.replaceState(null, "", "/team");
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {space ? (
            <>
              <div>
                <select
                  aria-label="Current workspace"
                  value={space}
                  onChange={(e) => load(e.target.value)}
                >
                  {data.spaces.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <span className="rounded-full bg-gold-bg px-3 py-1 text-xs text-primary">
                {data.role}
              </span>
            </>
          ) : (
            <h2 className="text-2xl font-semibold">Workspaces</h2>
          )}
        </div>
        {space && (
          <Button variant="outline" onClick={() => setNewSpace(!newSpace)}>
            {newSpace ? "Cancel" : "+ New workspace"}
          </Button>
        )}
      </div>
      {(!space || newSpace) && (
        <form
          className="max-w-xl space-y-4 rounded-2xl border border-border bg-surface p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await send({
                op: "create",
                name: values(e.currentTarget)("name"),
              })
            )
              setNewSpace(false);
          }}
        >
          <h2 className="text-xl font-semibold">Create a workspace</h2>
          <p className="text-text-muted">
            Share projects with your team. Your personal tasks and routines stay
            private.
          </p>
          <label>
            Workspace name
            <input
              required
              name="name"
              maxLength={80}
              placeholder="Design team"
            />
          </label>
          <Button>Create workspace</Button>
          {!space && (
            <p className="text-xs text-text-muted">
              Already invited? Sign in with the verified email address on the
              invitation.
            </p>
          )}
        </form>
      )}
      {space && (
        <>
          <nav className="flex flex-wrap gap-3 sm:gap-5 border-b border-border">
            {["Projects", "My work", "Members", "Inbox"].map((v) => (
              <button
                key={v}
                onClick={() => navigate(v)}
                className={
                  "border-b-2 pb-3 font-medium " +
                  (boardTab === v
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted")
                }
              >
                {v}
                {v === "Inbox" && total > 0 ? " (" + total + ")" : ""}
              </button>
            ))}
          </nav>
          {boardTab === "My work" ? (
            <div className="max-w-4xl space-y-3">
              <h3 className="font-semibold">
                My open tasks across projects · {assigned.length}
              </h3>
              {!assigned.length && (
                <p className="text-text-muted">
                  You have no open assignments here.
                </p>
              )}
              {assigned.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelected(t.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-left hover:border-primary"
                >
                  <span className="min-w-0 break-words">
                    <span className="block text-xs text-text-muted">
                      {data.projects.find((p) => p.id === t.project)?.name}
                    </span>
                    <strong>{t.title}</strong>
                  </span>
                  <span className="text-xs text-primary">
                    {t.status} · {t.priority} · {t.due ?? "No deadline"}
                  </span>
                </button>
              ))}
            </div>
          ) : boardTab === "Members" ? (
            <Members data={data} send={send} />
          ) : boardTab === "Inbox" ? (
            <div className="max-w-3xl space-y-3">
              <h3 className="font-semibold">Notifications across workspaces</h3>
              {!data.alerts.length && (
                <p className="text-text-muted">
                  Assignments and review updates will appear here.
                </p>
              )}
              {data.alerts.map((a) => (
                <article
                  key={a.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4"
                >
                  <div className="min-w-0 break-words">
                    <p className="text-xs text-text-muted">
                      {data.spaces.find((s) => s.id === a.space)?.name}
                    </p>
                    <strong>{a.title}</strong>
                    <p className={a.seen ? "text-text-muted" : "text-primary"}>
                      {a.body}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const ok = await send({
                        op: "read",
                        space: a.space,
                        id: a.id,
                      });
                      if (ok) {
                        window.location.assign(
                          "/team?space=" +
                            a.space +
                            "&project=" +
                            a.project +
                            "&task=" +
                            a.task,
                        );
                      }
                    }}
                  >
                    Open
                  </Button>
                </article>
              ))}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {project && (
                  <div>
                    <select
                      aria-label="Project"
                      value={project.id}
                      onChange={(e) => setProjectId(e.target.value)}
                    >
                      {data.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.archived ? " (archived)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {manager && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setPanel("New project")}
                    >
                      New project
                    </Button>
                    {project && (
                      <>
                        <Button
                          variant="ghost"
                          onClick={() => setPanel("Edit project")}
                        >
                          Edit project
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (
                              project.archived ||
                              confirm(
                                "Archive this project? Its tasks will become read-only.",
                              )
                            )
                              void send({
                                op: "archive",
                                space,
                                id: project.id,
                                version: project.version,
                              });
                          }}
                        >
                          {project.archived ? "Restore" : "Archive"}
                        </Button>
                      </>
                    )}
                    {project && !project.archived && (
                      <Button
                        className="ml-auto"
                        onClick={() => setPanel("New task")}
                      >
                        + New task
                      </Button>
                    )}
                  </>
                )}
              </div>
              {project ? (
                <>
                  {project.description && (
                    <p className="break-words text-text-muted">
                      {project.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <select
                        aria-label="Filter tasks"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      >
                        {[
                          "All tasks",
                          "Assigned to me",
                          "Created by me",
                          "Awaiting review",
                        ].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <input
                        type="search"
                        placeholder="Search project"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                    <span className="text-xs text-text-muted">
                      {tasks.filter((t) => t.status === "Done").length} of{" "}
                      {tasks.length} complete
                    </span>
                  </div>
                  <WorkBoard
                    locked={project.archived || pending}
                    data={data}
                    tasks={tasks}
                    open={(t) => setSelected(t.id)}
                    move={(t, status) => {
                      if (
                        !manager &&
                        !["Todo", "In Progress", "In Review"].includes(status)
                      )
                        return setError(
                          "A manager reviews and approves completed work.",
                        );
                      if (
                        t.status === "In Review" &&
                        status === "In Progress"
                      ) {
                        setSelected(t.id);
                        return setError(
                          "Enter review feedback to request changes.",
                        );
                      }
                      void send({
                        op: "move",
                        space,
                        id: t.id,
                        version: t.version,
                        status,
                      });
                    }}
                  />
                </>
              ) : (
                <p className="rounded-xl border border-dashed border-border p-10 text-center text-text-muted">
                  {manager
                    ? "Create your first project to start assigning work."
                    : "Your manager can create a project to get started."}
                </p>
              )}
            </>
          )}
          <SlideOver
            isOpen={!!(task || panel)}
            onClose={close}
            title={task ? "Task details" : panel}
          >
            {task ? (
              <TaskPanel
                key={task.id}
                data={data}
                task={task}
                send={send}
                archived={
                  !!data.projects.find((p) => p.id === task.project)?.archived
                }
              />
            ) : (
              manager &&
              panel &&
              (panel === "New task" && project ? (
                <TaskEditor
                  data={data}
                  project={project.id}
                  send={send}
                  close={close}
                />
              ) : (
                <ProjectForm
                  space={space}
                  project={panel === "Edit project" ? project : undefined}
                  send={send}
                  close={close}
                />
              ))
            )}
          </SlideOver>
        </>
      )}
    </>
  );
}
