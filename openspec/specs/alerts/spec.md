# alerts Specification

## Purpose

Tells Players about their Games when the site is closed.

## Requirements

### Requirement: Turn Alerts on and off

A signed-in Player SHALL be able to turn Alerts on and off for each of their browsers.

#### Scenario: Turned on

- **WHEN** a Player turns Alerts on in a browser
- **THEN** that browser receives their Alerts

#### Scenario: Turned off

- **WHEN** a Player turns Alerts off in a browser
- **THEN** that browser receives none, and their other browsers still do

#### Scenario: Shared browser

- **WHEN** a second Player turns Alerts on in the same browser
- **THEN** it receives only the second Player's Alerts

#### Scenario: Another Player's browser

- **WHEN** a Player tries to turn Alerts off for a browser that belongs to another Player
- **THEN** it keeps receiving Alerts

#### Scenario: Unknown push service

- **WHEN** the address is not at a known browser's push service
- **THEN** the request is rejected with status 400

#### Scenario: Not signed in

- **WHEN** the request carries no valid identity token
- **THEN** it is rejected with status 401

### Requirement: Alert a Player that it is their turn

Gameplay SHALL send an Alert to all of a Player's browsers when it becomes their turn.

#### Scenario: Opponent places a Stone or passes

- **WHEN** Black makes a Move that doesn't end the Game
- **THEN** White gets an Alert that it is their turn, and Black gets none

#### Scenario: New Game

- **WHEN** a Game starts
- **THEN** Black gets an Alert that it is their turn, and White gets none

### Requirement: Alert a Player that the Game has ended

Gameplay SHALL send an Alert when a Move ends the Game, to the Player who did not make it.

#### Scenario: Opponent resigns

- **WHEN** Black resigns
- **THEN** White gets an Alert that the Game has ended

#### Scenario: Last Pass

- **WHEN** White's Pass ends the Game
- **THEN** Black gets an Alert that the Game has ended

### Requirement: Tolerate browsers that cannot be reached

A browser that cannot be reached SHALL NOT keep others from getting the Alert.

#### Scenario: Address no longer works

- **WHEN** a push service says that an address no longer exists
- **THEN** Gameplay forgets it, and the Player's other browsers get the Alert
