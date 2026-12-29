import { cookies } from "next/headers";
import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "RoutineTrack - Task Manager",
  description: "Plan private activities, focus sessions and shared projects.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme={
        (await cookies()).get("theme")?.value === "light" ? "light" : "dark"
      }
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
