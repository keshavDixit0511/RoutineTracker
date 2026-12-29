"use client";

import { Avatar } from "@/components/ui/Avatar";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Bell, Menu, Sun, Moon } from "lucide-react";
import { FocusClock } from "@/components/pomodoro/FocusClock";
import { useBoard } from "@/context/BoardContext";
import Link from "next/link";

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const { boardData, name, saving } = useBoard();

  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    const update = () => {
      if (!document.hidden)
        void fetch("/api/work?unread=1", { cache: "no-store" })
          .then((r) => r.json())
          .then((n) => {
            if (typeof n === "number") setCount(n);
          })
          .catch(() => {});
    };
    const receive = (event: Event) => {
      if (event instanceof CustomEvent) setCount(event.detail);
    };
    update();
    const timer = setInterval(update, 20000);
    window.addEventListener("work-inbox", receive);
    return () => {
      clearInterval(timer);
      window.removeEventListener("work-inbox", receive);
    };
  }, []);
  const getPageTitle = () => {
    if (pathname === "/dashboard") return "Dashboard";
    if (pathname === "/tasks") return "My Tasks";
    if (pathname === "/team") return "Workspaces";

    if (pathname === "/" || pathname === "/daily") return "My Day";
    if (pathname === "/pomodoro") return "Focus";
    if (pathname === "/board" && boardData) {
      const activeProject = boardData.projects?.find(
        (p) => p.id === boardData.activeProjectId,
      );
      return `Board View${activeProject ? ` • ${activeProject.name}` : ""}`;
    }

    return "RoutineTrack";
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2 md:gap-4">
        <button
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={onMenuClick}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-hover/50 text-text-muted transition-colors hover:bg-primary/10 hover:text-primary xl:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-sm md:text-lg font-semibold text-foreground truncate max-w-[150px] md:max-w-none">
          {getPageTitle()}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-0 md:gap-4">
        <FocusClock />
        <button
          aria-label="Toggle color theme"
          className="p-2 text-text-muted hover:text-primary"
          onClick={() => {
            const root = document.documentElement;
            const theme = root.dataset.theme === "light" ? "dark" : "light";
            root.dataset.theme = theme;
            document.cookie =
              "theme=" + theme + "; Path=/; Max-Age=31536000; SameSite=Lax";
          }}
        >
          <Sun size={19} className="[[data-theme=light]_&]:hidden" />
          <Moon size={19} className="hidden [[data-theme=light]_&]:block" />
        </button>
        <Link
          href="/team?inbox=1"
          aria-label="Workspace inbox"
          className="relative rounded-full p-2 text-text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-gold px-1.5 text-xs font-medium text-background">
              {count}
            </span>
          )}
        </Link>

        <Link
          href="/account/profile"
          prefetch={false}
          onClick={(event) => {
            if (saving && !window.confirm("Leave with unsaved board changes?"))
              event.preventDefault();
          }}
          aria-label="Your profile"
          className="grid h-9 w-9 place-items-center overflow-hidden rounded-full font-semibold text-primary"
        >
          <Avatar name={name} />
        </Link>
      </div>
    </header>
  );
}
