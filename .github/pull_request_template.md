## Summary

<!-- What changed, and what user or contributor problem does it solve? -->

## Approach

<!-- Explain important design choices, tradeoffs, and alternatives considered. -->

## Change type

- [ ] Bug fix
- [ ] Handcrafted loader
- [ ] Structural catalog change
- [ ] Core/API change
- [ ] Gallery or documentation change
- [ ] Tooling, test, or distribution change
- [ ] Breaking change

## Verification

<!-- List exact commands and manual scenarios you ran. Do not check a command you did not run. -->

- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] `pnpm test:browser` against a running `pnpm dev` or preview server

Manual coverage:

<!-- Browsers, viewports, themes, states, progress values, pause/reconnect, and reduced motion. -->

## Loader contract

<!-- Complete this section for loader or core behavior changes; otherwise mark it not applicable. -->

- [ ] All eight agent states have intentional visuals
- [ ] Reduced motion remains useful and static
- [ ] Size, speed, pause, reconnect, and theme refresh work
- [ ] Progress is visible and accessible, or `supportsProgress` is false
- [ ] Metadata, registration, package export, and source filenames agree
- [ ] No per-frame layout reads, style reads, canvas allocation, or unbounded resources
- [ ] Visuals and assets are original or include compatible license and attribution

## Visual evidence

<!-- Add before/after images or a short recording for visual changes. Avoid committing captures. -->

## Generated files and dependencies

<!-- List regenerated files and explain any dependency. Write "None" when not applicable. -->

## Accessibility and compatibility

<!-- Describe accessibility impact, browser impact, migrations, or breaking behavior. -->

## Checklist

- [ ] The pull request is focused and linked to an issue or proposal when one exists or is required
- [ ] Documentation and changelog entries are updated when user-facing behavior changed
- [ ] Generated adapters were changed through their canonical source
- [ ] No credentials, personal data, build output, or unrelated changes are included
- [ ] I have the right to submit this work under the MIT License
