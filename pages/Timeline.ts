import { expect, type Page } from "@playwright/test";
export class Timeline {
  constructor(private page: Page) {}
  async verify(...events: string[]) {
    await expect(this.page.getByRole("listitem")).toHaveText(events);
  }
}
