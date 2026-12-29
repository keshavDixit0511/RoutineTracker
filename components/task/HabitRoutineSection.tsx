"use client";
import { useState } from "react";
import { Moon, Sun, Plus, Flame, Archive, Repeat2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useBoard } from "@/context/BoardContext";
import { dayKey, shift, streak, toggle } from "@/lib/planner/day";
import type { Habit, RoutineTask } from "@/types";
import { Button } from "@/components/ui/Button";

const groups = {
  habit: ["Habits", Repeat2],
  morning: ["Morning", Sun],
  night: ["Evening", Moon],
} as const;
type Group = keyof typeof groups;
export function HabitRoutineSection({
  date,
  today,
}: {
  date: string;
  today: string;
}) {
  const { boardData, setBoardData } = useBoard();
  const [adding, setAdding] = useState<Group>();
  const [manage, setManage] = useState(false);
  const [habitId, setHabitId] = useState("");
  const habits = boardData.habits;
  const selected = habits.find((h) => h.id === habitId) ?? habits[0];
  const days = Array.from({ length: 84 }, (_, i) => shift(today, i - 83));
  function add(group: Group, title: string) {
    if (!title) return;
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const starts = date;
    setBoardData((b) => {
      if (group === "habit") {
        const habit: Habit = {
          id,
          title,
          color: "bg-primary",
          frequency: "daily",
          completedDates: [],
          streak: 0,
          longestStreak: 0,
          createdAt: date !== today ? parseISO(date).toISOString() : createdAt,
        };
        return { ...b, habits: [...b.habits, habit] };
      }
      const routine = b.routines[group];
      return {
        ...b,
        routines: {
          ...b.routines,
          [group]: {
            ...routine,
            tasks: [
              ...routine.tasks,
              { id, title, completed: false, completedDates: [], starts },
            ],
          },
        },
      };
    });
    if (group === "habit") setHabitId(id);
    setAdding(undefined);
  }
  function change(group: Group, id: string, archive = false) {
    if (!archive && date > today) return;
    const patch = (item: Habit | RoutineTask) =>
      archive
        ? { archivedOn: item.archivedOn ? undefined : today }
        : { completedDates: toggle(item.completedDates ?? [], date) };
    setBoardData((b) => {
      if (group === "habit")
        return {
          ...b,
          habits: b.habits.map((h) => {
            if (h.id !== id) return h;
            const updated = { ...h, ...patch(h) };
            const stats = streak(updated.completedDates, today);
            return {
              ...updated,
              streak: stats.current,
              longestStreak: stats.best,
            };
          }),
        };
      const routine = b.routines[group];
      return {
        ...b,
        routines: {
          ...b.routines,
          [group]: {
            ...routine,
            tasks: routine.tasks.map((t) =>
              t.id === id ? { ...t, ...patch(t), completed: false } : t,
            ),
          },
        },
      };
    });
  }
  return (
    <section className="rounded-2xl border border-border bg-surface px-5">
      <div className="flex items-center justify-between pt-5">
        <h2 className="text-lg font-semibold tracking-tight">Daily rituals</h2>
        <button
          className="text-xs text-primary"
          onClick={() => setManage(!manage)}
        >
          {manage ? "Done" : "Manage"}
        </button>
      </div>
      {(["morning", "habit", "night"] as const).map((group) => {
        const [label, Icon] = groups[group];
        const list: (Habit | RoutineTask)[] =
          group === "habit" ? habits : boardData.routines[group].tasks;
        const items = list.filter(
          (t) =>
            manage ||
            ((!t.archivedOn || date < t.archivedOn) &&
              date >=
                ("createdAt" in t
                  ? dayKey(new Date(t.createdAt))
                  : (t.starts ?? ""))),
        );
        return (
          <div
            key={group}
            className="border-b border-border py-4 last:border-0"
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-medium">
                <Icon size={16} className="text-primary" />
                {label}
              </h3>
              <button
                aria-label={"Add " + label}
                onClick={() => setAdding(adding === group ? undefined : group)}
                className="rounded-md bg-surface-hover p-1.5"
              >
                <Plus size={15} />
              </button>
            </div>
            {!items.length && adding !== group && (
              <button
                className="py-1 text-xs text-text-muted hover:text-primary"
                onClick={() => setAdding(group)}
              >
                Add {group === "habit" ? "a habit" : "a step"}
              </button>
            )}
            {items.map((t) => {
              const dates = t.completedDates ?? [];
              const checked = dates.includes(date);
              const stats = streak(dates, today);
              return (
                <div key={t.id} className="flex items-center gap-2 py-1.5">
                  <label className="flex min-w-0 grow items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-primary"
                      disabled={date > today || manage}
                      checked={checked}
                      onChange={() => change(group, t.id)}
                    />
                    <span
                      className={
                        "break-words min-w-0 " +
                        (checked ? "line-through text-text-muted" : "")
                      }
                    >
                      {t.title}
                    </span>
                  </label>
                  {manage ? (
                    <button
                      className="text-xs text-primary"
                      onClick={() => change(group, t.id, true)}
                      aria-label={
                        (t.archivedOn ? "Restore " : "Archive ") + t.title
                      }
                    >
                      {t.archivedOn ? "Restore" : <Archive size={15} />}
                    </button>
                  ) : (
                    group === "habit" && (
                      <button
                        className="flex items-center gap-1 text-xs text-primary"
                        onClick={() => setHabitId(t.id)}
                        aria-label={t.title + " streak " + stats.current}
                      >
                        <Flame size={13} />
                        {stats.current}
                      </button>
                    )
                  )}
                </div>
              );
            })}
            {adding === group && (
              <form
                className="mt-2 flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  add(
                    group,
                    String(new FormData(e.currentTarget).get("title")).trim(),
                  );
                }}
              >
                <input
                  autoFocus
                  className="min-w-0 grow rounded-lg border border-border bg-background px-2"
                  required
                  name="title"
                  maxLength={100}
                  aria-label={label + " title"}
                  placeholder={group === "habit" ? "Read 20 pages" : "New step"}
                />
                <Button size="sm">Add</Button>
              </form>
            )}
          </div>
        );
      })}
      {selected && (
        <div className="space-y-3 py-5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <select
              className="max-w-40 truncate bg-surface font-medium"
              aria-label="Habit history"
              value={selected.id}
              onChange={(e) => setHabitId(e.target.value)}
            >
              {habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
            <span className="text-xs text-text-muted">
              Best · {streak(selected.completedDates, today).best}d
            </span>
          </div>
          <div
            className="grid grid-flow-col grid-cols-12 grid-rows-7 gap-1"
            aria-label="Last 12 weeks"
          >
            {days.map((day) => (
              <span
                key={day}
                title={
                  format(parseISO(day), "MMM d") +
                  (selected.completedDates.includes(day) ? " · Complete" : "")
                }
                className={
                  "h-3 rounded-sm " +
                  (selected.completedDates.includes(day)
                    ? "bg-primary"
                    : "bg-border")
                }
              />
            ))}
          </div>
          <div className="flex justify-between text-xs text-text-muted">
            <span>12 weeks ago</span>
            <span>Today</span>
          </div>
        </div>
      )}
    </section>
  );
}
