import { z } from "zod";
import type { BoardData } from "../types";
import { dayKey, shift, entries, streak } from "./planner/day";

export const percent = (done: number, total: number) =>
  total ? Math.round((100 * done) / total) + "%" : "—";
function local(value: string) {
  const d = new Date(value);
  return Number.isFinite(d.valueOf()) ? dayKey(d) : "";
}

export function week(board: BoardData, end: string) {
  const days = Array.from({ length: 7 }, (_, i) => shift(end, i - 6));
  const habits = board.habits
    .filter((h) => h.frequency === "daily")
    .map((h) => {
      const start = local(h.createdAt);
      const eligible = days.filter(
        (d) => d >= start && (!h.archivedOn || d < h.archivedOn),
      );
      const checks = new Set(
        h.completedDates.filter(
          (d) => d >= start && (!h.archivedOn || d < h.archivedOn),
        ),
      );
      return {
        id: h.id,
        title: h.title,
        total: eligible.length,
        done: eligible.filter((d) => checks.has(d)).length,
        ...streak([...checks], end),
      };
    })
    .filter((h) => h.total);
  const minutes = new Map<string, number>();
  for (const s of board.focusSessions)
    if (s.type === "focus") {
      const d = s.localDay ?? local(s.date);
      minutes.set(d, (minutes.get(d) ?? 0) + s.duration);
    }
  const routines = [
    ...board.routines.morning.tasks,
    ...board.routines.night.tasks,
  ];
  // Read ordinary tasks once. Recurring occurrences depend on the selected day.
  const ordinary = entries({ ...board, series: [] }, [], end);
  const recurring = { ...board, tasks: {} };
  const finished = Object.values(board.tasks)
    .filter((t) => t.status === "Done" && t.completedAt)
    .map((t) => ({
      id: t.id,
      title: t.title,
      date: local(t.completedAt ?? ""),
    }))
    .filter((t) => days.includes(t.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const daily = days.map((date) => {
    const plan = ordinary
      .filter((t) => t.block?.date === date)
      .concat(entries(recurring, [], date));
    const checks = routines.filter(
      (t) =>
        (!t.starts || date >= t.starts) &&
        (!t.archivedOn || date < t.archivedOn),
    );
    return {
      date,
      plan,
      done: plan.filter((t) => t.done).length,
      focus: minutes.get(date) ?? 0,
      routines: checks.filter((t) => t.completedDates?.includes(date)).length,
      total: checks.length,
    };
  });
  return {
    daily,
    finished,
    perfect: daily.filter((d) => d.plan.length && d.done === d.plan.length)
      .length,
    habits,
    done: daily.reduce((s, d) => s + d.done, 0),
    planned: daily.reduce((s, d) => s + d.plan.length, 0),
    focus: Math.round(daily.reduce((s, d) => s + d.focus, 0)),
    consistency: percent(
      habits.reduce((s, h) => s + h.done, 0),
      habits.reduce((s, h) => s + h.total, 0),
    ),
    routines: daily.reduce((s, d) => s + d.routines, 0),
  };
}

const named = z.object({ id: z.uuid(), name: z.string() });
export const owned = z.array(named.extend({ people: named.array() }));
export const report = z.object({
  id: z.uuid().nullable(),
  role: z.enum(["Manager", "Member", "Owner"]).nullable(),
  people: named.array(),
  spaces: named.array(),
  projects: named.array(),
  milestones: named.extend({ project: z.uuid(), target: z.iso.date() }).array(),
  tasks: z
    .object({
      id: z.uuid(),
      title: z.string(),
      project: z.uuid(),
      assignee: z.uuid().nullable(),
      milestone: z.uuid().nullable(),
      due: z.iso.date().nullable(),
      status: z.string(),
    })
    .array(),
});
export type Report = z.infer<typeof report>;
export type Tasks = Report["tasks"];
export function groupTasks(
  tasks: Tasks,
  key: "project" | "assignee" | "milestone",
) {
  const groups = new Map<string | null, Tasks>();
  for (const t of tasks) {
    const list = groups.get(t[key]) ?? [];
    list.push(t);
    groups.set(t[key], list);
  }
  return groups;
}
