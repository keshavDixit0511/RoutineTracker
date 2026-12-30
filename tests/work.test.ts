import { PGlite } from "@electric-sql/pglite";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { view } from "../lib/work/model";

test("workspace roles, invitations, review, reassignment, stale writes and removal", async () => {
  const db = new PGlite();
  const [owner, manager, member, outside] = Array.from({ length: 4 }, () =>
    crypto.randomUUID(),
  );
  const act = async (person: string) =>
    db.exec("set test.uid='" + person + "'");
  const load = async (space?: string) =>
    view.parse(
      (
        await db.query<{ v: unknown }>("select public.work_view($1) v", [
          space ?? null,
        ])
      ).rows[0].v,
    );
  const assigned = async () =>
    (
      await db.query<{ feed: { key: string }[] }>(
        "select public.my_assignments() feed",
      )
    ).rows[0].feed;
  let space = "";
  const change = async (op: string, fields: object = {}) =>
    (
      await db.query<{ id: string }>("select public.work_change($1) id", [
        JSON.stringify({ op, space: space || undefined, ...fields }),
      ])
    ).rows[0].id;
  try {
    await db.exec(`create role anon; create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,last_sign_in_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    for (const file of [
      "20261230190645_accounts",
      "20261230190702_work",
      "20261230190706_my_day",
      "20261230190714_insights",
      "20261230190854_work_rls",
    ])
      await db.exec(
        readFileSync("supabase/migrations/" + file + ".sql", "utf8"),
      );
    for (const id of [owner, manager, member, outside]) {
      await db.query("insert into auth.users values($1,$2,now())", [
        id,
        id + "@example.com",
      ]);
      await db.query("insert into profiles values($1,'Test')", [id]);
    }
    await db.exec("set role authenticated");
    await act(owner);
    space = await change("create", { name: "Studio" });
    const another = await change("create", { name: "Other" });
    expect((await load(another)).spaces).toHaveLength(2);
    for (const id of [manager, member, outside]) {
      await act(owner);
      await change("invite", { email: id + "@example.com" });
      await act(id);
      const offer = (await load()).offers[0];
      await change(id === outside ? "decline" : "accept", { id: offer.id });
      await expect(change("accept", { id: offer.id })).rejects.toThrow(
        /expired/,
      );
    }
    await act(owner);
    await change("role", { id: manager, role: "Manager" });
    await act(manager);
    await expect(change("remove", { id: member })).rejects.toThrow(/Owner/);
    await change("project", { name: "Launch" });
    const project = (await load()).projects[0].id;
    const fields = {
      name: "Checkout",
      assignee: member,
      project,
      priority: "High",
    };
    await change("task", fields);
    expect(await assigned()).toEqual([]);
    await act(member);
    const {
      tasks: [task],
      alerts,
    } = await load();
    const id = task.id;
    const [original] = await assigned();
    expect(original).toMatchObject({ id, title: "Checkout" });
    expect(alerts[0].body).toBe("Assigned to you");
    await expect(change("project", { name: "No" })).rejects.toThrow(/Manager/);
    await expect(
      change("editTask", { ...fields, id, version: 1 }),
    ).rejects.toThrow(/unavailable/);
    await change("step", { id, version: 1, name: "Inspect" });
    await change("toggle", {
      id,
      version: 2,
      step: (await load()).tasks[0].steps[0].id,
    });
    await change("comment", { id, body: "Ready" });
    await change("move", { id, version: 3, status: "In Review" });
    await expect(
      change("move", { id, version: 4, status: "Done" }),
    ).rejects.toThrow(/unavailable/);
    await act(manager);
    await expect(
      change("move", { id, version: 3, status: "Done" }),
    ).rejects.toThrow(/changed/);
    await change("move", {
      id,
      version: 4,
      status: "In Progress",
      body: "Update copy",
    });
    await act(member);
    await change("move", { id, version: 5, status: "In Review" });
    await act(manager);
    await change("move", { id, version: 6, status: "Done" });
    expect((await load()).tasks[0].events).toHaveLength(8);
    await change("editTask", { ...fields, id, assignee: manager, version: 7 });
    expect((await assigned())[0].key).not.toBe(original.key);
    await act(member);
    expect(await assigned()).toEqual([]);
    await act(manager);
    await change("move", { id, version: 8, status: "Todo" });
    await act(owner);
    await change("remove", { id: manager });
    expect((await load(space)).tasks[0]).toMatchObject({
      status: "Backlog",
      assignee: null,
    });
    const milestones = () =>
      db.query<{ mid: string }>(
        "select public.save_milestone($1,$2,'Launch','2027-01-01',array[$3::uuid]) mid",
        [space, project, id],
      );
    const report = () =>
      db.query<{ data: { tasks: { milestone: string }[] } }>(
        "select public.team_report($1) data",
        [space],
      );
    await act(member);
    await db.query("insert into private_boards(id,snapshot) values ($1,$2)", [
      member,
      JSON.stringify({ title: "Private journal" }),
    ]);
    await expect(milestones()).rejects.toThrow(/Manager/);
    expect(
      JSON.stringify((await db.query("select public.export_personal()")).rows),
    ).toContain("Private journal");
    await act(owner);
    const mid = (await milestones()).rows[0].mid;
    expect((await report()).rows[0].data.tasks[0].milestone).toBe(mid);
    expect(JSON.stringify((await report()).rows)).not.toContain(
      "Private journal",
    );
    expect(
      JSON.stringify((await db.query("select public.export_personal()")).rows),
    ).not.toContain("Private journal");
    await expect(milestones()).rejects.toThrow(/selection/);
    await db.query(
      "select public.save_milestone($1,$2,'Next','2027-01-01','{}',$3,array[$4::uuid])",
      [space, project, mid, id],
    );
    await change("archive", { id: project, version: 1 });
    await expect(change("comment", { id, body: "No" })).rejects.toThrow(
      /unavailable/,
    );
    for (const id of [outside, manager]) {
      await act(id);
      await expect(report()).rejects.toThrow(/unavailable/);
      expect((await load(space)).tasks).toHaveLength(0);
      await expect(change("project", { name: "No" })).rejects.toThrow(
        /unavailable/,
      );
      await expect(db.exec("select * from work.tasks")).rejects.toThrow(
        /permission denied/,
      );
    }
    await act(owner);
    expect(
      (
        await db.query<{ spaces: unknown[] }>(
          "select public.owned_spaces() spaces",
        )
      ).rows[0].spaces,
    ).toHaveLength(2);
    const close = (
      to: string,
      solo: boolean,
      confirm = "DELETE " + owner + "@example.com",
    ) =>
      db.query("select public.close_account($1,$2,$3)", [
        confirm,
        JSON.stringify({ [space]: to }),
        solo,
      ]);
    await expect(close(member, true, "wrong")).rejects.toThrow(/sign-in/);
    await expect(close(outside, true)).rejects.toThrow(/successor/);
    await expect(close(member, false)).rejects.toThrow(/solo/);
    await close(member, true);
    await act(member);
    expect(
      (await db.query("select public.team_report($1)->>'role' role", [space]))
        .rows,
    ).toEqual([{ role: "Owner" }]);
    await db.exec("reset role");
    expect(
      (await db.query("select id from auth.users where id=$1", [owner])).rows,
    ).toEqual([]);
    expect(
      (await db.query("select id from work.spaces where id=$1", [another]))
        .rows,
    ).toEqual([]);
  } finally {
    await db.close();
  }
}, 60000);
