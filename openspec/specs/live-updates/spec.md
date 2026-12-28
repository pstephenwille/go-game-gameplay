# live-updates Specification

## Purpose

Shows each Player the other's Stones without asking for them. A client that may have missed some reads the Game Record.

## Requirements

### Requirement: Connect to a Game

A Player SHALL be able to connect to a Game they play in, by giving its id and their identity token.

#### Scenario: Player connects

- **WHEN** either Player of a Game connects to it
- **THEN** the connection opens

#### Scenario: Not a Player of this Game

- **WHEN** any other Player connects, or the Game does not exist
- **THEN** the connection is refused

#### Scenario: Not signed in

- **WHEN** a connection is attempted with no token, or one the Players user pool did not issue
- **THEN** it is refused

### Requirement: Keep identity tokens out of the access log

The access log of connections SHALL NOT record the identity token, or the address and query string that hold it.

#### Scenario: Player connects with a token

- **WHEN** a Player connects to a Game with their identity token
- **THEN** the access log says when they connected and whether it worked, without the token

### Requirement: Announce each Stone

Each recorded Placement SHALL be sent as a `StonePlaced` event to every connection to that Game.

#### Scenario: Opponent sees the Stone

- **WHEN** Black places a Stone while both Players are connected
- **THEN** both receive a `StonePlaced` event with that Placement

#### Scenario: Two tabs open

- **WHEN** White is connected twice
- **THEN** both connections receive the event

#### Scenario: Another Game

- **WHEN** a Stone is placed in a different Game
- **THEN** connections to this Game receive nothing

#### Scenario: Rejected Placement

- **WHEN** a Placement is rejected
- **THEN** no event is sent

### Requirement: Tolerate closed connections

A connection that has closed SHALL NOT stop a Placement from being recorded or reaching the other connections.

#### Scenario: Opponent has left

- **WHEN** Black places a Stone after White's connection has closed
- **THEN** the Placement is recorded, and Black still receives the event

### Requirement: Announce each Pass and Resignation

Each recorded Pass SHALL be sent as a `PlayerPassed` event, and each Resignation as a `PlayerResigned` event, to every connection to that Game.

#### Scenario: Opponent passes

- **WHEN** Black passes while both Players are connected
- **THEN** both receive a `PlayerPassed` event with that Pass

#### Scenario: Opponent resigns

- **WHEN** Black resigns while both Players are connected
- **THEN** both receive a `PlayerResigned` event with that Resignation

### Requirement: Announce each Dead Stone Proposal, Acceptance and Dispute

Gameplay SHALL send each recorded Dead Stone Proposal, Acceptance and Dispute to every connection to its Game, as the contract's `DeadStonesProposed`, `CandidatesAccepted` and `CandidatesDisputed` events.

#### Scenario: White sees the proposal

- **WHEN** Black makes a Dead Stone Proposal
- **THEN** both Players' connections receive `DeadStonesProposed` with its candidates

#### Scenario: Black sees the answer

- **WHEN** White accepts or disputes
- **THEN** both Players' connections receive `CandidatesAccepted` or `CandidatesDisputed`

#### Scenario: White sees Black's answer

- **WHEN** Black accepts or disputes White's candidates
- **THEN** both Players' connections receive `CandidatesAccepted` or `CandidatesDisputed`
