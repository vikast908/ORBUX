import assert from 'node:assert/strict';
import test from 'node:test';

import { damp, noise1D } from '../../packages/core/dist/motion.js';

test('damp produces the same result independent of frame subdivision', () => {
  const oneFrame = damp(0, 1, 4, 1);
  const firstHalf = damp(0, 1, 4, 0.5);
  const twoFrames = damp(firstHalf, 1, 4, 0.5);

  assert.ok(Math.abs(oneFrame - twoFrames) < 1e-12);
  assert.ok(Math.abs(oneFrame - (1 - Math.exp(-4))) < 1e-12);
});

test('damp does not move when no time has elapsed', () => {
  assert.equal(damp(0.25, 1, 12, 0), 0.25);
});

test('noise1D is deterministic, bounded, and time-coherent', () => {
  const value = noise1D(7, 1.25);
  assert.equal(noise1D(7, 1.25), value);
  assert.ok(value >= -1 && value <= 1);
  assert.ok(Math.abs(value - noise1D(7, 1.251)) < 0.05);
});
