# Design

## Context

Gameplay already asks the engine about each Placement and passes on its code.

## Goals / Non-Goals

**Goals:** no rules of Go in this service.

**Non-Goals:** announcing Captures. Clients work them out from the Placement (ADR 0003).

## Decisions

**Add only the problem's title and status.** The engine decides everything else.

## Risks / Trade-offs

- [Until the site upgrades, it won't show Captures or explain Self-Capture] → deploy the site right after.
