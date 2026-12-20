import { test as base, createBdd } from "playwright-bdd";
import { IncidentPage } from "../pages/IncidentPage";
import {
  expect,
  type APIRequestContext,
  type BrowserContext,
} from "@playwright/test";
import { z } from "zod";

const actor = z.enum(["Mira", "Dev"]);
const snapshot = z.strictObject({
  state: z.enum(["Open", "Claimed", "Resolved"]),
  version: z.number().int().nonnegative(),
  owner: actor.nullable(),
  log: z.array(z.strictObject({ actor, action: z.enum(["claim", "resolve"]) })),
});

export class Drill {
  constructor(
    readonly api: APIRequestContext,
    readonly id: string,
  ) {}
  get path() {
    return "/rooms/" + this.id;
  }
  async read() {
    const response = await this.api.get(this.path);
    expect(response.status()).toBe(200);
    return snapshot.parse(await response.json());
  }
  send(user: string, action: string, version: number) {
    return this.api.post(this.path, {
      headers: { "x-actor": user },
      data: { action, version },
    });
  }
}
type Scenario = {
  before?: Awaited<ReturnType<Drill["read"]>>;
  status?: number;
  results?: number[];
  calls: unknown[];
  other?: IncidentPage;
};
export const test = base.extend<{
  drill: Drill;
  desk: IncidentPage;
  diagnostics: void;
  scenario: Scenario;
  extra: (restore?: boolean) => Promise<IncidentPage>;
}>({
  scenario: async ({}, use) => {
    await use({ calls: [] });
  },
  extra: async ({ browser, baseURL, context }, use) => {
    const contexts: BrowserContext[] = [];
    try {
      await use(async (restore = false) => {
        const c = await browser.newContext({
          baseURL,
          storageState: restore ? await context.storageState() : undefined,
        });
        contexts.push(c);
        return new IncidentPage(await c.newPage());
      });
    } finally {
      await Promise.all(contexts.map((c) => c.close()));
    }
  },
  drill: async ({ request }, use, info) => {
    const seed = await request.post("/rooms");
    expect(seed.status()).toBe(201);
    const drill = new Drill(
      request,
      z
        .string()
        .uuid()
        .parse((await seed.json()).id),
    );
    try {
      await use(drill);
    } finally {
      try {
        if (info.status !== info.expectedStatus)
          await info.attach("incident.json", {
            body: await (await request.get(drill.path)).body(),
            contentType: "application/json",
          });
      } finally {
        expect((await request.delete(drill.path)).status()).toBe(200);
      }
    }
  },
  desk: async ({ page, diagnostics }, use) => {
    await use(new IncidentPage(page));
  },
  diagnostics: async ({ context }, use, info) => {
    const events: object[] = [];
    const record = (kind: string, detail: string) => {
      events.push({ at: Date.now(), kind, detail: detail.slice(0, 500) });
      if (events.length > 100) events.shift();
    };
    context.on("console", (msg) => {
      if (["warning", "error"].includes(msg.type()))
        record(msg.type(), msg.text());
    });
    context.on("weberror", (event) =>
      record("exception", event.error().message),
    );
    context.on("requestfailed", (req) =>
      record(
        "failed",
        req.method() +
          " " +
          new URL(req.url()).pathname +
          " " +
          req.failure()?.errorText,
      ),
    );
    context.on("response", (res) => {
      const path = new URL(res.url()).pathname;
      if (path.startsWith("/rooms/"))
        record(
          "response",
          res.request().method() + " " + path + " " + res.status(),
        );
    });
    try {
      await use();
    } finally {
      if (info.status !== info.expectedStatus)
        await info.attach("diagnostics.json", {
          contentType: "application/json",
          body: JSON.stringify(
            {
              project: info.project.name,
              retry: info.retry,
              worker: info.workerIndex,
              events,
            },
            null,
            2,
          ),
        });
    }
  },
});
export const { Given, When, Then } = createBdd(test);
export { expect };
