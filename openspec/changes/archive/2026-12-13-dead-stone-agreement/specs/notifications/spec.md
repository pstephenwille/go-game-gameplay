## MODIFIED Requirements

### Requirement: Notify a Player that the Game has ended

Gameplay SHALL send a Notification when a Move ends the Game, to the Player who did not make it.

#### Scenario: Opponent resigns

- **WHEN** Black resigns
- **THEN** White gets a Notification that the Game has ended

#### Scenario: Last Pass

- **WHEN** White's Pass ends the Game
- **THEN** Black gets a Notification that the Game has ended

#### Scenario: Acceptance

- **WHEN** White accepts the Dead Stone Proposal
- **THEN** Black gets a Notification that the Game has ended

## ADDED Requirements

### Requirement: Notify a Player that a Dead Stone Proposal or its answer is due

Gameplay SHALL send a your-turn Notification when a Dead Stone Proposal or its answer becomes due.

#### Scenario: Both Players have passed

- **WHEN** White passes after Black's Pass
- **THEN** Black gets a Notification that it is their turn

#### Scenario: Proposal made

- **WHEN** Black makes a Dead Stone Proposal
- **THEN** White gets a Notification that it is their turn
