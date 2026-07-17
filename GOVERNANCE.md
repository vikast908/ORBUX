# Governance

OrbUX uses a maintainer-led governance model. The goal is to make decisions in the open, keep the
component contract coherent, and allow responsibility to grow with sustained contribution.

## Project ownership

The project owner and current lead maintainer is [@vikast908](https://github.com/vikast908). Until
additional maintainers are appointed, the lead maintainer has final responsibility for repository
access, releases, security response, project scope, and disputed technical decisions.

The project is MIT-licensed. Governance determines how the official OrbUX repository and packages
are maintained; it does not restrict rights granted by the license.

## Roles

### Contributors

Anyone who reports issues, improves documentation, reviews work, proposes designs, or submits code is
a contributor. Contributors are expected to follow the Code of Conduct and contribution process.

### Reviewers

Reviewers are trusted contributors who regularly provide accurate review in one or more areas, such
as accessibility, motion, WebGL, Canvas, package distribution, or site design. Reviewers may triage
issues and approve changes but do not receive repository write access automatically.

### Maintainers

Maintainers can merge pull requests, manage issues and releases, and represent the project in their
assigned areas. They are responsible for:

- protecting the public component and metadata contracts
- reviewing for accessibility, performance, originality, and licensing
- keeping automation and generated artifacts reproducible
- explaining significant decisions and conflicts of interest
- responding to conduct and security reports confidentially

### Lead maintainer

The lead maintainer sets project direction, appoints and removes maintainers, administers package and
repository access, and resolves decisions that do not reach consensus.

## Becoming a reviewer or maintainer

Roles are earned through sustained, constructive work rather than a fixed contribution count.
Relevant signals include:

- repeated high-quality contributions or reviews
- sound judgment about the shared loader contract
- dependable follow-through and respectful communication
- care for accessibility, security, performance, and licensing
- willingness to maintain work after it merges

An existing maintainer may nominate a contributor. The lead maintainer confirms appointments and
records them in this document. Access should use individual accounts, least privilege, and two-factor
authentication.

## Decision process

Routine changes use lazy consensus through issues and pull requests:

1. State the problem and constraints.
2. Invite review from the affected area.
3. Address material objections or document the tradeoff.
4. Merge when the responsible maintainer judges the change ready.

The following changes require an issue or design proposal before implementation:

- adding, removing, or redefining a public agent state
- changing public attributes, events, CSS tokens, package exports, or metadata schema
- adding a runtime dependency or rendering tier
- changing generated catalog dimensions or source-of-truth rules
- making a breaking packaging, browser-support, licensing, or governance change

Proposals should include motivation, alternatives, compatibility impact, accessibility impact,
performance impact, migration, and a testing plan. Decisions should be summarized in the issue so a
future contributor can understand why the project chose that direction.

Consensus is preferred but not unanimity. If material disagreement remains, the lead maintainer
decides based on project principles and documents the rationale. Security and Code of Conduct matters
may be handled privately.

## Merge and release authority

- Authors should not be the only reviewer of substantive changes when another maintainer is
  available.
- Required automated checks must pass unless an emergency security fix documents why a check is
  temporarily bypassed.
- Breaking changes require explicit release notes and an appropriate version change.
- Releases are created from reviewed commits on `main` and should correspond to signed or annotated
  Git tags when release automation is established.
- Package publishing credentials and provenance configuration are restricted to release maintainers.

## Conflicts of interest

Contributors and maintainers should disclose financial, employment, or personal interests that could
reasonably affect a project decision. A conflicted maintainer should recuse themselves when another
maintainer can decide. The lead maintainer records the resolution when the conflict affects a major
project decision.

## Inactivity and removal

A maintainer may step down at any time. Access may be reduced after six months of unexplained
inactivity, immediately after an account compromise, or following a serious policy violation. Role
changes should be communicated privately first when practical and recorded publicly after access is
updated.

Removal for conduct reasons follows the enforcement process in [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## Amendments

Governance changes are proposed through a pull request with a linked public issue. The lead
maintainer approves amendments after allowing reasonable time for community feedback. The changelog
should call out material governance changes.
