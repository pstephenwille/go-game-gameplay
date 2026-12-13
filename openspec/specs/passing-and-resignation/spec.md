# passing-and-resignation Specification

## Purpose

Decides whether a Pass or a Resignation is accepted, and records it, so that a Game can end.

## Requirements

### Requirement: Record a Pass

A Pass SHALL be recorded when it comes from the Player whose turn it is and names the next move number.

#### Scenario: Pass

- **WHEN** a Player passes on their turn
- **THEN** the response has status 201 and the recorded Pass, and it is the other Player's turn

### Requirement: Record a Resignation

A Resignation SHALL be recorded when it comes from the Player whose turn it is and names the next move number.

#### Scenario: Resignation

- **WHEN** a Player resigns on their turn
- **THEN** the response has status 201 and the recorded Resignation

### Requirement: Reject a Pass or Resignation like a Placement

A Pass or a Resignation SHALL be rejected with the same codes as a Placement when the request or the sender is at fault.

#### Scenario: Opponent's turn

- **WHEN** a Player passes or resigns on the opponent's turn
- **THEN** it is rejected as `not-your-turn`

#### Scenario: Repeated request

- **WHEN** the same Pass or Resignation is sent again after it was recorded
- **THEN** it is rejected as `stale-move-number`

#### Scenario: Malformed request

- **WHEN** the body lacks a move number
- **THEN** it is rejected as `malformed-request`

#### Scenario: Someone else's Game

- **WHEN** any other Player passes or resigns
- **THEN** it is rejected as `not-your-game`

### Requirement: Accept no Move after Game End

Once the rules engine reports that the Game has ended, a Pass or a Resignation SHALL be rejected as `game-ended`, and not recorded.

#### Scenario: After a Resignation

- **WHEN** a Player resigns and the opponent then passes or resigns
- **THEN** it is rejected with status 409 and the code `game-ended`

#### Scenario: After the final Pass

- **WHEN** after a Dispute, Black passes, White passes and Black then passes again
- **THEN** it is rejected as `game-ended`

#### Scenario: Black passes last

- **WHEN** White passes, Black passes and White then passes
- **THEN** that Pass is recorded
