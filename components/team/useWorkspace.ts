"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import { view, type Change, type View } from "@/lib/work/model";

export function useWorkspace() {
  const [data, setData] = useState<View>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const current = useRef("");
  const newest = useRef(0);
  const load = useCallback(async (space = current.current) => {
    current.current = space;
    const serial = ++newest.current;
    try {
      const response = await fetch(
        "/api/work?space=" + encodeURIComponent(space),
        { cache: "no-store" },
      );
      if (response.status === 401) {
        window.location.assign("/account/login");
        return;
      }
      const next = view.parse(await response.json());
      if (serial !== newest.current) return;
      current.current = next.current ?? "";
      setData(next);
      window.dispatchEvent(
        new CustomEvent("work-inbox", {
          detail:
            next.offers.length + next.alerts.filter((a) => !a.seen).length,
        }),
      );
    } catch {
      if (serial === newest.current)
        setError(
          "Could not refresh workspaces. Check your connection and database setup.",
        );
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void load();
    };
    void load(
      new URLSearchParams(window.location.search).get("space") ??
        localStorage.getItem("recentWorkspace") ??
        "",
    );
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 12000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);
  const spaceId = data?.current;
  useEffect(() => {
    if (!spaceId) return;
    localStorage.setItem("recentWorkspace", spaceId);
    const source = new EventSource("/api/work?events=1&space=" + spaceId);
    source.onmessage = () => void load();
    source.onopen = () => void load();
    return () => source.close();
  }, [spaceId, load]);
  async function change(cmd: Change) {
    setPending(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/work", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cmd),
      });
      if (response.status === 401) {
        window.location.assign("/account/login");
        return false;
      }
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        await load();
        return false;
      }
      if (result.notice) setNotice(result.notice);
      await load(cmd.op === "decline" ? current.current : result.space);
      return true;
    } catch {
      setError("Could not confirm the change. Refresh before retrying.");
      return false;
    } finally {
      setPending(false);
    }
  }
  return { data, error, setError, notice, setNotice, pending, load, change };
}
