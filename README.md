# SignalDesk  /  Incident response QA · Playwright BDD and Page Object Model

**Can two on-call engineers accidentally take ownership of one critical alert?**

SignalDesk is a local satellite operations simulator and a Playwright + TypeScript quality suite. A delayed telemetry stream triggers INC-042. Two responders share one timeline. An observer can monitor progress. Only the responder who claimed the incident can close it.

## Run from the extracted project root

Use Node.js 24 and npm. First installation needs internet access.

```sh
npm ci
npx playwright install --with-deps
npm run check
npm test
npm run report
```

On Windows or macOS use `npx playwright install` for the browsers. The suite starts and stops the app on port 4173. For a manual tour run `npm start`, open http://127.0.0.1:4173 in two windows and select Dev in one. Start a new drill and share its full URL to reset both views. Stop the manual server before automated tests.

| Task | Command |
| --- | --- |
| Watch the two sessions | `npm run demo` |
| Step through the demo | `npm run demo -- --debug` |
| Run without browsers | `npm test -- --project=api` |
| Check critical flows | `npm test -- --grep @smoke` |
| Repeat the ownership race | `npm test -- --project=api --grep @PreventDoubleAssignment --repeat-each=20` |
| Explore tests interactively | `npm test -- --ui` |

## Run by business flow

Use a feature tag to run the whole workflow or a scenario tag to isolate one behavior. The original technical tags remain available for smoke tests, demos and stability checks.

| Workflow | Command | Test runs |
|---|---|---:|
| Ownership and permissions | `npm test -- --grep @api` | 8 |
| All UI scenarios, including recovery | `npm test -- --grep @ui` | 27 |
| Dashboard and observer access only | `npm test -- --grep @ui --grep-invert @network` | 12 |
| Recovery and conflicting claims | `npm test -- --grep @network` | 15 |

The 15 network runs are part of the 27 UI runs. The API suite runs once, including five examples of invalid updates. Each dashboard and recovery scenario runs in Chromium, Firefox and mobile WebKit emulation. Together they produce **35 test runs**.

### Try a specific scenario

Watch two responders share an incident in Chromium.

```bash
npm test -- --project=chrome --grep @ClaimAndResolveIncident --headed
```

Run both ownership conflict checks, then list the maintenance retry tests without executing them.

```bash
npm test -- --grep "@PreventDoubleAssignment|@PreventOwnershipOverwrite"
npm test -- --grep @RetryClaimAfterMaintenance --list
```

### [Incident ownership API](features/ownership.api.feature)

All scenarios inherit `@api`.

| Scenario | Business tag | Additional tags |
|---|---|---|
| `Two responders race for ownership` | `@PreventDoubleAssignment` | `@smoke` `@race` |
| `Reject <user> attempting <action> at revision <revision>` | `@RejectInvalidIncidentUpdates` | — |
| `Only the owner may close an incident once` | `@OnlyOwnerCanResolve` | — |
| `A resolved incident is immutable` | `@KeepResolvedIncidentsClosed` | `@property` |

### [Shared incident dashboard](features/incident.ui.feature)

All scenarios inherit `@ui`.

| Scenario | Business tag | Additional tags |
|---|---|---|
| `Two sessions see the same resolution` | `@ClaimAndResolveIncident` | `@demo` `@smoke` |
| `Observers can review the incident on a narrow screen` | `@ObserverReadOnlyAccess` | — |
| `Restore the observer preference` | `@RememberObserverRole` | `@state` |
| `Check the open dashboard for accessibility violations` | `@AccessibleIncidentDashboard` | `@a11y` |

### [Recovery from network failures and outdated data](features/resilience.ui.feature)

All scenarios inherit `@ui` `@network`.

| Scenario | Business tag | Additional tags |
|---|---|---|
| `Recover after missing a remote claim` | `@SyncOwnerAfterReconnect` | — |
| `A stale claim cannot overwrite another responder` | `@PreventOwnershipOverwrite` | — |
| `A delayed poll cannot block a claim` | `@ClaimDuringSlowRefresh` | `@delay` |
| `Preview a resolved incident without changing the API` | `@PreviewResolvedIncident` | `@mock` |
| `Retry after temporary maintenance` | `@RetryClaimAfterMaintenance` | `@mock` |

## Architecture

- **app/** holds the simulator. Each drill has a unique URL and an append-only event list until teardown. The event count is the version.
- **framework/drill.ts** provides typed fixtures, API commands, a strict Zod read contract and scenario-scoped data. Each test seeds a fresh drill and deletes it in teardown. Failure attachments capture the server record before deletion.
- **features/** separates API invariants from user-visible journeys. Eight API checks run once. Nine browser scenarios run in Chromium, Firefox and WebKit with iPhone 13 emulation.
- **playwright.config.ts** sets three workers, HTML and JUnit reports, screenshots and failure traces. CI permits one diagnostic retry and fails flaky results.
- **.github/workflows/quality.yml** runs four independent jobs and retains evidence for seven days. Push the extracted contents including .github at repository root.

## Risk coverage

| Failure | How to expose it | Evidence |
| --- | --- | --- |
| Double assignment | Submit two claims at version zero concurrently | One 200, one 409 and one matching event |
| Stale UI | Submit a competing claim immediately before forwarding the browser request | Real 409, visible feedback and eventual agreement |
| Lost connectivity | Abort polling while another responder claims | Disabled control, recovery and updated timeline |
| Incorrect permissions | Try observer writes and non-owner resolution | 403 and preserved ownership |
| Reopening closed incidents | Generate 40 action, actor and revision combinations with fast-check | Rejected commands and identical snapshots |
| Inaccessible controls | Run axe on the initial view and check mobile overflow separately | Attached violations and layout assertion |

## Investigation

Open the HTML report, select the failing step, then compare the network response and DOM snapshot with incident.json. For generated cases use the seed and shrink path printed by fast-check to replay the input. JUnit is written to reports/results.xml. See INTERVIEW.md for the demo and tradeoffs.

## Network, state and stability lab

| Run | What to observe |
| --- | --- |
| `npm test -- --grep "@PreviewResolvedIncident|@RetryClaimAfterMaintenance"` | Intercept the exact room endpoint. A synthetic resolved timeline leaves the API open. A separate test inspects the actor and JSON command, returns 503 once and forwards the retry to the real server. |
| `npm test -- --grep @RememberObserverRole` | Capture localStorage with context.storageState() and restore the observer selection in a fresh browser context. The state stays in memory. This simulator uses a role preference, not a login token. |
| `npm run parallel` | Run 35 checks with four workers. Each test owns a disposable server room. The standard command uses three workers. |
| `npm run stability` | Repeat three timing-sensitive Chromium tests five times each with retries disabled. |
| `npm run rerun` | Rerun failures from the last execution before starting another suite. |

### Failure triage

1. Open the HTML report with `npm run report`. Look at the first failed attempt before the retry. In CI a retry pass is classified as flaky and still fails the job.
2. Check the screenshot and video for the visible state. Open the trace to inspect the action sequence, network timing and DOM. For a downloaded trace use `npx playwright show-trace path/to/trace.zip`.
3. Compare incident.json from the server with diagnostics.json from the default UI context. The latter contains worker, retry, browser errors, console warnings, failed requests and room response statuses for the last 100 recorded events. Additional manually created contexts have separate event streams.
4. Reproduce with one worker and no retries, then use four workers to check for shared state. Keep failure artifacts private because traces and videos can contain application data.

## From Gherkin to Playwright

Start in features/incident.ui.feature. Follow the `@ClaimAndResolveIncident` scenario through steps/ui.ts into pages/IncidentPage.ts and pages/Timeline.ts. Locators live in page objects. The feature describes what responders see. Step definitions coordinate the actors and check outcomes. API-only steps use the Drill client without opening a browser.

The Scenario Outline in features/ownership.api.feature turns five Examples rows into five independent cases. Add a row to cover another rejected transition. Use steps/network.ts for fault injection. Each scenario gets its own fixture state, including captured requests and optional second sessions.

Run `npm run smoke` for a short tour or `npm test -- --grep @network` for recovery cases. Every test script runs bddgen first. Run `npm run generate` before discovering tests directly in the VS Code Playwright extension. Edit the feature files and TypeScript sources only. Generated specs in .features-gen are disposable.

The included .env sets three workers, headless mode and a 30-second timeout. Node 24 loads it directly. Copy .env.example to .env after a Git clone. Keep private values out of version control.
