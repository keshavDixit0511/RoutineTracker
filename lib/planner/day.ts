import {
  format,
  addDays,
  parseISO,
  isWeekend,
  differenceInCalendarDays,
} from "date-fns";
import { z } from "zod";
import type { Block, BoardData, Series, Timer } from "../../types";

export const assignments = z.array(
  z.object({
    key: z.uuid(),
    id: z.uuid(),
    title: z.string(),
    status: z.string(),
    priority: z.string(),
    due: z.iso.date().nullable(),
    project: z.uuid(),
    projectName: z.string(),
    space: z.uuid(),
    workspace: z.string(),
  }),
);
export type Assignment = z.infer<typeof assignments>[number];
export type Entry = {
  key: string;
  title: string;
  block?: Block;
  due?: string;
  done: boolean;
  appointment?: boolean;
  work?: Assignment;
  series?: Series;
  occurrence?: string;
  task?: string;
  project?: string;
};
export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
export const shift = (day: string, days: number) =>
  dayKey(addDays(parseISO(day), days));
export const toggle = (dates: string[], day: string) =>
  dates.includes(day) ? dates.filter((d) => d !== day) : [...dates, day];

export function streak(dates: string[], today: string) {
  const sorted = Array.from(new Set(dates.filter((d) => d <= today))).sort();
  let current = 0,
    best = 0,
    last = "";
  for (const day of sorted) {
    current = last && shift(last, 1) === day ? current + 1 : 1;
    best = Math.max(best, current);
    last = day;
  }
  return { current: last >= shift(today, -1) ? current : 0, best };
}

function occurs(series: Series, date: string) {
  if (date < series.starts || (series.until && date > series.until))
    return false;
  if (series.frequency === "Weekdays") return !isWeekend(parseISO(date));
  if (series.frequency === "Weekly")
    return (
      differenceInCalendarDays(parseISO(date), parseISO(series.starts)) % 7 ===
      0
    );
  return true;
}

// Occurrence identity stays tied to its original date even after rescheduling.
export function entries(board: BoardData, work: Assignment[], date: string) {
  const blocks = board.blocks ?? {};
  const result: Entry[] = [];
  for (const t of Object.values(board.tasks)) {
    const key = "personal:" + t.id;
    result.push({
      key,
      task: t.id,
      title: t.title,
      block:
        blocks[key] ??
        (t.dailyDate ? { date: t.dailyDate, minutes: 30 } : undefined),
      due:
        t.dueDate && /^\d{4}-\d\d-\d\d$/.test(t.dueDate)
          ? t.dueDate
          : undefined,
      done: t.status === "Done",
      appointment: t.appointment,
      project: board.projects.find((p) => p.id === t.projectId)?.name,
    });
  }
  for (const t of work) {
    const key = "work:" + t.key;
    result.push({
      key,
      title: t.title,
      work: t,
      block: blocks[key],
      due: t.due ?? undefined,
      done: t.status === "Done",
    });
  }
  for (const series of board.series ?? []) {
    const prefix = "series:" + series.id + ":";
    const dates = new Set([date]);
    for (const key of Object.keys(blocks))
      if (key.startsWith(prefix) && blocks[key].date === date)
        dates.add(key.slice(prefix.length));
    for (const original of dates) {
      if (!occurs(series, original)) continue;
      const key = prefix + original;
      const block = blocks[key] ?? {
        date: original,
        time: series.time,
        minutes: series.minutes,
      };
      if (block.date === date)
        result.push({
          key,
          title: series.title,
          series,
          occurrence: original,
          appointment: series.appointment,
          block,
          done: series.completedDates.includes(original),
        });
    }
  }
  return result;
}

export function schedule(
  board: BoardData,
  entry: Entry,
  block: Block,
): BoardData {
  const blocks = { ...board.blocks, [entry.key]: block };
  if (!entry.task) return { ...board, blocks };
  const task = board.tasks[entry.task];
  if (!task) return board;
  return {
    ...board,
    blocks,
    tasks: { ...board.tasks, [task.id]: { ...task, dailyDate: block.date } },
  };
}

export function onDay(entry: Entry, date: string, today: string) {
  if (entry.block?.date === date) return true;
  if (entry.done) return false;
  if (entry.due === date) return true;
  return (
    date === today &&
    ((!!entry.due && entry.due < date) ||
      (!entry.appointment && !!entry.block && entry.block.date < date))
  );
}

export const remaining = (timer: Timer, now: number) =>
  timer.end === undefined
    ? timer.remaining
    : Math.max(0, Math.min(timer.seconds, Math.ceil((timer.end - now) / 1000)));
export function startTimer(
  type: Timer["type"],
  minutes: number,
  itemKey?: string,
): Timer {
  const seconds = minutes * 60;
  return {
    id: crypto.randomUUID(),
    type,
    seconds,
    remaining: seconds,
    end: Date.now() + seconds * 1000,
    itemKey,
  };
}
export function finish(board: BoardData, id: string, now: number): BoardData {
  const timer = board.timer;
  if (!timer || timer.id !== id) return board;
  const elapsed = timer.seconds - remaining(timer, now);
  if (!elapsed || board.focusSessions.some((s) => s.id === id))
    return { ...board, timer: undefined };
  const end = new Date(Math.min(timer.end ?? now, now));
  return {
    ...board,
    timer: undefined,
    focusSessions: [
      ...board.focusSessions,
      {
        id,
        type: timer.type,
        duration: elapsed / 60,
        date: end.toISOString(),
        localDay: dayKey(end),
        itemKey: timer.itemKey,
      },
    ],
  };
}
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
