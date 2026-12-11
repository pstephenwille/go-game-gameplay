# Design

## Context

`placeStone` checks the move number, the turn and the rules, then records the Move only if it is still the next one. A stream announces each new Move. The API's routes are already open to any path.

## Goals / Non-Goals

**Goals:** one set of checks for every kind of Move.

**Non-Goals:** storing that a Game has ended. The engine works it out from the Moves (ADR 0003).

## Decisions

**Add `POST /games/{gameId}/passes` and `/resignations`.** Each takes only a move number, as Placements do, so a repeated request records nothing twice.

**Check the move number, then Game End, then the turn.** A repeated final Move is reported as stale, as any repeated Move is today.

**Add an event per kind of Move.** `StonePlaced` keeps its shape, so the deployed site keeps working until it upgrades.

## Risks / Trade-offs

- [Until the site upgrades, it cannot read a Pass] → it has no Pass button, so deploy it right after.
