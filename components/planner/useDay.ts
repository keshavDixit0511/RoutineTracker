"use client";
import { useEffect, useState } from "react";
import { useBoard } from "@/context/BoardContext";
import { dayKey, assignments, type Assignment } from "@/lib/planner/day";

export function useDay() {
  const { owner } = useBoard();
  const [today, setToday] = useState("");
  const [work, setWork] = useState<Assignment[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true,
      serial = 0;
    async function update() {
      const version = ++serial;
      setToday(dayKey(new Date()));
      try {
        const response = await fetch("/api/assignments", { cache: "no-store" });
        if (response.status === 401) {
          window.location.assign("/account/login");
          return;
        }
        const result = await response.json();
        if (!live || version !== serial) return;
        if (result.owner !== owner) {
          window.location.reload();
          return;
        }
        setWork(assignments.parse(result.items));
        setFailed(false);
      } catch {
        if (live && version === serial) {
          setFailed(true);
          setWork([]);
        }
      }
    }
    const refresh = () => {
      if (!document.hidden) void update();
    };
    void update();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [owner]);
  return { today, work, failed };
}
