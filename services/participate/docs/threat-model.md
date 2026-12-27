# Threat Model

## In scope for the current system

- protect the selected option from the public board
- protect the selected option from the normal admin interface
- prevent duplicate valid votes from the same ticket
- require one-block confirmation before final receipt delivery
- ensure invite-based access is scoped to the intended poll flow

## Out of scope for the current system

- anonymous membership proofs
- trustless public tally verification
- full resistance against a privileged operator with combined app, DB, and collector access

## Main operational risks

### Collector trust concentration
The collector wallet is a sensitive component. Whoever operates it has stronger visibility than a public observer.

### Identity correlation in the backend
Eligibility is still represented as invite-based voter access rows, so the app layer remains identity-aware.

### Infrastructure security
Compromise of app secrets, database credentials, or collector RPC credentials can undermine privacy and integrity.

## Mitigations in the current system

- public board uses reconciled results only
- duplicate protection is applied before public display
- temporary voter invites use one-time links that create the poll session without sending a password; loading the link only shows a confirmation page, and the invite is spent by the same-origin POST its button sends, so a link preview, mail scanner or prefetch does not use it up
- an organizer can replace a delivered invite link from the poll's Delivery tab; the earlier link and the session it opened stop working, while the voter's ticket and any answer already locked stay the same
- browser write routes require a trusted same-origin request
- deploy no longer seeds predictable credentials automatically
