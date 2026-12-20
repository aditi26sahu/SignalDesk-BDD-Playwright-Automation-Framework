import { expect, type Page } from "@playwright/test";
import { Timeline } from "./Timeline";
export class IncidentPage {
  readonly timeline: Timeline;
  constructor(readonly page: Page) {
    this.timeline = new Timeline(page);
  }
  get command() {
    return this.page.getByRole("button");
  }
  get status() {
    return this.page.getByRole("status");
  }
  get alert() {
    return this.page.getByRole("alert");
  }
  get actor() {
    return this.page.getByLabel("On call");
  }
  async open(id: string, user?: string) {
    await this.page.goto("/?room=" + id);
    await expect(this.status).toHaveText("Live");
    if (user) await this.actor.selectOption(user);
  }
  async click(name: string) {
    await this.page.getByRole("button", { name, exact: true }).click();
  }
  async fits() {
    return this.page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
  }
  async resolved() {
    await expect(
      this.page.getByText("Resolved", { exact: true }),
    ).toBeVisible();
  }
}
