# Changelog

Notable user-facing changes to OrbUX are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0] - 2026-12-25

A new collection of 92 orbs, a new site, and one shared WebGL context. It removes all 230 non-orb
loaders, so read **Removed** before upgrading.

### Fixed

- **WebGL loaders survive being moved.** Re-parenting a loader rebuilds its GL program instead of
  leaving it blank, and a settled loader repaints when it is resized.
- **WebGL loaders no longer freeze the page while they compile.** Shaders now compile in the background
  where the browser supports it, starting when a loader comes near the screen. In a custom `ShaderElement`,
  `program` is `null` and `setup()` has not run until then.
- **Any number of WebGL loaders can share a page.** Browsers allow about 16 WebGL contexts, and each
  loader used to take one, so a page with more, or one that kept mounting them, blanked some. All
  loaders now draw through one shared context, and loaders with the same shader share a program. A custom
  `ShaderElement` must set every uniform in `paint()`. One that overrides `setup()` still gets its own
  context, but `gl.canvas` is no longer the canvas in its shadow root.
- **`cancelled` stops.** Several loaders kept looping after a cancel.
- **Theme colors.** `parseColor` no longer mixes a translucent color with the previous one, and
  returns `null` for an invalid color so loaders use their fallback instead of black.
- **Element lifecycle.** Properties set before an element is defined take effect, detaching clears a
  pending `pulse()`, and re-assigning the same `paused` value no longer replays a settled state.
- **`preflight.css`** reserves the real 140px box for WebGL loaders.
- **Site.** The download label no longer sticks on `✓ Saved`, and the standalone demos keep their
  selection and offer `cancelled`.

### Added

- **86 orbs.** Neural Web, Event Horizon, Thought Knot, Ink Drop, Galaxy, Maze, Frost, Murmuration, Lava
  Lamp, Solar System, Kaleidoscope, Crystal Ball, Lightbulb, Tornado, Fractal Bloom, DNA Helix, Domino
  Spiral, Constellation, Gyroscope, Circuit, Prism Gem, Cube Shift, Radar, Origami, Clockwork, Compass,
  Safe Dial, Petri Dish, Satellite, Magnet, Puzzle Globe, 3D Printer, Fingerprint, Laser Cutter, Tiny
  City, Glyph Globe, Fiber Optic, Loom, Light Trail, Dot Globe, Hourglass, Rain Glass, Fountain Pen,
  Typewriter, Split Flap, Neon Sign, Zen Garden, Open Book, Skywriter, Waterfall, Pixel Canvas, Music
  Box, Iris, Voice Ribbon, Jellyfish, Vinyl, Cymatics, Sound Burst, Harp, Speaker Cone, Songbird, Blue
  Whale, Drum Skin, Piano Ring, Wind Chimes, Singing Bowl, Radio Dial, Tuning Fork, Bell, Moon Phase,
  Snow Globe, Terrarium, Candle, Soap Bubble, Storm Globe, Firefly Jar, Fish Bowl, Campfire, Sleeping
  Cat, Lighthouse, Coffee Cup, Sunset, Lotus Pond, Dandelion, Paper Lantern, and Wave in a Bottle. In
  Hourglass, Moon Phase, Terrarium, 3D Printer, Pixel Canvas, Coffee Cup, and Sunset, `progress` drives
  the picture instead of a ring.
- **`maxPixels()` on `ShaderElement`.** A shader can cap how many pixels it renders at large sizes.
  The default is no cap.

### Removed

- **Breaking: 230 older loaders.** The 200 structural recipes, 21 earlier handcrafted loaders such as
  Orbit Ring, Ember Flame, and Neural Nodes, and the nine small CSS and Canvas loaders (Arc Spinner, Button
  Spinner, Progress Bar, Pulse Dots, Shimmer Lines, Skeleton Stack, Typing Caret, Wave Bars, and Waveform
  Scope) are gone from the package, along with their subpath exports.
  To keep one, pin `@vikast908/loaders@0.2.2` or copy its source from that release.

### Changed

- **The six WebGL loaders look different.** Pulse Orb, Aurora Orb, Liquid Metal, Plasma Field,
  Gradient Blob, and Energy Core have new shaders, a palette for each state, and a distinct motion for
  each state. Tags, attributes, and CSS custom properties are unchanged. Set `--orbux-color` and
  `--orbux-color-2` to keep your own colors.
- **Progress ring color.** On those loaders the ring defaults to the state color instead of white, so it
  shows on light pages. `--orbux-color-progress` still overrides it.
- **Pulse Orb and Aurora Orb are see-through.** Both are now clear glass, so the page shows behind the
  light inside them.
- **New site.** The home page puts one orb in front of the current state, and one dock sets the state of
  every loader on the page. Loaders sit directly on the page, with no cards or panels. The site opens in
  dark appearance unless a visitor has chosen light.
- **A new collection.** The site shows the 92 orbs. `/collection` groups them by what the agent is doing,
  with links to jump to each group, and `/catalog/*` and `/matrix` redirect to it.
- The browser checks share `scripts/lib/chrome-harness.mjs`, which reports Chrome startup errors.

## [0.2.2] - 2026-07-27

Gallery UI fixes and headless interaction checks. Package APIs are unchanged.

### Fixed

- **Copy feedback on the gallery.** `data-copy-target` and `data-copy-html` both show green
  `✓ Copied` or red `Copy failed`. Docs code-block `.copy-btn` styles no longer hide the status
  (empty expanded pill).
- **Home tier filter.** Card filtering no longer uses View Transitions (many
  `view-transition-name` cards stalled the update callback). Home no longer binds catalog
  multi-facet bars (that path could leave cards at `display: none`).
- **Lab progress.** Dragging the range turns on determinate mode; previously the slider did nothing
  until **Determinate** was clicked. State buttons and the progress toggle use `is-active` and
  `aria-pressed`.
- **Detail inspector.** Double-click progress to clear it back to `off`. Color inputs handle
  `input` and `change`.
- **Download HTML.** Shows `✓ Saved` or `Open instead`. The meta-table download link uses the same
  handler as the primary actions.

### Changed

- Filter, state, lab, and matrix chips set `aria-pressed` and keep active styles on hover. Catalog
  search jumps on Enter and marks unknown names invalid.
- Gallery UI checks: `scripts/ui-click-verify.mjs`, `scripts/ui-ux-audit.mjs`, and `pnpm test:ui`.

## [0.2.1] - 2026-07-21

Documentation and packaging polish. No API or behavior changes.

### Changed

- Added gallery screenshots (recipe matrix, loader inspector, use-case gallery) to the README.
- Removed em-dashes across the documentation and shipped source comments. The recipe engine's CSS
  comments ship inside every recipe bundle, so generated recipes are marginally smaller.

## [0.2.0] - 2026-07-21

Agentic contract additions: a user-cancel state, a general state-change event, screen-reader
announcement debouncing, an optional data-activity signal, visible labels, and SDK adapters, plus a
recipe-catalog motion overhaul so every one of the 200 generated recipes animates distinctly and
stays inside its host box.

### Added

- **`cancelled` state.** An eighth agent state for a user-initiated stop (a Stop button, an aborted
  request), rendered as a neutral, quiet halt, not a success or failure cue. Themeable via
  `--orbux-color-cancelled`. Terminal states are now `done`, `error`, and `cancelled`.
- **`orbux:statechange` event.** Fires on every transition with `detail: { state, previous }`, so
  surrounding UI can follow the loader without duplicating state. Terminal states also emit
  `orbux:done` / `orbux:error` / `orbux:cancelled`.
- **Debounced announcements + `quiet`.** Rapid active-state churn is coalesced into a single
  screen-reader announcement; terminal states announce immediately. The new `quiet` attribute
  silences the live region when a nearby status message already narrates the agent.
- **`pulse()` activity signal.** Call `loader.pulse()` per streamed token to make data-driven loaders
  (Waveform Scope, Wave Bars) track real throughput. Exposes a decaying `--orbux-activity` (0–1) to
  CSS and `info.activity` to Canvas/WebGL loaders.
- **`show-label`.** Opt-in visible caption beneath any loader, styleable via `::part(label)` and
  `--orbux-label-*`. Canvas/WebGL loaders now measure their own canvas box so the caption never
  distorts them.
- **`@vikast908/core/adapters`.** A tree-shakeable entry point mapping the Vercel AI SDK, AG-UI, and
  OpenAI streaming onto the state model, plus `bindAbort` (abort → `cancelled`).
- **Use-case gallery facet + recipe matrix.** Loaders carry a `useCases` field (chat, inline, button,
  message, showcase, ambient, voice, progress) that drives the catalog's primary filter; the 200
  recipes get a dedicated form×motion matrix browser at `/matrix`, and handcrafted loaders sort first
  in the catalog.
- Framework (React/Vue/Svelte), SSR/upgrade-timing, and CDN usage examples in the docs.
- Browser verification now runs in CI and covers the `cancelled` terminal state and its event.

### Changed

- The empty Lottie tier is no longer advertised (filter chip and `new:loader` option removed) until a
  Lottie loader actually ships; it remains valid in the schema.

### Fixed

- **`flow-field` reading as a hard-edged square tile on light backgrounds.** Particle trails
  clipped at the canvas bounds; a per-frame radial `destination-in` mask now contains the field
  (and its persistent trail buffer) to a soft-edged inscribed circle.
- **WebGL loaders reading as squares on light backgrounds.** Every orb shader now forces alpha to 0
  by the inscribed circle (glows previously bled to the canvas edges), `liquid-metal` no longer bakes
  its body falloff into the color channel (the dark square-ish fringe), and `plasma-field` is now a
  circular plasma disc instead of a soft-cornered square.
- **`show-label` shrinking default-sized loaders.** The caption frame now mirrors each tier's and
  loader's own default size chain (canvas 96px, WebGL 140px, button-spinner 20px, progress-bar
  160×8, skeleton-stack 180×72) instead of collapsing everything to the 48px base fallback.
- **Recipes that never moved.** Layout fallbacks retargeted `animation-name` to keyframes that were
  only installed with the `pulse` motion, leaving 14 recipes completely static (`fold-halo/portal/
  ripple/sonar`, `scan-satellite/tracer/vortex`, `orbit-beacon/signal/waveform`,
  `spiral-beacon/columns/filament/signal`). All motion keyframes are now installed with every recipe.
- **Orbit-layout pieces stacked in a center blob.** `satellite`, `tracer`, and `vortex` pieces had no
  static placement, so every non-orbit motion wiggled a pile of dots at the center. Pieces now hold a
  ring position (`--_place`) that all motions compose with; `vortex` arranges its eight dots on a
  spiral of radii.
- **Pieces leaking far outside the loader.** `transform-origin: center 400%` swung orbit/tracer/
  switch pieces up to 400 px outside the host (over neighboring page content). Orbits now revolve
  about each piece's own center at a contained radius; beacon spokes and bloom petals pivot exactly
  on the host center instead of below it; ring/thread/bar translations are amplitude-scaled per
  layout.
- **Orbit motion overlapping pieces in pairs.** Keyframes added the piece angle on top of the stagger
  delay, so even-count forms rendered half their pieces. Distribution now comes from the delay alone,
  and angle-placed layouts (beacon, bloom, prism, grid) revolve in unison.
- **WebGL gray fringe (`pulse-orb`, `aurora-orb`).** The shader base blended a single fullscreen
  triangle into the transparent clear color, premultiplying alpha twice at composite time. Blending
  is disabled (straight-alpha output), and both orb shaders no longer bake the glow falloff into the
  color channel, which removed the dark halo on light backgrounds.
- **`ember-flame` washing out to white on light themes.** The screen-blended core/tip now composite
  inside an isolated flame group instead of against the page background.
- **`flow-field` collapsing into one over-bright worm.** Particles respawn on a lifetime, follow
  per-particle decorrelated angles, and draw with lower additive alpha, so the swarm keeps covering
  the canvas instead of condensing onto one attractor line.
- **`spectral-smoke` invisible and pulsing empty.** Wisps are denser and crisper (less blur, stronger
  color, no white wash-out), rise linearly with evenly distributed phases, and stay attached to the
  source instead of hovering faded at the top.

### Changed

- Redundant fallback clones now have their own motion designs instead of duplicating `pulse`:
  `fold` folds rings flat on the Y axis, `orbit` sways bars/threads in a traveling circular wave,
  `spiral` runs a staggered scaleY equalizer wave, and `orbit`/`spiral` on `sonar`/`ripple` open an
  arc gap so the rotation reads. No recipe is a pixel-duplicate of another anymore.

## [0.1.1] - 2026-07-19

Align monorepo package names with npm (`@vikast908/*`) and fix the published loaders dependency.

### Fixed

- Restored package names to `@vikast908/core` and `@vikast908/loaders` to match the live npm packages
  (Plan A: permanent public scope; product tags remain `orbux-*`).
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

[0.2.2]: https://github.com/vikast908/ORBUX/releases/tag/v0.2.2
[0.2.1]: https://github.com/vikast908/ORBUX/releases/tag/v0.2.1
[0.2.0]: https://github.com/vikast908/ORBUX/releases/tag/v0.2.0
[0.1.1]: https://github.com/vikast908/ORBUX/releases/tag/v0.1.1
[0.1.0]: https://github.com/vikast908/ORBUX/releases/tag/v0.1.0
