# Spec Delta

## ADDED Requirements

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
