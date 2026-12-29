# games Specification

## Purpose

Creates each Game when Players announces it, and lets its two Players read its Game Record. Requests, responses and problem codes are those of the Gameplay contract in `@pstephenwille/go-game-domain` 0.4.

## Requirements

### Requirement: Create a Game when it starts

Each `GameStarted` event SHALL create one Game with the event's Players, Colors and Board Size, and no Moves.

#### Scenario: Game started

- **WHEN** a `GameStarted` event arrives
- **THEN** both Players can read a Game Record that has no Moves and gives each of them the event's Color

#### Scenario: Player Names in the event

- **WHEN** a `GameStarted` event carries Player Names
- **THEN** they are saved with the Game for its Notifications, and its Game Record leaves them out

#### Scenario: Event delivered twice

- **WHEN** the same event arrives again after a Stone has been placed
- **THEN** the Game Record still contains that Stone

#### Scenario: Game that can't be created yet

- **WHEN** creating the Game fails
- **THEN** it is tried again about every 5 minutes, without holding up other Games, and the owner is told once Games have been waiting for 15 minutes

#### Scenario: Game that can't be created within 20 hours

- **WHEN** 20 hours have passed since the Challenge was accepted, and the Game doesn't exist
- **THEN** it is never created, the owner is told, and its event is kept for up to 14 days so that the cause can be found

### Requirement: Read a Game Record

Only a Game's two Players SHALL be able to read its Game Record.

#### Scenario: Player reads their Game

- **WHEN** either Player reads the Game
- **THEN** the response is its Game Record

#### Scenario: Someone else's Game

- **WHEN** any other Player reads the Game
- **THEN** it is rejected as `not-your-game`

#### Scenario: Unknown Game

- **WHEN** a Player reads a Game that does not exist, or uses an id that is not a UUID
- **THEN** it is rejected as `game-not-found`

### Requirement: Require a valid identity token

Every request SHALL be rejected as unauthenticated unless it carries a current identity token from the Players user pool.

#### Scenario: No token

- **WHEN** a request carries no token
- **THEN** it is rejected with status 401

#### Scenario: Token without a Player id

- **WHEN** a request carries an access token, which has no Player id
- **THEN** it is rejected with status 401 and the code `unauthenticated`

### Requirement: Conform to the Gameplay contract

Every response and event this service sends SHALL match the Gameplay contract in the installed domain package.

#### Scenario: Each response

- **WHEN** any scenario in this service's specs produces a response or an event
- **THEN** its status, media type and body match the contract

### Requirement: Publish where to connect

The service SHALL publish the addresses of its API and WebSocket where other deployments can read them.

#### Scenario: The frontend deploys

- **WHEN** another deployment looks up the addresses
- **THEN** it finds them without this repo's code being consulted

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
