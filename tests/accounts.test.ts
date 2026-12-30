import { test, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { emptyBoard, snapshot } from "../lib/board/snapshot";
import { credentials, displayName } from "../lib/auth/config";

test("validates names, emails and password length", () => {
  expect(displayName.parse("  Alex  ")).toBe("Alex");
  expect(displayName.safeParse(" ").success).toBe(false);
  expect(
    credentials.safeParse({ email: "alex@example.com", password: "short" })
      .success,
  ).toBe(false);
  expect(
    credentials.safeParse({ email: "invalid", password: "12345678" }).success,
  ).toBe(false);
});

test("boards have independent defaults and reject invalid versions and missing columns", () => {
  const board = emptyBoard();
  board.columns.Done.taskIds.push("finished");
  expect(
    snapshot.parse({ version: 1, board }).board.columns.Done.taskIds,
  ).toEqual(["finished"]);
  expect(emptyBoard().columns.Done.taskIds).toEqual([]);
  expect(snapshot.safeParse({ version: 2, board }).success).toBe(false);
  expect(
    snapshot.safeParse({ version: 1, board: { ...board, columns: {} } })
      .success,
  ).toBe(false);
});

test("the accounts migration isolates profile and board reads and writes", async () => {
  const db = new PGlite();
  const first = "11111111-1111-4111-8111-111111111111";
  const second = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(`create role authenticated; create role anon;
 create schema auth; create table auth.users(id uuid primary key);
 insert into auth.users values ('${first}'),('${second}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    await db.exec(
      readFileSync("supabase/migrations/20261230190645_accounts.sql", "utf8"),
    );
    await db.exec(`set role authenticated; set test.uid='${first}';
 insert into profiles values ('${first}','Alex');
 insert into private_boards(id,snapshot) values ('${first}','{}');`);
    for (const table of ["profiles", "private_boards"]) {
      await db.exec(`set test.uid='${first}'`);
      expect((await db.query("select * from " + table)).rows).toHaveLength(1);
      await expect(
        db.exec(`update ${table} set id='${second}'`),
      ).rejects.toThrow(/row-level security/);
      await db.exec(`set test.uid='${second}'`);
      expect((await db.query("select * from " + table)).rows).toHaveLength(0);
      expect(
        (await db.query("update " + table + " set id=id returning id")).rows,
      ).toHaveLength(0);
      await db.exec("set role anon");
      await expect(db.query("select * from " + table)).rejects.toThrow(
        /permission denied/,
      );
      await db.exec("set role authenticated");
    }
  } finally {
    await db.close();
  }
}, 30000);
