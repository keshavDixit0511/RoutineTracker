import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function register(page: Page, name: string, email: string) {
  await page.goto("/account/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await button(page, "Create account").click();
  await page.getByLabel("Display name").fill(name);
  await button(page, "Open my board").click();
  await expect(page.getByRole("link", { name: "Your profile" })).toBeVisible();
}

test("owner invites two users, manager assigns and reviews member work", async ({
  page: owner,
  browser,
  request,
}) => {
  test.setTimeout(160000);
  const manager = await browser.newPage({ baseURL: "http://127.0.0.1:3000" });
  const member = await browser.newPage({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 390, height: 844 },
  });
  for (const p of [owner, manager, member]) p.setDefaultTimeout(20000);
  const address = () => crypto.randomUUID() + "@example.com";
  const lead = address(),
    dev = address();
  try {
    await register(owner, "Maya", address());
    await owner.goto("/team");
    await owner.getByLabel("Workspace name").fill("Studio");
    await button(owner, "Create workspace").click();
    await button(owner, "Members").click();
    for (const [page, email, name] of [
      [manager, lead, "Alex"],
      [member, dev, "Sam"],
    ] as const) {
      await owner.getByLabel("Invite by email").fill(email);
      await button(owner, "Send invitation").click();
      await expect(owner.getByText(email, { exact: false })).toBeVisible();
      if (process.env.CHECK_INVITE_MAIL) {
        await expect(owner.getByText("Invitation sent.")).toBeVisible();
        const mail = await (
          await request.get("http://127.0.0.1:54324/api/v1/messages")
        ).json();
        expect(
          mail.messages.some(
            (m: { To: { Address: string }[] }) => m.To[0].Address === email,
          ),
        ).toBe(true);
      }
      await button(owner, "Dismiss").click();
      await register(page, name, email);
      await page.goto("/team");
      await button(page, "Accept").click();
      await expect(page.getByLabel("Current workspace")).toBeVisible();
      await expect(owner.getByLabel("Role for " + name)).toBeVisible();
    }
    await owner.getByLabel("Role for Alex").selectOption("Manager");
    await button(manager, "New project").click();
    await manager.getByLabel("Project name").fill("Launch");
    await button(manager, "Create project").click();
    await button(manager, "+ New task").click();
    await manager.getByLabel("Task title").fill("Build checkout");
    await manager.getByLabel("Assignee").selectOption({ label: "Sam" });
    await manager.getByLabel("Deadline").fill("2030-04-03");
    await manager.getByLabel("Priority").selectOption("High");
    await button(manager, "Create task").click();
    await expect(member.getByText("Build checkout")).toBeVisible();
    await expect(button(member, "+ New task")).toHaveCount(0);
    await member.goto("/");
    await member.getByRole("button", { name: /Plan tasks \(1/ }).click();
    await member.getByText("Build checkout").click();
    await member.getByLabel("Start time").fill("10:45");
    const saved = member.waitForResponse((r) => r.url().endsWith("/api/board"));
    await button(member, "Save plan").click();
    expect((await saved).status()).toBe(200);
    await expect(member.getByText("Due 2030-04-03")).toBeVisible();
    await member.reload();
    await expect(member.getByText("10:45", { exact: false })).toBeVisible();
    const shared = await (await manager.request.get("/api/work")).json();
    expect(shared.tasks[0].due).toBe("2030-04-03");
    expect(shared.tasks[0]).not.toHaveProperty("block");
    await member.goto("/team");
    await button(member, "My work").click();
    await expect(member.getByText(/High · 2030-04-03/)).toBeVisible();
    await member.getByText("Build checkout").click();
    await button(member, "Start work").click();
    await member.getByPlaceholder("New subtask").fill("Confirm prices");
    await button(member, "Add").click();
    await member.getByRole("checkbox", { name: "Confirm prices" }).click();
    await expect(
      member.getByRole("checkbox", { name: "Confirm prices" }),
    ).toBeChecked();
    await member.getByPlaceholder("Write a comment").fill("Ready for feedback");
    await button(member, "Comment").click();
    await button(member, "Submit for review").click();
    await manager.getByText("Build checkout").click();
    await expect(manager.getByText("Ready for feedback")).toBeVisible();
    await manager.getByPlaceholder("Review feedback").fill("Fix spacing");
    await button(manager, "Request changes").click();
    await expect(member.getByText(/Fix spacing/)).toBeVisible();
    await button(member, "Submit for review").click();
    await button(manager, "Approve").click();
    await expect(member.getByText("Done · High priority")).toBeVisible();
    await member.goto("/team?inbox=1");
    await member
      .getByRole("button", { name: "Open", exact: true })
      .first()
      .click();
    await expect(member.getByText("Task details")).toBeVisible();
    await manager.goto("/team");
    await manager.getByText("Build checkout").click();
    await button(manager, "Edit task").click();
    await manager.getByLabel("Assignee").selectOption({ label: "Alex" });
    await button(manager, "Save changes").click();
    await expect(member.getByText("Changed assignee to Alex")).toBeVisible();
    await manager.goto("/team");
    manager.once("dialog", (dialog) => dialog.accept());
    await button(manager, "Archive").click();
    await button(manager, "Restore").click();
    await expect(button(manager, "Archive")).toBeVisible();
    await member.goto("/board");
    await expect(member.getByText("Build checkout")).toHaveCount(0);
  } finally {
    await manager.close();
    await member.close();
  }
});

test("dragging a shared card persists its status across reloads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 960 });
  await register(page, "Robin", crypto.randomUUID() + "@example.com");
  await page.goto("/team");
  await page.getByLabel("Workspace name").fill("Team");
  await button(page, "Create workspace").click();
  await button(page, "New project").click();
  await page.getByLabel("Project name").fill("Release");
  await button(page, "Create project").click();
  await button(page, "+ New task").click();
  await page.getByLabel("Task title").fill("Draft brief");
  await button(page, "Create task").click();
  const lane = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /In Progress/ }) });
  const card = page.getByText("Draft brief", { exact: true });
  await expect(card).toBeVisible();
  await expect(page.getByLabel("Task title")).toHaveCount(0);
  const start = await card.boundingBox();
  const end = await lane.boundingBox();
  if (!start || !end) throw new Error("Card and lane must be visible");
  await page.mouse.move(start.x + 15, start.y + 5);
  await page.mouse.down();
  await page.mouse.move(end.x + 60, end.y + 105, { steps: 25 });
  await page.mouse.up();
  await expect(lane.getByText("Draft brief")).toBeVisible();
  await page.reload();
  await expect(lane.getByText("Draft brief")).toBeVisible();
});

test("workspace reporting and milestone membership persist", async ({
  page,
}) => {
  await register(page, "Jordan", crypto.randomUUID() + "@example.com");
  await page.goto("/team");
  await page.getByLabel("Workspace name").fill("Research");
  await button(page, "Create workspace").click();
  await button(page, "New project").click();
  await page.getByLabel("Project name").fill("Study");
  await button(page, "Create project").click();
  await button(page, "+ New task").click();
  await page.getByLabel("Task title").fill("Prepare questions");
  await button(page, "Create task").click();
  await expect(
    page.getByText("Prepare questions", { exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard?team=");
  await page.getByText("+ New milestone").click();
  await page.getByLabel("Milestone name").fill("Interview");
  await page.getByLabel("Target date").fill("2027-01-01");
  await page.getByLabel("Prepare questions").check();
  await button(page, "Save milestone").click();
  await expect(page.getByText("Milestone saved.")).toBeVisible();
  await page.reload();
  await expect(
    page.locator(".row").filter({ hasText: "Interview" }),
  ).toContainText("0/1");
});
