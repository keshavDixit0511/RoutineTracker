import { z } from "zod";
import type { BoardData } from "../../types";

const text = z.string();
const status = z.enum(["Todo", "In Progress", "In Review", "Done"]);
const priority = z.enum(["Low", "Medium", "High", "Urgent"]);
const item = z.object({ id: text, title: text, completed: z.boolean() });
const task = z.object({
  id: text,
  title: text,
  description: text.optional(),
  status,
  priority,
  projectId: text,
  appointment: z.boolean().optional(),
  dailyDate: text.optional(),
  dueDate: text.optional(),
  completedAt: text.optional(),
  assignee: z.object({ name: text, avatar: text.optional() }).optional(),
  subTasks: z
    .array(
      item.extend({ dueDate: text.optional(), priority: priority.optional() }),
    )
    .optional(),
});
const routine = z.object({
  id: text,
  type: z.enum(["morning", "night"]),
  tasks: z.array(
    item.extend({
      completedDates: z.array(z.iso.date()).optional(),
      starts: z.iso.date().optional(),
      archivedOn: z.iso.date().optional(),
    }),
  ),
});

export const boardSchema: z.ZodType<BoardData> = z.object({
  blocks: z
    .record(
      text,
      z.object({
        date: z.iso.date(),
        time: z.iso.time({ precision: -1 }).optional(),
        minutes: z.int().min(1).max(1440),
        pinned: z.boolean().optional(),
      }),
    )
    .optional(),
  series: z
    .array(
      z.object({
        id: text,
        title: text,
        starts: z.iso.date(),
        until: z.iso.date().optional(),
        frequency: z.enum(["Daily", "Weekdays", "Weekly"]),
        time: z.iso.time({ precision: -1 }).optional(),
        minutes: z.int().min(1).max(1440),
        appointment: z.boolean(),
        completedDates: z.array(z.iso.date()),
      }),
    )
    .optional(),
  reviews: z.record(z.iso.date(), text.max(2000)).optional(),
  timer: z
    .object({
      id: text,
      type: z.enum(["focus", "break"]),
      seconds: z.int().positive(),
      remaining: z.number().nonnegative(),
      end: z.number().optional(),
      itemKey: text.optional(),
    })
    .optional(),
  tasks: z.record(text, task),
  columns: z.record(
    status,
    z.object({ id: status, title: text, taskIds: z.array(text) }),
  ),
  columnOrder: z.array(status),
  projects: z.array(
    z.object({
      id: text,
      name: text,
      color: text,
      description: text.optional(),
    }),
  ),
  activeProjectId: text,
  team: z.array(
    z.object({
      id: text,
      name: text,
      role: text,
      email: text,
      avatar: text.optional(),
      bio: text.optional(),
    }),
  ),
  habits: z.array(
    z.object({
      id: text,
      title: text,
      description: text.optional(),
      color: text,
      icon: text.optional(),
      frequency: z.enum(["daily", "weekly"]),
      completedDates: z.array(text),
      streak: z.number(),
      longestStreak: z.number(),
      archivedOn: z.iso.date().optional(),
      createdAt: text,
    }),
  ),
  routines: z.object({ morning: routine, night: routine }),
  focusSessions: z.array(
    z.object({
      id: text,
      localDay: z.iso.date().optional(),
      itemKey: text.optional(),
      duration: z.number(),
      date: text,
      type: z.enum(["focus", "break"]),
    }),
  ),
});
export const snapshot = z.object({ version: z.literal(1), board: boardSchema });

export function emptyBoard(): BoardData {
  return {
    tasks: {},
    columns: {
      Todo: { id: "Todo", title: "To Do", taskIds: [] },
      "In Progress": { id: "In Progress", title: "In Progress", taskIds: [] },
      "In Review": { id: "In Review", title: "In Review", taskIds: [] },
      Done: { id: "Done", title: "Done", taskIds: [] },
    },
    columnOrder: ["Todo", "In Progress", "In Review", "Done"],
    projects: [{ id: "personal", name: "Personal", color: "bg-primary" }],
    activeProjectId: "personal",
    team: [],
    habits: [],
    focusSessions: [],
    routines: {
      morning: { id: "morning", type: "morning", tasks: [] },
      night: { id: "night", type: "night", tasks: [] },
    },
  };
}
