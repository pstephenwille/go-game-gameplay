# Spec Delta

## ADDED Requirements

### Requirement: Reject a Placement after Game End

Once the rules engine reports that the Game has ended, a Placement SHALL be rejected as `game-ended`, and not recorded.

#### Scenario: Placement after Game End

- **WHEN** the Game has ended and a Player places a Stone
- **THEN** it is rejected with status 409 and the code `game-ended`
