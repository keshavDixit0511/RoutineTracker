import { useState, useEffect, useRef } from "react";
import type { BoardData } from "@/types";

// Serialize saves and coalesce edits made while the last revision is in flight.
export function usePrivateBoard(
  owner: string,
  initial: BoardData,
  revision: number,
) {
  const [boardData, setBoardData] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [failure, setFailure] = useState("");
  const current = useRef(revision);
  const busy = useRef(false);
  const dirty = boardData !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!dirty || busy.current || failure) return;
    busy.current = true;
    async function save() {
      try {
        const response = await fetch("/api/board", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            owner,
            revision: current.current,
            snapshot: { version: 1, board: boardData },
          }),
        });
        if (response.status === 409) {
          setFailure(
            "Another tab changed this board. Download your edits before reloading.",
          );
          return;
        }
        if (!response.ok) throw new Error("Save failed");
        const result = await response.json();
        current.current = result.revision;
        setSaved(boardData);
      } catch {
        setFailure("Changes are unsaved. Check your connection and account.");
      } finally {
        busy.current = false;
      }
    }
    void save();
  }, [boardData, dirty, failure, owner, saved]);
  return {
    boardData,
    setBoardData,
    dirty,
    failure,
    retry: () => setFailure(""),
  };
}
