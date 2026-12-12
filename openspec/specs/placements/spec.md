# placements Specification

## Purpose

Decides whether a Placement is accepted, and records it. The service's decision is final, whatever the browser concluded.

## Requirements

### Requirement: Record a legal Placement

A Placement SHALL be recorded when it comes from the Player whose turn it is, names the next move number, and is legal according to the rules engine.

#### Scenario: Black's first Stone

- **WHEN** Black places a Stone on an empty Point as move 1
- **THEN** the response has status 201 and the recorded Placement, and the Game Record contains it

#### Scenario: White answers

- **WHEN** White then places a Stone on another empty Point as move 2
- **THEN** the Game Record contains both Placements, in order

### Requirement: Alternate turns

Black SHALL move first, and the Players SHALL alternate after that.

#### Scenario: White tries to go first

- **WHEN** White submits move 1
- **THEN** it is rejected as `not-your-turn`

#### Scenario: Black moves twice

- **WHEN** Black submits move 2
- **THEN** it is rejected as `not-your-turn`

### Requirement: Record each Move once

A Placement whose move number is not the next one SHALL be rejected as `stale-move-number`, whoever sent it.

#### Scenario: Repeated request

- **WHEN** Black sends the same move 1 again after it was recorded
- **THEN** it is rejected as `stale-move-number`, and the Game Record still contains one Placement

#### Scenario: Move number ahead

- **WHEN** Black submits move 3 as the first Move
- **THEN** it is rejected as `stale-move-number`

#### Scenario: Sent many times at once

- **WHEN** Black sends several requests for move 1 at the same moment
- **THEN** one is recorded and the rest are rejected as `stale-move-number`

### Requirement: Reject an illegal Placement

A Placement the rules engine finds illegal SHALL be rejected with the engine's code, and not recorded.

#### Scenario: Occupied Point

- **WHEN** White places a Stone on the Point Black just took
- **THEN** it is rejected as `point-occupied`

#### Scenario: Off the Board

- **WHEN** Black places a Stone at column 10 of a 9×9 Board
- **THEN** it is rejected as `point-off-board`

#### Scenario: Larger Board

- **WHEN** Black places a Stone at column 19, row 19 of a 19×19 Board
- **THEN** it is recorded

### Requirement: Reject a malformed request

A request that does not match the contract SHALL be rejected as `malformed-request`.

#### Scenario: Not a Placement

- **WHEN** the body is not JSON, lacks a Point or move number, or has a column that is not a whole number of at least 1
- **THEN** it is rejected as `malformed-request`

### Requirement: Accept only the Game's Players

Only the Game's two Players SHALL be able to place Stones in it.

#### Scenario: Someone else's Game

- **WHEN** any other Player submits a Placement
- **THEN** it is rejected as `not-your-game`

#### Scenario: Unknown Game

- **WHEN** the Game does not exist, or the id is not a UUID
- **THEN** it is rejected as `game-not-found`

### Requirement: Reject Self-Capture

A Placement the rules engine reports as Self-Capture SHALL be rejected as `self-capture`, and not recorded.

#### Scenario: Surrounded Point

- **WHEN** a Player places a Stone on a Point surrounded by the other Player's Stones, capturing nothing
- **THEN** it is rejected with status 422 and the code `self-capture`, and it is still their turn

### Requirement: Accept a Placement where a Stone was captured

A Placement on a Point whose Stone has been captured SHALL be recorded when it is otherwise legal.

#### Scenario: Emptied Point

- **WHEN** a Stone has been captured and a Player places one on its Point, with a Liberty
- **THEN** it is recorded

### Requirement: Reject a Placement that breaks Situational Superko

A Placement the rules engine reports as breaking Situational Superko SHALL be rejected as `situational-superko`, and not recorded.

#### Scenario: Retaking at once

- **WHEN** a Player's Placement would undo the capture of one Stone and restore the Board
- **THEN** it is rejected with status 422 and the code `situational-superko`, and it is still their turn

### Requirement: Reject a Placement after Game End

Once the rules engine reports that the Game has ended, a Placement SHALL be rejected as `game-ended`, and not recorded.

#### Scenario: Placement after Game End

- **WHEN** the Game has ended and a Player places a Stone
- **THEN** it is rejected with status 409 and the code `game-ended`
