@ui
Feature: Shared incident dashboard
  @ClaimAndResolveIncident @smoke
  Scenario: Two sessions see the same resolution
    Given "Mira" opens the dashboard
    And Dev joins from a separate session
    When the responder clicks "Claim"
    Then Dev sees Mira take ownership and loses the action
    When the responder clicks "Resolve"
    Then both dashboards and the API agree on the resolution
  
  @ObserverReadOnlyAccess
  Scenario: Observers can review the incident on a narrow screen
    Given "Observer" opens the dashboard
    Then all content fits the viewport with no write controls

  @RememberObserverRole @state
  Scenario: Restore the observer preference
    Given "Observer" opens the dashboard
    When a fresh context restores the saved browser state
    Then the restored dashboard is read only for the observer

  @AccessibleIncidentDashboard @a11y
  Scenario: Check the open dashboard for accessibility violations
    Given "Mira" opens the dashboard
    Then axe reports no violations
