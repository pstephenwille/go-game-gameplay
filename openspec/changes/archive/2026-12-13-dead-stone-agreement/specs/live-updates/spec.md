## ADDED Requirements

### Requirement: Announce each Dead Stone Proposal, Acceptance and Dispute

Gameplay SHALL send each recorded Dead Stone Proposal, Acceptance and Dispute to every connection to its Game, as the contract's `DeadStonesProposed`, `ProposalAccepted` and `ProposalDisputed` events.

#### Scenario: White sees the proposal

- **WHEN** Black makes a Dead Stone Proposal
- **THEN** both Players' connections receive `DeadStonesProposed` with its candidates

#### Scenario: Black sees the answer

- **WHEN** White accepts or disputes
- **THEN** both Players' connections receive `ProposalAccepted` or `ProposalDisputed`
