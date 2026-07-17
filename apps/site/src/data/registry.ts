import data from '@registry';

export type Tier = 'css-svg' | 'canvas' | 'webgl' | 'lottie';

export interface Loader {
  id: string;
  name: string;
  tag: string;
  tier: Tier;
  description: string;
  tags: string[];
  states: string[];
  supportsProgress: boolean;
  placement: string[];
  dependencies: Record<string, string>;
  internalDeps: string[];
  files: string[];
  cssVars: string[];
  preview?: {
    primary: string;
    secondary: string;
  };
  author: string;
  license: string;
  version: string;
  sourceDir: string;
  sizeBytes: number;
  bundleBytes: number;
  gzipBytes: number;
  code: Record<string, string>;
}

export interface Registry {
  schema: string;
  version: number;
  count: number;
  tiers: Tier[];
  states: string[];
  loaders: Loader[];
}

export const registry = data as Registry;
export const loaders: Loader[] = registry.loaders;

export const TIER_LABELS: Record<Tier, string> = {
  'css-svg': 'CSS / SVG',
  canvas: 'Canvas 2D',
  webgl: 'WebGL',
  lottie: 'Lottie',
};

export function primaryCode(loader: Loader): string {
  const first = loader.files[0];
  return (first && loader.code[first]) || '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
