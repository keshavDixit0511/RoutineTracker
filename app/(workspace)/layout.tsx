import { redirect } from "next/navigation";
import { account } from "@/lib/auth/server";
import { emptyBoard, snapshot } from "@/lib/board/snapshot";
import { BoardProvider } from "@/context/BoardContext";
import { AppLayout } from "@/components/layout/AppLayout";

export const dynamic = "force-dynamic";

export default async function Workspace({
  children,
}: {
  children: React.ReactNode;
}) {
  const { db, user, name } = await account();
  if (!name) redirect("/account/onboarding");
  const { data, error } = await db
    .from("private_boards")
    .select("revision,snapshot")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Board unavailable");
  const initial = data ? snapshot.parse(data.snapshot).board : emptyBoard();
  return (
    <BoardProvider
      key={user.id}
      owner={user.id}
      name={name}
      initial={initial}
      revision={data?.revision ?? 0}
    >
      <AppLayout>{children}</AppLayout>
    </BoardProvider>
  );
}
