"use client";
import { useFormStatus } from "react-dom";
import { Button } from "./Button";

export function Submit({
  children,
  outline = false,
}: {
  children: React.ReactNode;
  outline?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      disabled={pending}
      type="submit"
      size="lg"
      variant={outline ? "outline" : "default"}
      className="w-full rounded-xl font-semibold"
    >
      {pending ? "Please wait…" : children}
    </Button>
  );
}
