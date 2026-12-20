# A three-minute technical demo

**Opening** — “My Selenium project covers ecommerce. With SignalDesk I wanted to test what happens when two users act on the same changing data. The main invariant is that one incident can have only one owner.”

### 1 · Prove the business rule

Run `npm test -- --project=api --grep race`. Follow the @race scenario in features/ownership.api.feature into steps/api.ts. Both requests carry version zero. Either responder can win. Check both status codes, identify the winner dynamically and match the persisted event. Concurrent requests alone cannot guarantee a particular server scheduling order.

### 2 · Show the user experience

Run `npm run demo -- --debug`. Step through both browser contexts. After Mira claims the alert, Dev sees the update and loses the action. Show that the API independently rejects a non-owner trying to resolve. Point to the timeline after closure.

### 3 · Explain a defect and its regression test

The original UI disabled the command during periodic reads and ignored commands while busy. An intermittent Firefox run showed no claim in the other session. That symptom suggested overlapping reads and clicks. The regression test holds a real read response, submits a claim and only then releases the old response. The UI now gives writes priority and ignores outdated responses using a request generation counter.

Run `npm test -- --project=chrome --grep "delayed poll"`. Explain why adding a sleep could hide the problem. The test coordinates requests explicitly so it can create the risky ordering on demand.

### Questions to prepare

**How is the stale claim deterministic?** The route handler posts Dev's claim via the API before forwarding Mira's original request. The server itself returns 409. A separate test exercises genuinely concurrent submissions.

**Why two layers?** UI controls communicate permissions. The server enforces the transition rules. A hidden button alone provides no evidence that an API write would be rejected.

**What would change in production?** The simulator uses a role selector and trusted actor header for drills. Production would derive identity from authenticated sessions. Its event log lives in one process and resets on restart. Multiple replicas would need transactional version checks and durable audit storage. A lost response after a successful write also merits an idempotency key and reconciliation test.

**Where does coverage end?** The graph is illustrative. Updates use polling. Mobile WebKit uses emulation. Automated axe checks cover the initial view and need complementary keyboard and screen reader review. No production infrastructure or load capacity is measured.

### Portfolio bullet

Built a TypeScript and Playwright framework for incident response, covering concurrent claims, stale updates, role-based transitions and network recovery with isolated fixtures, Zod contracts, generated inputs and GitHub Actions.
