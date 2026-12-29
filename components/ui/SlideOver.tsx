"use client";

import * as React from "react";

import { X } from "lucide-react";

interface SlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function SlideOver({
  isOpen,
  onClose,
  title,
  children,
}: SlideOverProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    const dialog = ref.current;
    if (isOpen) dialog?.showModal();
    return () => dialog?.close();
  }, [isOpen]);
  if (!isOpen) return null;
  return (
    <dialog
      ref={ref}
      aria-label={title ?? "Details"}
      onCancel={onClose}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        )
          onClose();
      }}
      className="ml-auto h-dvh max-h-dvh w-full max-w-md flex-col border-l border-border bg-surface text-foreground shadow-2xl open:flex backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between border-b border-border p-6">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <button
          aria-label="Close panel"
          onClick={onClose}
          className="rounded-full p-2 text-text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
        {children}
      </div>
    </dialog>
  );
}
