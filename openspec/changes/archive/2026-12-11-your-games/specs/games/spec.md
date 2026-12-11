# Spec Delta

## ADDED Requirements

### Requirement: Read all of a Player's Games

Gameplay SHALL give a signed-in Player the Game Record of every Game they play, with when it was last played, and of no other.

#### Scenario: Player of both Colors

- **WHEN** a Player who plays Black in one Game and White in another reads their Games
- **THEN** the reply holds both

#### Scenario: Finished Game

- **WHEN** one of a Player's Games has ended
- **THEN** the reply holds it too

#### Scenario: Others' Games

- **WHEN** other Players have Games that the caller does not play in
- **THEN** the reply holds none of them

#### Scenario: Game with Moves

- **WHEN** a Game has Moves
- **THEN** it was last played when its latest Move was recorded

#### Scenario: Game without Moves

- **WHEN** a Game has no Moves
- **THEN** it was last played when it started

#### Scenario: No Games

- **WHEN** a Player without Games reads them
- **THEN** the reply is an empty list

#### Scenario: Many Games

- **WHEN** a Player has more Games than DynamoDB returns at once
- **THEN** the reply holds all of them

#### Scenario: Not signed in

- **WHEN** the request carries no valid identity token
- **THEN** it is rejected with status 401
