import { test, expect } from "vitest";
import { emptyBoard, snapshot } from "../lib/board/snapshot";
import {
  entries,
  finish,
  onDay,
  remaining,
  schedule,
  shift,
  streak,
  type Assignment,
} from "../lib/planner/day";
import type { Timer } from "../types";

test("local dates and streaks handle gaps, duplicates, leap days and unfinished today", () => {
  expect(shift("2024-02-28", 1)).toBe("2024-02-29");
  expect(shift("2026-03-08", 1)).toBe("2026-03-09");
  const dates = ["2024-02-29", "2024-02-28", "2024-02-28", "2024-02-25"];
  expect(streak(dates, "2024-03-01")).toEqual({ current: 2, best: 2 });
  expect(streak(dates, "2024-03-02")).toEqual({ current: 0, best: 2 });
});

test("recurrence keeps independent checkoffs, time overrides and moved occurrences", () => {
  const board = emptyBoard();
  board.series = [
    {
      id: "weekly",
      title: "Meet",
      frequency: "Weekly",
      starts: "2026-05-01",
      time: "09:15",
      minutes: 30,
      completedDates: ["2026-05-01"],
      appointment: true,
    },
  ];
  expect(entries(board, [], "2026-05-01")[0].done).toBe(true);
  expect(entries(board, [], "2026-05-02")).toHaveLength(0);
  const next = entries(board, [], "2026-05-08")[0];
  expect(next.done).toBe(false);
  const moved = schedule(board, next, {
    date: "2026-05-09",
    time: "10:30",
    minutes: 45,
  });
  expect(entries(moved, [], "2026-05-08")).toHaveLength(0);
  expect(entries(moved, [], "2026-05-09")[0].block?.time).toBe("10:30");
  expect(entries(moved, [], "2026-05-15")[0].block?.time).toBe("09:15");
  expect(snapshot.safeParse({ version: 1, board: moved }).success).toBe(true);
  board.series[0].frequency = "Weekdays";
  expect(entries(board, [], "2026-05-02")).toHaveLength(0);
  expect(entries(board, [], "2026-05-04")).toHaveLength(1);
});

test("a private plan references an assignment without copying its title or deadline", () => {
  const t: Assignment = {
    id: "a",
    key: "once",
    title: "Team item",
    due: "2026-05-08",
    status: "Todo",
    priority: "High",
    space: "b",
    project: "c",
    projectName: "Release",
    workspace: "Studio",
  };
  const date = "2026-05-06";
  const board = emptyBoard();
  const next = schedule(board, entries(board, [t], date)[0], {
    date,
    time: "10:15",
    minutes: 60,
  });
  expect(JSON.stringify(next)).not.toContain("Team item");
  const item = entries(next, [t], date)[0];
  expect(onDay(item, date, date)).toBe(true);
  expect(item.due).toBe("2026-05-08");
  expect(onDay(item, "2026-05-09", "2026-05-09")).toBe(true);
  expect(entries(next, [], date)).toEqual([]);
  expect(
    entries(next, [{ ...t, key: "again" }], date)[0].block,
  ).toBeUndefined();
});

test("timer recovery credits elapsed time once and handles paused time", () => {
  const timer: Timer = {
    id: "a",
    seconds: 1500,
    remaining: 1500,
    type: "focus",
    end: 1500000,
  };
  const board = { ...emptyBoard(), timer };
  expect(remaining(timer, 60000)).toBe(1440);
  expect(
    remaining({ ...timer, remaining: 1450, end: undefined }, 1200000),
  ).toBe(1450);
  const next = finish(board, "a", 1900000);
  expect(next.focusSessions[0].duration).toBe(25);
  expect(finish(next, "a", 2000000).focusSessions).toHaveLength(1);
  expect(finish(board, "a", 120000).focusSessions[0].duration).toBe(2);
});
