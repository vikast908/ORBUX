# Changelog

Notable user-facing changes to OrbUX are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-07-19

Align monorepo package names with npm (`@vikast908/*`) and fix the published loaders dependency.

### Fixed

- Restored package names to `@vikast908/core` and `@vikast908/loaders` to match the live npm packages
  (Plan A — permanent public scope; product tags remain `orbux-*`).
- Documented install paths and gallery HTML downloads for the `@vikast908` scope; pin installs to
  `0.1.1+` and warn that `0.1.0` loaders is broken.
- Gallery docs and detail pages show npm install + `@vikast908/loaders/<id>` import snippets.
- `pnpm publish` rewrites `workspace:*` so consumers no longer see a broken monorepo protocol.
- Loaders package dependency is `@vikast908/core` (not `@orbux/core`).

## [0.1.0] - 2026-07-17

First npm release of `@vikast908/core` and `@vikast908/loaders`.

### Known issues

- **Do not use `@vikast908/loaders@0.1.0`.** It was published with
  `dependencies["@orbux/core"] = "workspace:*"`, which is not installable outside this monorepo.
  Upgrade to `0.1.1+` (or use standalone HTML demos / a monorepo checkout).

### Added

- 236 state-aware loaders across CSS/SVG, Canvas 2D, and WebGL tiers.
- 200 generated structural recipes composed from 20 forms and 10 motion topologies.
- Eleven handcrafted signature loaders covering elemental, energy, cosmic, magic, and cyber visual
  systems.
- Registry-driven Astro gallery, loader detail pages, interactive controls, and motion lab.
- Per-loader ESM browser bundles and package subpath exports.
- Standalone HTML demos for every loader (`/orbux/<id>.html`) with inlined browser bundles, plus
  Download HTML / Copy HTML actions on detail pages and cards.
- Shared preflight styles for stable custom-element layout before upgrade.
- Core accessibility behavior for status, progress, live regions, terminal events, and consumer-owned
  ARIA overrides.
- Reduced-motion, offscreen pause, tab visibility, resize, reconnect, theme refresh, and terminal
  settle lifecycle behavior.
- Node contract and catalog tests plus Chromium browser verification.
- Contribution, conduct, security, support, governance, changelog, pull-request, and issue guidance.
- A JSON Schema for the generated loader registry.

### Changed

- Redesigned the gallery with adaptive light and dark appearance, stronger typography, and restrained
  interface motion.
- Unified speed semantics and state behavior across CSS, Canvas, and WebGL loaders.
- Made the structural catalog generator authoritative for generated adapters, package exports,
  registration, preflight selectors, and catalog metadata.
- Cached theme color sampling in core rendering tiers and made theme refresh explicit.
- Measured and exposed browser bundle sizes through the generated registry.
- Replaced internal planning notes with a public roadmap and tightened repository, package, loader,
  and site descriptions.
- Redesigned signature loaders (crimson-sigil, ember-flame, spectral-smoke) for cleaner visuals.

### Fixed

- Preserved Orbux-owned `role` / `aria-live` across disconnect/reconnect so progress still switches to
  `progressbar`.
- Set `data-paused` on tab visibility and offscreen pause so CSS loaders stop with Canvas/WebGL.
- Kept Canvas/WebGL gentle motion alive in `idle` and `waiting` via `keepAnimating`.
- Stopped empty WebGL rAF loops after context loss; dispose GL buffers/programs on disconnect.
- Avoided clearing Canvas bitmaps on no-op ResizeObserver callbacks.
- Fixed flow-field trail fade when `dt === 0` and kept done-state particles on-canvas.
- Split weak CSS idle/waiting twins and strengthened stream/tool cues on several handcrafted loaders.
- Softened awkward recipe motion×layout pairs (orbit/spiral on bars, fold on rings, scan on orbit).
- Kept WebGL terminal colors dual-tone (theme success/error on primary, designed secondary retained).
- Avoided forcing determinate progress on loader detail pages until the slider is moved.
- Made `pnpm test:browser` self-host `apps/site/dist` when no gallery server is running.
- Ran unit tests in CI; publish via pnpm so `workspace:*` is rewritten.
- Removed paint containment that clipped circular glows into square plates.
- Restored visible typing-caret dots and determinate WebGL progress rings.
- Prevented reduced-motion WebGL colors from becoming stale and gave static loaders meaningful paused
  compositions.
- Reconnected Canvas and WebGL resize observers and preserved elapsed animation time across pauses.
- Corrected particle-swarm error decay, neural-node pulse accumulation, flow-field frame-rate
  dependence, and CSS stagger speed scaling.
- Corrected package exports and browser copy snippets so documented installation paths resolve.
- Hardened metadata validation, generated path handling, atomic registry writes, and site tag output.

### Removed

- Removed the `shadow-rise` signature loader from the catalog and packages.

[0.1.1]: https://github.com/vikast908/ORBUX/releases/tag/v0.1.1
[0.1.0]: https://github.com/vikast908/ORBUX/releases/tag/v0.1.0
