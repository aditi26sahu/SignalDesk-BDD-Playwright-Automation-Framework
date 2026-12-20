import { Given, When, Then, expect, test } from "../framework/drill";
import AxeBuilder from "@axe-core/playwright";
Given("{string} opens the dashboard", async ({ desk, drill }, user: string) =>
  desk.open(drill.id, user),
);
When("the responder clicks {string}", async ({ desk }, name: string) =>
  desk.click(name),
);
Given(
  "Dev joins from a separate session",
  async ({ scenario, extra, drill }) => {
    const peer = (scenario.other = await extra());
    await peer.open(drill.id, "Dev");
    await expect(peer.command).toHaveText("Claim");
  },
);
Then(
  "Dev sees Mira take ownership and loses the action",
  async ({ scenario }) => {
    await scenario.other!.timeline.verify("Mira · claim");
    await expect(scenario.other!.command).toBeHidden();
  },
);
Then(
  "both dashboards and the API agree on the resolution",
  async ({ desk, scenario, drill }) => {
    for (const view of [desk, scenario.other!]) {
      await view.timeline.verify("Mira · claim", "Mira · resolve");
      await view.resolved();
    }
    expect(await drill.read()).toEqual({
      owner: "Mira",
      state: "Resolved",
      version: 2,
      log: [
        { actor: "Mira", action: "claim" },
        { actor: "Mira", action: "resolve" },
      ],
    });
  },
);
Then(
  "all content fits the viewport with no write controls",
  async ({ desk }) => {
    await expect(desk.command).toBeHidden();
    expect(await desk.fits()).toBe(true);
  },
);
When(
  "a fresh context restores the saved browser state",
  async ({ extra, scenario, drill }) => {
    scenario.other = await extra(true);
    await scenario.other.open(drill.id);
  },
);
Then(
  "the restored dashboard is read only for the observer",
  async ({ scenario }) => {
    await expect(scenario.other!.actor).toHaveValue("Observer");
    await expect(scenario.other!.command).toBeHidden();
  },
);
Then("axe reports no violations", async ({ page }) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  await test
    .info()
    .attach("axe.json", {
      body: JSON.stringify(violations),
      contentType: "application/json",
    });
  expect(violations).toEqual([]);
});
