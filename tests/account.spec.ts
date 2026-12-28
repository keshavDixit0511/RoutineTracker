import { test, expect } from "@playwright/test";

test("protected board, registration, private save, sign out and sign in", async ({
  page,
}) => {
  const email = "rt-" + crypto.randomUUID() + "@example.com";
  const password = crypto.randomUUID();
  await page.goto("/daily");
  await expect(page).toHaveURL(/account\/login/);
  await page.evaluate(() =>
    localStorage.setItem("routineTrackBoard", "legacy"),
  );
  await page.getByText("Create an account").click();
  await expect(page).toHaveURL(/account\/register/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Display name").fill("Sam");
  await page.getByRole("button", { name: "Open my board" }).click();
  await expect(page.getByRole("link", { name: "Your profile" })).toBeVisible();
  await page.goto("/daily");
  const other = await page.context().newPage();
  await other.goto("/daily");
  await expect(other.getByPlaceholder("Add a precision task...")).toBeVisible();
  const task = page.getByPlaceholder("Add a precision task...");
  await task.fill("Buy oranges");
  const save = page.waitForResponse((r) => r.url().endsWith("/api/board"));
  await task.press("Enter");
  expect((await save).status()).toBe(200);
  const stale = other.getByPlaceholder("Add a precision task...");
  await stale.fill("Other edit");
  await stale.press("Enter");
  await expect(other.getByText(/Another tab changed/)).toBeVisible();
  await other.close();
  await page.getByRole("link", { name: "Your profile" }).click();
  await expect(page.getByLabel("Display name")).toHaveValue("Sam");
  await page.getByText("Sign out").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Your profile" })).toBeVisible();
  await page.goto("/daily");
  await expect(page.getByText("Buy oranges")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("routineTrackBoard")),
  ).toBe("legacy");
});

test("recover the account through the local test mailbox", async ({
  page,
  request,
}) => {
  const email = "recover-" + crypto.randomUUID() + "@example.com";
  const password = crypto.randomUUID();
  await page.goto("/account/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Display name")).toBeVisible();
  await page.getByText("Sign out").click();
  await page.getByText("Forgot password?").click();
  await expect(page).toHaveURL(/account\/forgot/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/If an account exists/)).toBeVisible();
  const mailbox = "http://127.0.0.1:54324/api/v1/";
  let id: string | undefined;
  await expect
    .poll(async () => {
      const response = await request.get(mailbox + "messages");
      const { messages } = await response.json();
      id = messages.find(
        (m: { To: { Address: string }[] }) => m.To[0].Address === email,
      )?.ID;
      return Boolean(id);
    })
    .toBe(true);
  const mail = await (await request.get(mailbox + "message/" + id)).json();
  const url = new URL(
    mail.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&"),
  );
  expect(url.hostname).toBe("127.0.0.1");
  await page.goto(url.href);
  await expect(page).toHaveURL(/account\/password/);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Display name")).toBeVisible();
});
