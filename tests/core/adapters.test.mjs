import assert from 'node:assert/strict';
import test from 'node:test';

const { fromVercelStatus, fromAgUiEvent, fromOpenAiStream, bindAbort, applyState, fromString } =
  await import('../../packages/core/dist/adapters.js');

test('fromVercelStatus maps SDK status to agent state', () => {
  assert.equal(fromVercelStatus('submitted'), 'thinking');
  assert.equal(fromVercelStatus('streaming'), 'streaming');
  assert.equal(fromVercelStatus('error'), 'error');
  assert.equal(fromVercelStatus('ready'), 'idle');
  assert.equal(fromVercelStatus('ready', { hasMessages: true }), 'done');
  assert.equal(fromVercelStatus('something-else'), 'idle');
});

test('fromAgUiEvent maps lifecycle events and ignores transitions', () => {
  assert.equal(fromAgUiEvent('RUN_STARTED'), 'thinking');
  assert.equal(fromAgUiEvent('TEXT_MESSAGE_CONTENT'), 'streaming');
  assert.equal(fromAgUiEvent('TOOL_CALL_START'), 'tool-calling');
  assert.equal(fromAgUiEvent('RUN_FINISHED'), 'done');
  assert.equal(fromAgUiEvent('RUN_ERROR'), 'error');
  assert.equal(fromAgUiEvent('RUN_CANCELLED'), 'cancelled');
  // TEXT_MESSAGE_END is a transition, not a durable state.
  assert.equal(fromAgUiEvent('TEXT_MESSAGE_END'), null);
});

test('fromOpenAiStream maps events and finish reasons', () => {
  assert.equal(fromOpenAiStream({ type: 'response.created' }), 'thinking');
  assert.equal(fromOpenAiStream({ type: 'response.output_text.delta' }), 'streaming');
  assert.equal(
    fromOpenAiStream({ type: 'response.function_call_arguments.delta' }),
    'tool-calling',
  );
  assert.equal(fromOpenAiStream({ finishReason: 'stop' }), 'done');
  assert.equal(fromOpenAiStream({ finishReason: 'tool_calls' }), 'tool-calling');
  assert.equal(fromOpenAiStream({ finishReason: 'content_filter' }), 'error');
  assert.equal(fromOpenAiStream({ toolCall: true }), 'tool-calling');
  assert.equal(fromOpenAiStream({}), null);
});

test('bindAbort reflects a user stop as cancelled', () => {
  const loader = { state: 'streaming' };
  const controller = new AbortController();
  const cleanup = bindAbort(loader, controller.signal);
  assert.equal(loader.state, 'streaming');
  controller.abort();
  assert.equal(loader.state, 'cancelled');
  cleanup();
});

test('bindAbort fires immediately when already aborted', () => {
  const controller = new AbortController();
  controller.abort();
  const loader = { state: 'streaming' };
  bindAbort(loader, controller.signal);
  assert.equal(loader.state, 'cancelled');
});

test('applyState ignores null and fromString coerces unknown input', () => {
  const loader = { state: 'idle' };
  applyState(loader, null);
  assert.equal(loader.state, 'idle');
  applyState(loader, 'streaming');
  assert.equal(loader.state, 'streaming');
  assert.equal(fromString('tool-calling'), 'tool-calling');
  assert.equal(fromString('nonsense'), 'thinking');
});
