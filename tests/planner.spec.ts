import { test, expect } from "@playwright/test";

test("private day planning, date-specific routines, review and persistent focus", async ({
  page,
}, info) => {
  test.setTimeout(130000);
  page.setDefaultTimeout(14000);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/account/register");
  await page.getByLabel("Email").fill(crypto.randomUUID() + "@example.com");
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await button("Create account").click();
  await page.getByLabel("Display name").fill("Aria");
  await button("Open my board").click();
  const add = page.getByLabel("New personal activity");
  await add.fill("Swimming");
  await button("Time and repeat options").click();
  await page.getByLabel("Activity type").selectOption("Appointment");
  await page.getByRole("combobox", { name: "Repeat" }).selectOption("Daily");
  await page.getByLabel("Start time").fill("09:30");
  await button("Add").click();
  await button("Prioritize Swimming").click();
  await button("Complete Swimming").click();
  await button("Add Morning").click();
  await page.getByLabel("Morning title").fill("Make bed");
  await page.getByLabel("Morning title").press("Enter");
  await page.getByLabel("Make bed").check();
  await button("Add Habits").click();
  await page.getByLabel("Habits title").fill("Read");
  await page.getByLabel("Habits title").press("Enter");
  await page.getByRole("checkbox", { name: "Read" }).check();
  await expect(button("Read streak 1")).toBeVisible();
  await button("Next week").click();
  await expect(page.getByLabel("Make bed")).not.toBeChecked();
  await expect(button("Complete Swimming")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await button("Today").click();
  await expect(page.getByLabel("Make bed")).toBeChecked();
  await expect(button("Complete Swimming")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await add.fill("Pack lunch");
  await add.press("Enter");
  await button("Time blocks").click();
  const source = page.getByLabel("Drag Pack lunch");
  const target = page.getByText("07:00", { exact: true });
  await expect(source).toBeVisible();
  await target.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const start = await source.boundingBox(),
    end = await target.boundingBox();
  if (!start || !end) throw new Error("Missing drag target");
  await page.mouse.move(start.x + 6, start.y + 6);
  await page.mouse.down();
  await page.mouse.move(end.x + 24, end.y + 15, { steps: 25 });
  await page.mouse.up();
  await button("Agenda").click();
  await expect(button("Schedule Pack lunch")).toContainText("07:00");
  await button("Review day").click();
  await page.getByLabel("Private reflection").fill("Good start");
  await button("Save review").click();
  await expect(page.getByLabel("Private reflection")).toHaveCount(0);
  await expect(page.getByText("Good start")).toBeVisible();
  await button("Work").click();
  await expect(page.getByText("Good start")).toHaveCount(0);
  await expect(button("Complete Swimming")).toHaveCount(0);
  await expect(page.getByText(/min focused/)).toHaveCount(0);
  await button("All").click();
  await page
    .getByRole("heading", { name: /Daily rituals/ })
    .scrollIntoViewIfNeeded();
  await page.locator("main > div").evaluate((e) => (e.scrollTop = 0));
  await page.screenshot({ path: info.outputPath("day.png") });
  await page.setViewportSize({ width: 375, height: 815 });
  await page.screenshot({ path: info.outputPath("mobile.png") });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await button("Focus on Pack lunch").click();
  await expect(button("Pause")).toBeVisible();
  await expect(page.getByText("Saving…")).toHaveCount(0);
  await page.reload();
  await expect(button("Pause")).toBeVisible();
  await button("Pause").click();
  await button("Resume").click();
  // Only elapsed whole seconds count toward a session.
  await expect(page.getByText(/^24:[0-5][0-9]$/)).toBeVisible();
  await button("Finish early").click();
  await expect(page.getByText(/Focus · Personal/)).toBeVisible();
  await page
    .getByRole("link", { name: /My Day/ })
    .last()
    .click();
  await expect(page.getByText("Good start")).toBeVisible();
});
