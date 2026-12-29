"use client";
import { useState, useMemo, useSyncExternalStore } from "react";
import { format, parseISO } from "date-fns";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { useBoard } from "@/context/BoardContext";
import { shift, dayKey } from "@/lib/planner/day";
import { week, percent } from "@/lib/analytics";

function subscribe(refresh: () => void) {
  const timer = setInterval(refresh, 30000);
  return () => clearInterval(timer);
}
export function useToday() {
  return useSyncExternalStore(
    subscribe,
    () => dayKey(new Date()),
    () => "",
  );
}
export function Metrics({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([title, value]) => (
        <div key={title} className="panel">
          <dt className="text-text-muted">{title}</dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
const label = (date: string, pattern = "MMM d") =>
  format(parseISO(date), pattern);
export function DashboardView() {
  const { boardData } = useBoard();
  const today = useToday();
  const [offset, setOffset] = useState(0);
  const [index, select] = useState(6);
  const stats = useMemo(
    () => (boardData && today ? week(boardData, shift(today, offset)) : null),
    [today, boardData, offset],
  );
  if (!stats) return <p role="status">Loading your week…</p>;
  const day = stats.daily[index];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2>Personal progress</h2>
          <p>Only you can see these activities.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            aria-label="Previous week"
            onClick={() => setOffset(offset - 7)}
          >
            <ChevronLeft />
          </button>
          {label(stats.daily[0].date)} –{" "}
          {label(stats.daily[6].date, "MMM d, yyyy")}
          <button
            aria-label="Next week"
            disabled={!offset}
            onClick={() => setOffset(offset + 7)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <Metrics
        items={[
          ["Plan completed", stats.done + " / " + stats.planned],
          ["Habit consistency", stats.consistency],
          ["Focus time", stats.focus + " min"],
          ["Routine checkoffs", stats.routines],
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="panel">
          <h2>Daily progress</h2>
          <p>Completed activities by scheduled day</p>
          <div className="my-5 grid grid-cols-7 gap-1">
            {stats.daily.map(({ date, plan, done }, i) => (
              <button
                key={date}
                aria-label={
                  label(date, "MMMM d") +
                  ", " +
                  done +
                  " of " +
                  plan.length +
                  " activities completed"
                }
                aria-pressed={index === i}
                onClick={() => select(i)}
                className="flex flex-col items-center gap-2 rounded-xl py-3 text-xs hover:bg-surface-hover aria-pressed:bg-gold-bg aria-pressed:text-primary"
              >
                {done}/{plan.length}
                <span className="flex h-24 w-4 items-end rounded-full bg-border">
                  <span
                    className="w-full rounded-full bg-primary"
                    style={{
                      height: plan.length ? percent(done, plan.length) : 0,
                    }}
                  />
                </span>
                <span>
                  {label(date, "EEE")}
                  <br />
                  {label(date, "d")}
                </span>
              </button>
            ))}
          </div>
          <h3 className="font-semibold">{label(day.date, "EEEE, MMM d")}</h3>
          <p>
            {Math.round(day.focus)} min focused · {day.routines}/{day.total}{" "}
            routine steps
          </p>
          {day.plan.map((t) => (
            <div className="row" key={t.key}>
              {t.title}
              <span>{t.done ? "Done" : "Open"}</span>
            </div>
          ))}
          {!day.plan.length && <p>No personal activities scheduled.</p>}
        </section>
        <section className="panel">
          <h2>Weekly achievements</h2>
          <p>
            {stats.finished.length} personal tasks finished · {stats.perfect}{" "}
            full plans completed
          </p>
          {stats.finished.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-primary">
                Finished tasks
              </summary>
              {stats.finished.map((t) => (
                <div key={t.id} className="row">
                  {t.title}
                  <span>{label(t.date)}</span>
                </div>
              ))}
            </details>
          )}
          <h2 className="mt-6">Daily habit streaks</h2>
          <p>At the end of this period</p>
          {stats.habits.map((h) => (
            <div className="row" key={h.id}>
              <div>
                {h.title}
                <p>
                  {h.done}/{h.total} days · Best {h.best}
                </p>
              </div>
              <span className="flex items-center gap-1 text-primary">
                <Flame size={16} />
                {h.current} days
              </span>
            </div>
          ))}
          {!stats.habits.length && (
            <p className="my-4">No daily habits in this period.</p>
          )}
          <Link className="mt-4 inline-block text-primary" href="/daily">
            Open My Day →
          </Link>
        </section>
      </div>
    </>
  );
}
