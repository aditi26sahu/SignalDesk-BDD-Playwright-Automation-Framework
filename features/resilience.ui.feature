@ui @network
Feature: Recovery from network failures and outdated data
  @SyncOwnerAfterReconnect
  Scenario: Recover after missing a remote claim
    Given "Mira" opens the dashboard
    When polling disconnects
    Then claims are disabled while offline
    When Dev claims the incident and polling resumes
    Then the dashboard reconnects and shows Dev as owner
  
  @PreventOwnershipOverwrite
  Scenario: A stale claim cannot overwrite another responder
    Given "Mira" opens the dashboard
    When Dev claims just before Mira's submission reaches the server
    Then Mira sees a conflict and only Dev's claim is recorded

  @ClaimDuringSlowRefresh @delay
  Scenario: A delayed poll cannot block a claim
    Given "Mira" opens the dashboard
    When Mira claims while a poll is in flight
    Then the late response leaves Mira in control

  @PreviewResolvedIncident @mock
  Scenario: Preview a resolved incident without changing the API
    Given the network returns a simulated resolution by Dev
    When "Mira" opens the dashboard
    Then the dashboard shows closure while the server remains open

  @RetryClaimAfterMaintenance @mock
  Scenario: Retry after temporary maintenance
    Given "Dev" opens the dashboard
    And the first claim will return 503
    When the responder clicks "Claim"
    Then the submitted claim is correct and maintenance prevented the write
    When the responder clicks "Claim"
    Then the retry creates exactly one claim
