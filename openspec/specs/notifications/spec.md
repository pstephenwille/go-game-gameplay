# notifications Specification

## Purpose

Tells Players about their Games when the site is closed.

## Requirements

### Requirement: Turn Notifications on and off

A signed-in Player SHALL be able to turn Notifications on and off for each of their browsers.

#### Scenario: Turned on

- **WHEN** a Player turns Notifications on in a browser
- **THEN** that browser receives their Notifications

#### Scenario: Turned off

- **WHEN** a Player turns Notifications off in a browser
- **THEN** that browser receives none, and their other browsers still do

#### Scenario: Shared browser

- **WHEN** a second Player turns Notifications on in the same browser
- **THEN** it receives only the second Player's Notifications

#### Scenario: Another Player's browser

- **WHEN** a Player tries to turn Notifications off for a browser that belongs to another Player
- **THEN** it keeps receiving Notifications

#### Scenario: Unknown push service

- **WHEN** the address is not at a known browser's push service
- **THEN** the request is rejected with status 400

#### Scenario: Not signed in

- **WHEN** the request carries no valid identity token
- **THEN** it is rejected with status 401

### Requirement: Notify a Player that it is their turn

Gameplay SHALL send a Notification to all of a Player's browsers when it becomes their turn.

#### Scenario: Opponent places a Stone or passes

- **WHEN** Black places a Stone or passes without ending the Game
- **THEN** White gets a Notification that it is their turn, and Black gets none

#### Scenario: Black disputes White's candidates

- **WHEN** Black disputes White's candidates, so it is Black's Turn again
- **THEN** Black gets a Notification that it is their turn, and White gets none

#### Scenario: New Game

- **WHEN** a Game starts
- **THEN** Black gets a Notification that it is their turn, and White gets none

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

### Requirement: Send Notifications promptly

Gameplay SHALL send every Notification at high priority, because a Player is waiting.

#### Scenario: Phone saving its battery

- **WHEN** a Notification is sent to a phone that is saving its battery
- **THEN** its push service is asked to deliver it at once

### Requirement: Tolerate browsers that cannot be reached

A browser that cannot be reached SHALL NOT keep others from getting the Notification.

#### Scenario: Address no longer works

- **WHEN** a push service says that an address no longer exists
- **THEN** Gameplay forgets it, and the Player's other browsers get the Notification

### Requirement: Notify a Player that a Dead Stone Proposal or its answer is due

Gameplay SHALL send a your-turn Notification when a Dead Stone Proposal or its answer becomes due.

#### Scenario: Both Players have passed

- **WHEN** White passes after Black's Pass
- **THEN** Black gets a Notification that it is their turn

#### Scenario: Proposal made

- **WHEN** Black makes a Dead Stone Proposal
- **THEN** White gets a Notification that it is their turn

### Requirement: Name the Opponent

A Notification that it is a Player's turn, or that the Game has ended, SHALL name the Opponent as they were named when the Game started.

#### Scenario: Name saved

- **WHEN** the Opponent had a Player Name when the Game started
- **THEN** the Notification carries it

#### Scenario: No name saved

- **WHEN** the Opponent had no Player Name then, or the Game started before names were saved
- **THEN** the Notification carries none

### Requirement: Notify a Player about a Rematch

Gameplay SHALL send a Notification about the ended Game when Players announces that a Rematch from it was offered, accepted or declined, with the Player Name the announcement carries.

#### Scenario: Offered

- **WHEN** a Player offers a Rematch
- **THEN** their Opponent gets a Notification, and the Player gets none

#### Scenario: Accepted

- **WHEN** the Opponent accepts a Rematch
- **THEN** the Player who offered it gets a Notification that carries the new Game's id, and the Opponent gets none

#### Scenario: Declined

- **WHEN** the Opponent declines a Rematch
- **THEN** the Player who offered it gets a Notification, and the Opponent gets none

#### Scenario: Notification from the new Game also waiting

- **WHEN** a Notification that a Rematch was accepted and one from the new Game are both waiting at the push service
- **THEN** the Player gets both
