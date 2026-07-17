# Support

OrbUX is an MIT-licensed, community-maintained project preparing for public open-source launch. The
project can help with reproducible OrbUX problems, but it cannot provide guaranteed response times or
application-specific consulting.

## Choose the right channel

| Need | Channel |
| --- | --- |
| Reproducible defect in OrbUX | [Bug report](https://github.com/vikast908/ORBUX/issues/new?template=bug_report.md) |
| New capability or API change | [Feature request](https://github.com/vikast908/ORBUX/issues/new?template=feature_request.md) |
| New loader concept | [Loader proposal](https://github.com/vikast908/ORBUX/issues/new?template=loader_proposal.md) |
| Vulnerability or exposed secret | Follow [SECURITY.md](./SECURITY.md); never report it publicly |
| Contribution workflow question | [Open a documentation issue](https://github.com/vikast908/ORBUX/issues/new?template=documentation.md) |

If GitHub Discussions is enabled later, usage questions and show-and-tell posts should move there.
Until then, a narrowly scoped issue is acceptable when the documentation does not answer a question.

## Before asking for help

1. Read the root README and the README beside the loader you are using.
2. Search open and closed issues.
3. Reproduce with the latest `main` or latest published package version.
4. Reduce the problem to the smallest loader and integration example possible.
5. Check the browser console and include relevant errors without credentials or private data.

## What to include

A useful support request contains:

- OrbUX package version or commit SHA
- loader ID and rendering tier
- framework and version, or a plain HTML reproduction
- browser, browser version, and operating system
- observed and expected behavior
- the relevant markup, import, state changes, and theme tokens
- whether reduced motion, pausing, progress, or server rendering is involved
- a minimal repository, StackBlitz, CodePen, or equivalent reproduction when possible

Screenshots help explain appearance, but source and reproduction steps are needed to diagnose most
loader problems.

## Supported questions

The project can usually help with:

- package imports and custom-element registration
- the shared state, progress, size, speed, label, paused, and theme contracts
- loader behavior in supported modern browsers
- reduced-motion and accessibility behavior owned by OrbUX
- registry metadata, scaffolding, and contribution workflows

The project generally cannot provide:

- private application debugging without a minimal public reproduction
- custom loader commissions or product design work
- support for modified forks whose behavior differs from OrbUX
- guarantees for obsolete browsers or unsupported package versions
- emergency response or uptime commitments
- legal advice about third-party artwork, trademarks, or licensing

## Response expectations

Maintainers triage as availability permits. Clear reproductions, respectful follow-ups, and focused
issues are easier to answer. Duplicate, unactionable, or out-of-scope requests may be redirected or
closed with an explanation.

Please do not repeatedly mention maintainers, contact personal accounts, or disclose security details
to accelerate a response.
