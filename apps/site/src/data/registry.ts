import data from '@registry';

export type Tier = 'css-svg' | 'canvas' | 'webgl' | 'lottie';

export type UseCase =
  | 'chat'
  | 'inline'
  | 'button'
  | 'message'
  | 'showcase'
  | 'ambient'
  | 'voice'
  | 'progress';

export interface Loader {
  id: string;
  name: string;
  tag: string;
  tier: Tier;
  description: string;
  tags: string[];
  states: string[];
  useCases: UseCase[];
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

/**
 * Inline palette for a preview. WebGL loaders carry their own palette per state,
 * so they are left alone unless their metadata asks for specific colors.
 */
export function previewColors(loader: Loader): string {
  if (loader.tier === 'webgl' && !loader.preview) return '';
  const { primary, secondary } = loader.preview ?? { primary: '#6366f1', secondary: '#a855f7' };
  return `--orbux-color:${primary};--orbux-color-2:${secondary}`;
}

export function primaryCode(loader: Loader): string {
  const first = loader.files[0];
  return (first && loader.code[first]) || '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
