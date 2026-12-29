import { z } from "zod";
export const stages = [
  "Backlog",
  "Todo",
  "In Progress",
  "In Review",
  "Done",
] as const;
export const priorities = ["Low", "Medium", "High", "Urgent"] as const;
const id = z.uuid(),
  role = z.enum(["Owner", "Manager", "Member"]),
  name = z.string().trim().min(1).max(80),
  title = z.string().trim().min(1).max(160),
  version = z.int().positive();
const project = { name, description: z.string().max(2000) };
const fields = {
  name: title,
  description: z.string().max(4000),
  assignee: z.union([id, z.literal("")]),
  due: z.union([z.iso.date(), z.literal("")]),
  priority: z.enum(priorities),
};
const shared = { space: id };
const existing = { space: id, id };
const edit = { ...existing, version };
const body = z.string().trim().min(1).max(2000);
export const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), name }),
  z.object({ ...shared, op: z.literal("rename"), name }),
  z.object({ ...shared, op: z.literal("invite"), email: z.email().max(254) }),
  z.object({
    ...existing,
    op: z.enum(["cancel", "accept", "decline", "remove", "read"]),
  }),
  z.object({
    ...existing,
    op: z.literal("role"),
    role: z.enum(["Manager", "Member"]),
  }),
  z.object({ ...shared, op: z.literal("project"), ...project }),
  z.object({ ...edit, op: z.literal("editProject"), ...project }),
  z.object({ ...edit, op: z.literal("archive") }),
  z.object({
    ...shared,
    op: z.literal("task"),
    project: id,
    ...fields,
    status: z.enum(stages),
  }),
  z.object({ ...edit, op: z.literal("editTask"), ...fields }),
  z.object({
    ...edit,
    op: z.literal("move"),
    status: z.enum(stages),
    body: body.optional(),
  }),
  z.object({ ...existing, op: z.literal("comment"), body }),
  z.object({ ...edit, op: z.literal("step"), name: title }),
  z.object({ ...edit, op: z.enum(["toggle", "deleteStep"]), step: id }),
]);
const workTask = z.object({
  id,
  project: id,
  title,
  description: z.string(),
  creator: id,
  assignee: id.nullable(),
  priority: z.enum(priorities),
  status: z.enum(stages),
  due: z.string().nullable(),
  version,
  steps: z.array(z.object({ id, title, completed: z.boolean() })),
  events: z.array(
    z.object({
      id: z.number(),
      actor: id,
      created: z.string(),
      body: z.string(),
    }),
  ),
});
export const view = z.object({
  me: id,
  current: id.nullable(),
  role: role.nullable(),
  spaces: z.array(z.object({ id, name, role })),
  members: z.array(z.object({ id, name, role })),
  offers: z.array(z.object({ id, space: id, name })),
  invites: z.array(z.object({ id, email: z.string() })),
  projects: z.array(
    z.object({ id, ...project, archived: z.boolean(), version }),
  ),
  tasks: z.array(workTask),
  alerts: z.array(
    z.object({
      id,
      space: id,
      task: id,
      project: id,
      title,
      body: z.string(),
      seen: z.boolean(),
    }),
  ),
});
export type View = z.infer<typeof view>;
export type WorkTask = z.infer<typeof workTask>;
export type Stage = WorkTask["status"];
export type Change = z.infer<typeof command>;
