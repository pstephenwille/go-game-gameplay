# Spec Delta

## ADDED Requirements

### Requirement: Reject a Placement that breaks Situational Superko

A Placement the rules engine reports as breaking Situational Superko SHALL be rejected as `situational-superko`, and not recorded.

#### Scenario: Retaking at once

- **WHEN** a Player's Placement would undo the capture of one Stone and restore the Board
- **THEN** it is rejected with status 422 and the code `situational-superko`, and it is still their turn
