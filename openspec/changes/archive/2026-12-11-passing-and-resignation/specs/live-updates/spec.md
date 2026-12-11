# Spec Delta

## ADDED Requirements

### Requirement: Announce each Pass and Resignation

Each recorded Pass SHALL be sent as a `PlayerPassed` event, and each Resignation as a `PlayerResigned` event, to every connection to that Game.

#### Scenario: Opponent passes

- **WHEN** Black passes while both Players are connected
- **THEN** both receive a `PlayerPassed` event with that Pass

#### Scenario: Opponent resigns

- **WHEN** Black resigns while both Players are connected
- **THEN** both receive a `PlayerResigned` event with that Resignation
