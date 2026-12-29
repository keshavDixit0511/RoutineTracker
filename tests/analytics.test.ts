import { expect, test } from "vitest";
import { emptyBoard } from "../lib/board/snapshot";
import { week } from "../lib/analytics";
test("rolling week uses eligible habit days, scheduled occurrence dates and focus without breaks", () => {
  const board = emptyBoard();
  const today = "2026-11-10";
  board.habits = [
    {
      id: "h",
      frequency: "daily",
      createdAt: "2026-11-08T12:00:00",
      title: "Walk",
      color: "red",
      completedDates: ["2026-11-08", "2026-11-08", today],
      streak: 40,
      longestStreak: 40,
      archivedOn: today,
    },
  ];
  board.focusSessions = [
    { type: "break", id: "b", date: today, duration: 10, localDay: today },
    {
      id: "f",
      type: "focus",
      date: "2026-11-11",
      duration: 27,
      localDay: today,
    },
  ];
  board.series = [
    {
      id: "s",
      title: "Stretch",
      starts: "2026-11-09",
      minutes: 15,
      frequency: "Daily",
      appointment: false,
      completedDates: ["2026-11-09"],
    },
  ];
  board.blocks = { "series:s:2026-11-09": { date: today, minutes: 15 } };
  const result = week(board, today);
  expect(result).toMatchObject({
    consistency: "50%",
    focus: 27,
    planned: 2,
    done: 1,
  });
  expect(result.habits[0]).toMatchObject({ current: 0, best: 1 });
  expect(result.daily[6].plan).toHaveLength(2);
  expect(week(board, "2026-10-01")).toMatchObject({
    consistency: "—",
    planned: 0,
    focus: 0,
  });
});
