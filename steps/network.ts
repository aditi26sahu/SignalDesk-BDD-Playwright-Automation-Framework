import { Given, When, Then, expect } from "../framework/drill";
When("polling disconnects", async ({ page, drill }) => {
  const pattern = "**" + drill.path;
  await page.route(pattern, (r) => r.abort());
});
Then("claims are disabled while offline", async ({ desk }) => {
  await expect(desk.status).toContainText("Disconnected");
  await expect(desk.command).toBeDisabled();
});
When("Dev claims the incident and polling resumes", async ({ page, drill }) => {
  expect((await drill.send("Dev", "claim", 0)).status()).toBe(200);
  await page.unroute("**" + drill.path);
});
Then("the dashboard reconnects and shows Dev as owner", async ({ desk }) => {
  await expect(desk.status).toHaveText("Live");
  await desk.timeline.verify("Dev · claim");
  await expect(desk.command).toBeHidden();
});
When(
  "Dev claims just before Mira's submission reaches the server",
  async ({ page, drill, desk }) => {
    await page.route("**" + drill.path, async (route) => {
      if (route.request().method() === "POST")
        await drill.send("Dev", "claim", 0);
      await route.continue();
    });
    const conflict = page.waitForResponse(
      (r) => r.url().endsWith(drill.path) && r.status() === 409,
    );
    await desk.command.click();
    await conflict;
  },
);
Then(
  "Mira sees a conflict and only Dev's claim is recorded",
  async ({ desk, drill }) => {
    await expect(desk.alert).toHaveText("Refresh required");
    await desk.timeline.verify("Dev · claim");
    expect((await drill.read()).version).toBe(1);
  },
);
When("Mira claims while a poll is in flight", async ({ page, drill, desk }) => {
  const held = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const done = Promise.withResolvers<void>();
  await page.route(
    "**" + drill.path,
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      held.resolve();
      await release.promise;
      await route.fulfill({ response });
      done.resolve();
    },
    { times: 1 },
  );
  await held.promise;
  try {
    await desk.command.click({ timeout: 3000 });
    await expect(desk.command).toHaveText("Resolve");
  } finally {
    release.resolve();
  }
  await done.promise;
});
Then("the late response leaves Mira in control", async ({ desk, drill }) => {
  await desk.timeline.verify("Mira · claim");
  expect((await drill.read()).version).toBe(1);
});
Given(
  "the network returns a simulated resolution by Dev",
  async ({ page, drill }) => {
    await page.route("**" + drill.path, (route) =>
      route.fulfill({
        status: 200,
        json: {
          state: "Resolved",
          version: 2,
          owner: "Dev",
          log: [
            { actor: "Dev", action: "claim" },
            { actor: "Dev", action: "resolve" },
          ],
        },
      }),
    );
  },
);
Then(
  "the dashboard shows closure while the server remains open",
  async ({ desk, drill }) => {
    await desk.timeline.verify("Dev · claim", "Dev · resolve");
    await expect(desk.command).toBeHidden();
    expect((await drill.read()).state).toBe("Open");
  },
);
Given("the first claim will return 503", async ({ page, drill, scenario }) => {
  const calls = scenario.calls;
  await page.route("**" + drill.path, async (route) => {
    const req = route.request();
    if (req.method() !== "POST") return route.continue();
    calls.push({ user: req.headers()["x-actor"], body: req.postDataJSON() });
    if (calls.length === 1)
      return route.fulfill({ status: 503, json: "Maintenance in progress" });
    return route.continue();
  });
});
Then(
  "the submitted claim is correct and maintenance prevented the write",
  async ({ desk, scenario, drill }) => {
    const calls = scenario.calls;
    await expect(desk.alert).toHaveText("Maintenance in progress");
    expect(calls).toEqual([
      { user: "Dev", body: { action: "claim", version: 0 } },
    ]);
    expect((await drill.read()).version).toBe(0);
    await expect(desk.command).toBeEnabled();
  },
);
Then(
  "the retry creates exactly one claim",
  async ({ desk, scenario, drill }) => {
    const calls = scenario.calls;
    await desk.timeline.verify("Dev · claim");
    await expect(desk.alert).toBeEmpty();
    expect(calls).toHaveLength(2);
    expect((await drill.read()).version).toBe(1);
  },
);
