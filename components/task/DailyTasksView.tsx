"use client";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock3,
  ListChecks,
  NotebookPen,
  LockKeyhole,
} from "lucide-react";
import { useBoard } from "@/context/BoardContext";
import { cn } from "@/lib/utils";
import { HabitRoutineSection } from "./HabitRoutineSection";
import { QuickAdd, PlanForm, Review } from "@/components/planner/PlannerForms";
import { Timeline } from "@/components/planner/Timeline";
import { useDay } from "@/components/planner/useDay";
import { SlideOver } from "@/components/ui/SlideOver";
import { Button } from "@/components/ui/Button";
import {
  entries,
  shift,
  onDay,
  schedule,
  dayKey,
  type Entry,
} from "@/lib/planner/day";
import type { Block } from "@/types";

export function DailyTasksView() {
  const { boardData: board, setBoardData } = useBoard();
  const { work, failed, today } = useDay();
  const [chosen, choose] = useState("");
  const [filter, setFilter] = useState("All");
  const [blocking, setBlocking] = useState(false);
  const [panel, show] = useState("");
  const [message, say] = useState("");
  const [search, setSearch] = useState("");
  if (!today)
    return <div className="p-8 text-text-muted">Loading your day…</div>;
  const day = chosen || today;
  const date = parseISO(day);
  const all = entries(board, work, day);
  const matches = (t: Entry) =>
    filter === "All" || (filter === "Work" ? !!t.work : !t.work);
  const time = (t: Entry) =>
    t.block?.date === day && t.block.time ? t.block.time : "99";
  const byDay = all.filter((t) => onDay(t, day, today));
  const items = byDay
    .filter(matches)
    .sort(
      (a, b) =>
        time(a).localeCompare(time(b)) ||
        Number(!!b.block?.pinned) - Number(!!a.block?.pinned),
    );
  const pool = all.filter(
    (t) =>
      !t.done &&
      !t.series &&
      !t.appointment &&
      t.block?.date !== day &&
      matches(t),
  );
  const selected = all.find((t) => t.key === panel);
  const planned = byDay.filter((t) => t.block?.date === day);
  const done = items.filter((t) => t.done).length;
  const focus = Math.round(
    board.focusSessions
      .filter(
        (s) =>
          s.type === "focus" &&
          (filter === "All" || !s.itemKey?.startsWith("work:")) &&
          (s.localDay ?? dayKey(new Date(s.date))) === day,
      )
      .reduce((n, s) => n + s.duration, 0),
  );
  function move(t: Entry, block: Block) {
    const next = {
      ...block,
      pinned: block.date === t.block?.date ? t.block?.pinned : false,
    };
    setBoardData((b) => schedule(b, t, next));
  }
  function pin(t: Entry) {
    const pinned = t.block?.date === day && t.block.pinned;
    if (!pinned && planned.filter((e) => e.block?.pinned).length >= 3)
      return say(
        "You can star up to three priorities per day. Unstar one to switch.",
      );
    say("");
    setBoardData((b) =>
      schedule(b, t, { minutes: 30, ...t.block, date: day, pinned: !pinned }),
    );
  }
  function switchDate(value: string) {
    if (!value || value.length !== 10) return;
    choose(value === today ? "" : value);
    say("");
  }
  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-[1390px] space-y-5 px-4 py-5 text-sm md:px-8 md:py-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {format(date, "EEEE, MMMM d")}
            </h2>
            <p className="mt-2 text-xs text-text-muted">
              {done} of {items.length} complete ·{" "}
              {planned.filter((e) => matches(e) && e.block?.pinned).length}/3
              priorities
              {filter !== "Work" && <> · {focus} min focused</>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => switchDate(today)}>
              Today
            </Button>
            <label className="relative grid size-9 place-items-center rounded-md border border-border">
              <CalendarDays size={16} />
              <input
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                type="date"
                aria-label="Choose day"
                value={day}
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => switchDate(e.target.value)}
              />
            </label>
            {filter !== "Work" && (
              <Button variant="secondary" onClick={() => show("review")}>
                <NotebookPen size={15} className="mr-2" />
                Review day
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-2xl border border-border bg-surface p-1.5 sm:p-2">
          <button
            className="p-0.5 sm:p-2"
            aria-label="Previous week"
            onClick={() => switchDate(shift(day, -7))}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: 7 }, (_, i) => {
            const key = shift(day, i - ((date.getDay() + 6) % 7));
            const d = parseISO(key);
            return (
              <button
                key={key}
                aria-label={format(d, "MMMM d, yyyy")}
                aria-pressed={key === day}
                onClick={() => switchDate(key)}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2",
                  day === key
                    ? "bg-primary text-background"
                    : key === today
                      ? "bg-gold-bg text-primary"
                      : "text-text-muted hover:bg-surface-hover",
                )}
              >
                <span className="text-[10px] font-medium uppercase sm:tracking-wider">
                  {format(d, "EEE")}
                </span>
                <span className="text-base font-semibold sm:text-lg">
                  {d.getDate()}
                </span>
              </button>
            );
          })}
          <button
            className="p-0.5 sm:p-2"
            aria-label="Next week"
            onClick={() => switchDate(shift(day, 7))}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        {failed && (
          <p role="alert" className="text-orange-300">
            Assignments unavailable. Personal activities are still available.
          </p>
        )}
        <div
          className={cn(
            "grid items-start gap-6",
            filter !== "Work" && "lg:grid-cols-[minmax(0,1fr)_310px]",
          )}
        >
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border border-border bg-surface p-1">
                {["All", "Work", "Personal"].map((option) => (
                  <button
                    key={option}
                    aria-pressed={filter === option}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-medium",
                      filter === option
                        ? "bg-gold-bg text-primary"
                        : "text-text-muted",
                    )}
                    onClick={() => {
                      setFilter(option);
                      say("");
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <button
                className="flex items-center gap-1.5 text-xs text-text-muted hover:text-primary"
                onClick={() => setBlocking(!blocking)}
              >
                {blocking ? <ListChecks size={16} /> : <Clock3 size={16} />}
                {blocking ? "Agenda" : "Time blocks"}
              </button>
            </div>
            {filter !== "Work" && (
              <QuickAdd key={day} day={day} created={() => say("")} />
            )}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight">
                {blocking ? "Timeline" : "Agenda"}{" "}
                <span className="text-sm text-text-muted">{items.length}</span>
              </h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  show("pool");
                }}
              >
                Plan tasks ({pool.length})
              </Button>
            </div>
            {message && (
              <p role="status" className="text-primary">
                {message}
              </p>
            )}
            {items.length || blocking ? (
              <Timeline
                items={items}
                day={day}
                today={today}
                blocking={blocking}
                pin={pin}
                edit={(t) => show(t.key)}
                drop={(t, time) => {
                  if (time === "Anytime" && t.appointment)
                    return say("Appointments need a start time.");
                  move(t, {
                    minutes: t.block?.minutes ?? 30,
                    time: time === "Anytime" ? undefined : time,
                    date: day,
                  });
                }}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
                <CalendarDays size={26} className="mx-auto mb-3 text-primary" />
                <p className="font-medium">Nothing scheduled</p>
                <p className="mt-2 text-xs text-text-muted">
                  Use Plan tasks to bring in{" "}
                  {filter === "Personal"
                    ? "personal tasks"
                    : filter === "Work"
                      ? "your assignments"
                      : "existing tasks and assignments"}
                  .
                </p>
              </div>
            )}
            {filter !== "Work" && board.reviews?.[day] && (
              <div className="rounded-xl border border-border p-4">
                <h3 className="mb-2 flex items-center gap-2 font-medium">
                  <LockKeyhole size={14} />
                  Private reflection
                </h3>
                <p className="whitespace-pre-wrap break-words text-text-muted">
                  {board.reviews[day]}
                </p>
              </div>
            )}
          </div>
          {filter !== "Work" && (
            <HabitRoutineSection date={day} today={today} />
          )}
        </div>
      </div>
      <SlideOver
        isOpen={!!panel}
        onClose={() => show("")}
        title={
          panel === "review"
            ? "Daily review"
            : panel === "pool"
              ? "Plan tasks"
              : "Private schedule"
        }
      >
        {panel === "review" ? (
          <Review
            day={day}
            items={items.filter((t) => !t.block || t.block.date <= day)}
            close={() => show("")}
            move={(t, date) =>
              move(t, { ...t.block, minutes: t.block?.minutes ?? 30, date })
            }
          />
        ) : panel === "pool" ? (
          <div className="space-y-4">
            <p className="text-sm text-text-muted">
              Choose a task to schedule privately. Moving your time block leaves
              team deadlines unchanged.
            </p>
            <input
              type="search"
              placeholder="Find a task"
              className="account-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {!pool.length && <p>No other open tasks in this view.</p>}
            {pool
              .filter((t) =>
                t.title.toLowerCase().includes(search.toLowerCase()),
              )
              .map((t) => (
                <button
                  key={t.key}
                  className="block w-full rounded-xl border border-border p-4 text-left hover:border-primary"
                  onClick={() => show(t.key)}
                >
                  <span className="block break-words font-medium">
                    {t.title}
                  </span>
                  <span className="text-xs text-text-muted">
                    {t.work
                      ? t.work.workspace + " / " + t.work.projectName
                      : (t.project ?? "Personal")}
                    {t.due ? " · Due " + t.due : ""}
                    {t.block ? " · Planned " + t.block.date : ""}
                  </span>
                </button>
              ))}
          </div>
        ) : selected ? (
          <PlanForm
            key={selected.key}
            entry={selected}
            day={day}
            save={(block) => move(selected, block)}
            close={() => show("")}
          />
        ) : null}
      </SlideOver>
    </div>
  );
}
