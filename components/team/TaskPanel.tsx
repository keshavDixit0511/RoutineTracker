import { useState } from "react";
import {
  priorities,
  stages,
  type Change,
  type View,
  type WorkTask,
} from "@/lib/work/model";
import { Button } from "@/components/ui/Button";
import { canProgress } from "./WorkBoard";

export type Send = (cmd: Change) => Promise<boolean>;
export function values(form: HTMLFormElement) {
  const data = new FormData(form);
  return (field: string) => String(data.get(field) ?? "").trim();
}

export function TaskEditor({
  data,
  project,
  task,
  send,
  close,
}: {
  data: View;
  project: string;
  task?: WorkTask;
  send: Send;
  close: () => void;
}) {
  // Retain the original edit version through background refreshes.
  const [initial] = useState(task);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const get = values(e.currentTarget);
        const fields = {
          space: data.current!,
          name: get("name"),
          description: get("description"),
          priority: priorities.find((p) => p === get("priority")) ?? "Medium",
          assignee: get("assignee"),
          due: get("due"),
        };
        if (
          await send(
            initial
              ? {
                  op: "editTask",
                  ...fields,
                  id: initial.id,
                  version: initial.version,
                }
              : {
                  op: "task",
                  ...fields,
                  project,
                  status: stages.find((s) => s === get("status")) ?? "Todo",
                },
          )
        )
          close();
      }}
    >
      <label>
        Task title
        <input
          name="name"
          required
          maxLength={160}
          defaultValue={initial?.title}
        />
      </label>
      <label>
        Description
        <textarea
          name="description"
          rows={3}
          maxLength={4000}
          defaultValue={initial?.description}
        />
      </label>
      <label>
        Assignee
        <select name="assignee" defaultValue={initial?.assignee ?? ""}>
          <option value="">Unassigned</option>
          {data.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={initial?.priority ?? "Medium"}>
          {priorities.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label>
        Deadline
        <input name="due" type="date" defaultValue={initial?.due ?? ""} />
      </label>
      {!initial && (
        <label>
          Starting status
          <select name="status" defaultValue="Todo">
            {stages.slice(0, 2).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
      <Button>{initial ? "Save changes" : "Create task"}</Button>
    </form>
  );
}

export function TaskPanel({
  data,
  task,
  send,
  archived,
}: {
  data: View;
  task: WorkTask;
  send: Send;
  archived: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const manager = data.role !== "Member";
  const editable = !archived && canProgress(data, task);
  const ref = { space: data.current!, id: task.id, version: task.version };
  const person = (id: string) =>
    data.members.find((m) => m.id === id)?.name ?? "Former member";
  if (editing && manager && !archived)
    return (
      <TaskEditor
        data={data}
        task={task}
        project={task.project}
        send={send}
        close={() => setEditing(false)}
      />
    );
  return (
    <div className="space-y-6 break-words">
      <div className="space-y-2">
        <p className="text-primary">
          {task.status} · {task.priority} priority
        </p>
        <h3 className="text-xl font-semibold">{task.title}</h3>
        <p className="whitespace-pre-wrap text-text-muted">
          {task.description}
        </p>
        <p>
          {task.assignee ? person(task.assignee) : "Unassigned"} ·{" "}
          {task.due ?? "No deadline"}
        </p>
        {manager && !archived && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            Edit task
          </Button>
        )}
      </div>
      {editable && (
        <div className="flex flex-wrap gap-2">
          {task.status === "In Review" ? (
            <>
              <Button
                onClick={() => send({ ...ref, op: "move", status: "Done" })}
              >
                Approve
              </Button>
              <form
                className="w-full space-y-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await send({
                    ...ref,
                    op: "move",
                    status: "In Progress",
                    body: values(e.currentTarget)("body"),
                  });
                }}
              >
                <input
                  name="body"
                  required
                  placeholder="Review feedback"
                  maxLength={2000}
                />
                <Button variant="outline">Request changes</Button>
              </form>
            </>
          ) : (
            stages
              .filter(
                (s) =>
                  s !== task.status &&
                  (manager || !["Backlog", "Done"].includes(s)),
              )
              .map((s) => (
                <Button
                  key={s}
                  variant={s === "In Review" ? "default" : "outline"}
                  size="sm"
                  onClick={() => send({ ...ref, op: "move", status: s })}
                >
                  {s === "In Review"
                    ? "Submit for review"
                    : s === "In Progress"
                      ? "Start work"
                      : s}
                </Button>
              ))
          )}
        </div>
      )}
      <section className="space-y-3">
        <h4 className="font-semibold">
          Subtasks · {task.steps.filter((s) => s.completed).length}/
          {task.steps.length}
        </h4>
        {task.steps.map((step) => (
          <div key={step.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={step.title}
              checked={step.completed}
              disabled={!editable}
              onChange={() => send({ ...ref, op: "toggle", step: step.id })}
            />
            <span
              className={step.completed ? "line-through text-text-muted" : ""}
            >
              {step.title}
            </span>
            {editable && (
              <button
                className="ml-auto text-xs text-text-muted"
                onClick={() =>
                  send({ ...ref, op: "deleteStep", step: step.id })
                }
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {editable && (
          <form
            className="flex items-end gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              if (await send({ ...ref, op: "step", name: values(f)("name") }))
                f.reset();
            }}
          >
            <input
              name="name"
              placeholder="New subtask"
              maxLength={160}
              required
            />
            <Button variant="secondary">Add</Button>
          </form>
        )}
      </section>
      <section className="space-y-4">
        <h4 className="font-semibold">Discussion & activity</h4>
        {!archived && (
          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              if (
                await send({ ...ref, op: "comment", body: values(f)("body") })
              )
                f.reset();
            }}
          >
            <textarea
              name="body"
              required
              maxLength={2000}
              placeholder="Write a comment"
            />
            <Button>Comment</Button>
          </form>
        )}
        {task.events.map((event) => (
          <article key={event.id} className="border-l-2 border-border pl-3">
            <p className="text-xs text-text-muted">
              {person(event.actor)} · {new Date(event.created).toLocaleString()}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{event.body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
