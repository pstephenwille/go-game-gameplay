# Design

## Context

Gameplay already asks the engine about each Placement and passes on its code.

## Goals / Non-Goals

**Goals:** no rules of Go in this service.

**Non-Goals:** storing earlier Boards. The engine works them out from the Moves (ADR 0003).

## Decisions

**Add only the problem's title and status.** The engine decides everything else.

## Risks / Trade-offs

- [Until the site upgrades, it won't explain the rejection] → deploy the site right after.
