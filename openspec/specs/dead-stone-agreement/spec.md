# dead-stone-agreement Specification

## Purpose

Records the Moves of the AGA dead-stone agreement, so that the Players can agree which White Stones are dead before scoring.

## Requirements

### Requirement: Record a Dead Stone Proposal

A Dead Stone Proposal SHALL be recorded when Black sends it after both Players have passed, with the next move number and candidates the engine accepts.

#### Scenario: Proposal

- **WHEN** Black proposes a White Stone after Black and then White have passed
- **THEN** the response has status 201 and the recorded Dead Stone Proposal

#### Scenario: Not due

- **WHEN** Black proposes before both Players have passed
- **THEN** it is rejected with status 422 as `no-dead-stone-proposal-due`

#### Scenario: Bad candidate

- **WHEN** a candidate holds no Stone, holds a Black Stone or is off the Board
- **THEN** it is rejected with status 422 as `point-empty`, `own-stone` or `point-off-board`

#### Scenario: Malformed request

- **WHEN** the body lacks candidates, or names the same Point twice
- **THEN** it is rejected as `malformed-request`

#### Scenario: Black passes instead

- **WHEN** Black passes while a proposal is due
- **THEN** it is rejected with status 422 as `dead-stone-proposal-due`

### Requirement: Record an Acceptance or a Dispute

An Acceptance or a Dispute SHALL be recorded when White sends it while a Dead Stone Proposal awaits an answer.

#### Scenario: Acceptance

- **WHEN** White accepts
- **THEN** the response has status 201, and the Game has ended

#### Scenario: Dispute

- **WHEN** White disputes
- **THEN** the response has status 201, and it is Black's turn

#### Scenario: Nothing to answer

- **WHEN** White accepts with no proposal awaiting an answer
- **THEN** it is rejected with status 422 as `no-dead-stone-proposal`

#### Scenario: White places instead

- **WHEN** White places a Stone while a proposal awaits an answer
- **THEN** it is rejected with status 422 as `answer-due`
