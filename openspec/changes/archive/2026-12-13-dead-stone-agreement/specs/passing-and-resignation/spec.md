## MODIFIED Requirements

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
