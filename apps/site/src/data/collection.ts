import { type Loader, loaders } from './registry';

// What the site shows, in order. The small CSS and Canvas loaders still ship in the
// package so existing imports keep working, but the site no longer shows them.
const FEATURED = [
  ['event-horizon', 'A black hole bending its own disk'],
  ['soap-bubble', 'Clear, with all its color in the film'],
  ['pulse-orb', 'Light folding through glass'],
  ['ink-drop', 'Pigment blooming in clear water'],
  ['prism-gem', 'A cut stone that splits light'],
  ['voice-ribbon', 'Strands that swell with sound'],
  ['gradient-blob', 'Gel drops that melt together'],
  ['aurora-orb', 'Curtains of light, floating'],
  ['dot-globe', 'A globe made only of points'],
  ['liquid-metal', 'Chrome that ripples, facets, and spikes'],
  ['energy-core', 'A small boiling star'],
  ['plasma-field', 'Folds of lit silk'],
] as const;

// The collection page, grouped by what the agent is doing.
const GROUPS = {
  Thinking: [
    'neural-web',
    'event-horizon',
    'thought-knot',
    'ink-drop',
    'galaxy',
    'maze',
    'frost',
    'murmuration',
    'lava-lamp',
    'solar-system',
    'kaleidoscope',
    'crystal-ball',
    'lightbulb',
    'tornado',
    'fractal-bloom',
    'dna-helix',
    'domino-spiral',
    'constellation',
  ],
  'Using tools': [
    'gyroscope',
    'circuit',
    'prism-gem',
    'cube-shift',
    'radar',
    'origami',
    'liquid-metal',
    'clockwork',
    'compass',
    'safe-dial',
    'petri-dish',
    'satellite',
    'magnet',
    'puzzle-globe',
    'printer-3d',
    'fingerprint',
    'laser-cutter',
    'tiny-city',
  ],
  'Writing the answer': [
    'glyph-globe',
    'fiber-optic',
    'loom',
    'light-trail',
    'dot-globe',
    'hourglass',
    'gradient-blob',
    'rain-glass',
    'fountain-pen',
    'typewriter',
    'split-flap',
    'neon-sign',
    'zen-garden',
    'open-book',
    'skywriter',
    'waterfall',
    'pixel-canvas',
    'music-box',
  ],
  Voice: [
    'iris',
    'voice-ribbon',
    'jellyfish',
    'vinyl',
    'pulse-orb',
    'cymatics',
    'sound-burst',
    'harp',
    'speaker-cone',
    'songbird',
    'blue-whale',
    'drum-skin',
    'piano-ring',
    'wind-chimes',
    'singing-bowl',
    'radio-dial',
    'tuning-fork',
    'bell',
  ],
  'Waiting and background': [
    'moon-phase',
    'aurora-orb',
    'snow-globe',
    'terrarium',
    'candle',
    'soap-bubble',
    'storm-globe',
    'energy-core',
    'firefly-jar',
    'plasma-field',
    'fish-bowl',
    'campfire',
    'sleeping-cat',
    'lighthouse',
    'coffee-cup',
    'sunset',
    'lotus-pond',
    'dandelion',
    'paper-lantern',
    'wave-bottle',
  ],
};

export interface Entry {
  loader: Loader;
  line: string;
}

const byId = new Map(loaders.map((loader) => [loader.id, loader]));
const find = (id: string): Loader => {
  const loader = byId.get(id);
  if (!loader) throw new Error(`The collection lists "${id}", which is not in the registry`);
  return loader;
};
const resolve = ([id, line]: readonly [string, string]): Entry => ({ loader: find(id), line });

/** The orbs on the home page. */
export const featured = FEATURED.map(resolve);
export const groups = Object.entries(GROUPS).map(([title, ids]) => ({
  title,
  loaders: ids.map(find),
}));
export const orbs = groups.flatMap((group) => group.loaders);
