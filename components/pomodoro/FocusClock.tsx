"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useBoard } from "@/context/BoardContext";
import { clock, remaining, finish } from "@/lib/planner/day";
import type { Timer } from "@/types";
import { Timer as TimerIcon } from "lucide-react";

export function useRemaining(timer?: Timer) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!timer?.end) return;
    const tick = () => setNow(Date.now());
    const initial = setTimeout(tick, 0);
    const id = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timer]);
  return timer && now ? remaining(timer, now) : (timer?.remaining ?? 0);
}

// Mounted above all workspace routes so changing screens never stops a session.
export function FocusClock() {
  const {
    boardData: { timer },
    setBoardData,
  } = useBoard();
  const left = useRemaining(timer);
  const path = usePathname();
  useEffect(() => {
    if (!timer?.end || left > 0) return;
    const now = Date.now();
    setBoardData((board) =>
      board.timer?.end === timer.end ? finish(board, timer.id, now) : board,
    );
  }, [left, timer, setBoardData]);
  if (!timer || path === "/pomodoro") return null;
  return (
    <Link
      className="flex items-center gap-1 rounded-lg bg-gold-bg px-2 py-1.5 text-xs font-medium tabular-nums text-primary"
      href="/pomodoro"
    >
      <TimerIcon size={15} />
      {clock(left)}
      {!timer.end && " Ⅱ"}
    </Link>
  );
}
