@api
Feature: Incident ownership API
  Background:
    Given an open incident with no events

  @PreventDoubleAssignment @smoke @Race
  Scenario: Two responders race for ownership
    When Mira and Dev claim the same revision concurrently
    Then exactly one responder wins and the other receives a conflict
  
  @RejectInvalidIncidentUpdates
  Scenario Outline: Reject <user> attempting <action> at revision <revision>
    When "<user>" requests "<action>" at revision <revision>
    Then the response is <status> and the incident remains unchanged

    Examples:
      | user     | action  | revision | status |
      | Unknown  | claim   | 0        | 401    |
      | Observer | claim   | 0        | 403    |
      | Mira     | resolve | 0        | 422    |
      | Dev      | erase   | 0        | 400    |
      | Dev      | claim   | 5        | 409    |
  
  @OnlyOwnerCanResolve
  Scenario: Only the owner may close an incident once
    Given "Mira" owns the incident
    When "Dev" requests "resolve" at revision 1
    Then the response is 403 and the incident remains unchanged
    When "Mira" closes the incident
    And "Mira" requests "resolve" at revision 1
    Then the response is 409 and the incident remains unchanged
    When "Mira" requests "claim" at revision 2
    Then the response is 422 and the incident remains unchanged
    And the audit trail records only Mira's claim and resolution

  @KeepResolvedIncidentsClosed
  Scenario: A resolved incident is immutable
    Given "Dev" owns the incident
    When "Dev" closes the incident
    Then 40 generated commands leave the closed incident unchanged
