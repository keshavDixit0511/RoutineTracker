import { EventEmitter } from "node:events";
import { createTransport } from "nodemailer";
import { z } from "zod";
import { database } from "@/lib/auth/server";
import { configuration } from "@/lib/auth/config";
import { command, view } from "@/lib/work/model";

// Only signal invalidation. The client always fetches fresh permission-checked data.
const changes = new EventEmitter().setMaxListeners(0);
function stream(request: Request, space: string) {
  let dispose: () => void;
  const channel = new ReadableStream({
    start(controller) {
      const send = () =>
        controller.enqueue(new TextEncoder().encode("data: refresh\n\n"));
      dispose = () => {
        clearTimeout(timer);
        changes.off(space, send);
        request.signal.removeEventListener("abort", close);
      };
      const close = () => {
        dispose();
        controller.close();
      };
      const timer = setTimeout(close, 25000);
      changes.on(space, send);
      request.signal.addEventListener("abort", close);
      controller.enqueue(new TextEncoder().encode("retry: 2000\n\n"));
    },
    cancel() {
      dispose();
    },
  });
  return new Response(channel, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function GET(request: Request) {
  const db = await database(true);
  const params = new URL(request.url).searchParams;
  const selected = z.uuid().safeParse(params.get("space"));
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  if (params.has("unread")) {
    const { data, error } = await db.rpc("work_unread");
    return Response.json(error ? 0 : data);
  }
  const { data, error } = await db.rpc("work_view", {
    selected: selected.success ? selected.data : null,
  });
  const result = view.safeParse(data);
  if (error || !result.success) {
    console.error(
      "Workspace read failed",
      error?.code,
      result.error?.issues.map((issue) => issue.path),
    );
    return new Response(null, { status: 503 });
  }
  if (
    params.has("events") &&
    selected.success &&
    result.data.current === selected.data
  )
    return stream(request, selected.data);
  return Response.json(result.data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function invite(email: string) {
  const config = configuration();
  const { SMTP_URL, INVITE_FROM } = process.env;
  if (!SMTP_URL || !INVITE_FROM || !config)
    return "Invitation saved. Email is disabled. Ask the recipient to open Workspaces with their verified account.";
  try {
    const smtp = createTransport(SMTP_URL);
    await smtp.sendMail({
      from: INVITE_FROM,
      to: email,
      subject: "Your RoutineTrack workspace invitation",
      text:
        "You have been invited to a RoutineTrack workspace. Sign in or create an account with this email address, then open Workspaces to accept or decline within seven days. " +
        config.site +
        "/team",
    });
    return "Invitation sent.";
  } catch {
    return "Invitation saved. Email delivery failed. The recipient can still respond in Workspaces.";
  }
}

export async function POST(request: Request) {
  const db = await database(true);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  if (request.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const input = command.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json(
      { error: "Check the required fields and try again." },
      { status: 400 },
    );
  const cmd = input.data;
  const { data, error } = await db.rpc("work_change", { cmd });
  if (error)
    return Response.json(
      {
        error:
          error.code === "P0001"
            ? error.message
            : "Unable to save. Refresh and check your selection.",
      },
      { status: 409 },
    );
  changes.emit(data);
  const notice = cmd.op === "invite" ? await invite(cmd.email) : undefined;
  return Response.json({ space: data, notice });
}
