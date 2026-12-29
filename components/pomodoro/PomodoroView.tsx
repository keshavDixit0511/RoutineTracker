"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { useBoard } from "@/context/BoardContext";
import { useDay } from "@/components/planner/useDay";
import { useRemaining } from "./FocusClock";
import {
  clock,
  finish,
  remaining,
  startTimer,
  dayKey,
} from "@/lib/planner/day";
import { Button } from "@/components/ui/Button";
import { Maximize, LockKeyhole } from "lucide-react";

export function PomodoroView() {
  const {
    boardData: { timer, focusSessions, tasks, series },
    setBoardData,
  } = useBoard();
  const { work } = useDay();
  function title(key: string) {
    const [scope, id] = key.split(":");
    if (scope === "work") return work.find((w) => w.key === id)?.title;
    if (scope === "series") return series?.find((s) => s.id === id)?.title;
    return tasks[id]?.title;
  }
  const [minutes, setMinutes] = useState(25);
  const [rest, setRest] = useState(5);
  const panel = useRef<HTMLDivElement>(null);
  const left = useRemaining(timer);
  const display = timer ? left : minutes * 60;
  const angle = timer ? (360 * left) / timer.seconds : 360;
  const history = focusSessions.slice().reverse();
  function start(type: "focus" | "break") {
    const next = startTimer(type, type === "focus" ? minutes : rest);
    setBoardData((b) => (b.timer ? b : { ...b, timer: next }));
  }
  function pause() {
    if (!timer) return;
    const now = Date.now();
    const next = timer.end
      ? { ...timer, end: undefined, remaining: remaining(timer, now) }
      : { ...timer, end: now + timer.remaining * 1000 };
    setBoardData((b) =>
      b.timer?.id === timer.id
        ? next.remaining
          ? { ...b, timer: next }
          : finish(b, timer.id, now)
        : b,
    );
  }
  function stop(discard = false) {
    if (!timer) return;
    const now = Date.now();
    setBoardData((b) =>
      b.timer?.id !== timer.id
        ? b
        : discard
          ? { ...b, timer: undefined }
          : finish(b, timer.id, now),
    );
  }
  return (
    <div className="h-full overflow-auto px-4 py-8">
      <div className="mx-auto max-w-xl space-y-7">
        <div className="flex items-center justify-between text-sm">
          <Link href="/" className="text-primary">
            ← My Day
          </Link>
          <span className="flex items-center gap-2 text-text-muted">
            <LockKeyhole size={14} />
            Private sessions
          </span>
        </div>
        <div
          ref={panel}
          className="relative flex flex-col items-center justify-center gap-6 rounded-3xl border border-border bg-surface p-6 text-center"
        >
          <button
            className="absolute right-5 top-5 text-text-muted"
            aria-label="Toggle fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : panel.current?.requestFullscreen?.()
            }
          >
            <Maximize size={18} />
          </button>
          <h2 className="font-semibold">
            {timer?.type === "break"
              ? "Break"
              : timer?.itemKey
                ? "Task focus"
                : "Focus session"}
            {timer && !timer.end ? " · Paused" : ""}
          </h2>
          {timer?.itemKey && (
            <p className="max-w-full break-words text-sm text-text-muted">
              {title(timer.itemKey)}
            </p>
          )}
          <div
            className="grid aspect-square w-full max-w-64 place-items-center rounded-full p-2"
            style={{
              background:
                "conic-gradient(var(--primary) " +
                angle +
                "deg,var(--border-subtle) 0)",
            }}
          >
            <div className="grid h-full w-full place-items-center rounded-full bg-background text-5xl font-semibold tabular-nums tracking-tight">
              {clock(display)}
            </div>
          </div>
          {timer ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={pause}>{timer.end ? "Pause" : "Resume"}</Button>
              <Button variant="outline" onClick={() => stop()}>
                Finish early
              </Button>
              <Button variant="ghost" onClick={() => stop(true)}>
                Discard
              </Button>
            </div>
          ) : (
            <>
              <div className="flex gap-5 text-xs text-text-muted">
                {(["Focus", "Break"] as const).map((label, i) => (
                  <label key={label}>
                    {label} minutes
                    <input
                      className="account-input text-center"
                      type="number"
                      min={1}
                      max={120}
                      value={i ? rest : minutes}
                      onChange={(e) =>
                        (i ? setRest : setMinutes)(Number(e.target.value))
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  disabled={
                    !Number.isInteger(minutes) || minutes < 1 || minutes > 120
                  }
                  onClick={() => start("focus")}
                >
                  Start focus
                </Button>
                <Button
                  variant="outline"
                  disabled={!Number.isInteger(rest) || rest < 1 || rest > 120}
                  onClick={() => start("break")}
                >
                  Start break
                </Button>
              </div>
            </>
          )}
        </div>
        <section>
          <h3 className="font-medium">Session history</h3>
          {!history.length && (
            <p className="mt-3 text-sm text-text-muted">
              Finished sessions will appear here.
            </p>
          )}
          {history.map((s) => (
            <div
              key={s.id}
              className="flex justify-between gap-2 border-b border-border py-3 text-sm"
            >
              <span className="min-w-0">
                {s.type === "focus" ? "Focus" : "Break"}
                {s.itemKey
                  ? " · " +
                    (s.itemKey.startsWith("work:") ? "Work" : "Personal")
                  : ""}
                {s.itemKey && (
                  <span className="block truncate text-xs text-text-muted">
                    {title(s.itemKey)}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-text-muted">
                {s.localDay ?? dayKey(new Date(s.date))}
              </span>
              <span className="tabular-nums">
                {clock(Math.round(s.duration * 60))}
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
