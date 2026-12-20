import { Given, When, Then, expect } from "../framework/drill";
import fc from "fast-check";
Given("an open incident with no events", async ({ drill }) => {
  expect(await drill.read()).toEqual({
    state: "Open",
    owner: null,
    version: 0,
    log: [],
  });
});
When(
  "Mira and Dev claim the same revision concurrently",
  async ({ drill, scenario }) => {
    scenario.results = await Promise.all(
      ["Mira", "Dev"].map(async (name) =>
        (await drill.send(name, "claim", 0)).status(),
      ),
    );
  },
);
Then(
  "exactly one responder wins and the other receives a conflict",
  async ({ drill, scenario }) => {
    const results = scenario.results!;
    expect([...results].sort()).toEqual([200, 409]);
    const owner = ["Mira", "Dev"][results.indexOf(200)];
    expect(await drill.read()).toEqual({
      state: "Claimed",
      version: 1,
      owner,
      log: [{ actor: owner, action: "claim" }],
    });
  },
);
When(
  "{string} requests {string} at revision {int}",
  async (
    { drill, scenario },
    user: string,
    action: string,
    version: number,
  ) => {
    scenario.before = await drill.read();
    scenario.status = (await drill.send(user, action, version)).status();
  },
);
Then(
  "the response is {int} and the incident remains unchanged",
  async ({ drill, scenario }, status: number) => {
    expect(scenario.status).toBe(status);
    expect(await drill.read()).toEqual(scenario.before);
  },
);
Given("{string} owns the incident", async ({ drill }, user: string) => {
  expect((await drill.send(user, "claim", 0)).status()).toBe(200);
});
When("{string} closes the incident", async ({ drill }, user: string) => {
  expect((await drill.send(user, "resolve", 1)).status()).toBe(200);
});
Then(
  "the audit trail records only Mira's claim and resolution",
  async ({ drill }) => {
    expect((await drill.read()).log).toEqual([
      { actor: "Mira", action: "claim" },
      { actor: "Mira", action: "resolve" },
    ]);
  },
);
Then(
  "40 generated commands leave the closed incident unchanged",
  async ({ drill }) => {
    const closed = await drill.read();
    expect(closed.state).toBe("Resolved");
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("Mira", "Dev", "Observer"),
        fc.oneof(fc.constantFrom("claim", "resolve"), fc.string()),
        fc.oneof(fc.constant(2), fc.integer()),
        async (user, action, v) => {
          const response = await drill.send(user, action, v);
          expect([400, 403, 409, 422]).toContain(response.status());
          expect(await drill.read()).toEqual(closed);
        },
      ),
      { numRuns: 40, seed: 4201 },
    );
  },
);
