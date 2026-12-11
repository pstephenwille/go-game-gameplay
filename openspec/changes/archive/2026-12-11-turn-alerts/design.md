# Design

## Context

Browsers receive Alerts through their maker's push service (Web Push). Each browser that allows Alerts gets an address there. Whoever sends to it must sign with the key whose public half the browser was given.

## Decisions

**Add `PUT` and `DELETE /alert-subscription`.** `PUT` takes what the browser's push service gave the site. `DELETE` names the address in its query. Both are safe to repeat.

**Store one record for each address, with the Player it belongs to.** Saving an address again moves it to the latest Player, so a shared browser never alerts the previous one. An index finds a Player's addresses.

**Send from a new function on the `Games` table's stream.** A failure there cannot delay live updates or a Move. It starts with new changes only, so the release sends nothing about past Moves. It gives up on an Alert after two retries, so one bad address cannot hold up other Players for long.

**Use the engine to tell whether a Move ended the Game,** as recording a Move does.

**Put only the Game's id and the kind of Alert in the message.** Gameplay doesn't know Player Names and never asks Players (ADR 0005). The site words it.

**Accept only addresses at the push services of Chrome, Edge, Firefox and Safari.** Gameplay sends to whatever address it stores, so an open list would let a caller aim it anywhere.

**Keep the signing key in Parameter Store.** The private half is a `SecureString` that the function gets when deployed. The public half is published for the site.

## Risks / Trade-offs

- [A retry can send an Alert twice] → the site shows one Alert for each Game, so the second replaces the first.
- [Replacing the key silences every browser] → the script refuses to replace one that exists.
- [No automated test receives a real Alert, since push services do not serve test browsers reliably] → tests cover what is sent and shown, a deployed test has a real push service answer, and one real Alert is checked by hand.
