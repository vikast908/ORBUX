/**
 * Adapters that map popular agent/LLM protocols onto the OrbUX
 * {@link AgentState} model. They are intentionally tiny and dependency-free:
 * each is a pure function from a protocol value to a state (or `null` when an
 * event is a transition that should not change the visible state).
 *
 * Import only what you need — this module is a separate entry point
 * (`@vikast908/core/adapters`) so it never ships in a loader's bundle.
 *
 * @example Vercel AI SDK
 * ```ts
 * import { useChat } from '@ai-sdk/react';
 * import { fromVercelStatus } from '@vikast908/core/adapters';
 *
 * const { status, messages } = useChat();
 * loader.state = fromVercelStatus(status, { hasMessages: messages.length > 0 });
 * ```
 */
import { type AgentState, toAgentState } from './state.js';

/** Set a loader's state from any external value, ignoring `null` (no change). */
export function applyState(
  loader: { state: AgentState },
  state: AgentState | null | undefined,
): void {
  if (state != null) loader.state = state;
}

// --------------------------------------------------------------- Vercel AI SDK

/**
 * `status` from the Vercel AI SDK `useChat` / `useCompletion` hooks:
 * `submitted` (request sent, awaiting the first token), `streaming`,
 * `ready` (idle/finished), or `error`.
 */
export type VercelChatStatus = 'submitted' | 'streaming' | 'ready' | 'error' | (string & {});

/**
 * Map a Vercel AI SDK status to an {@link AgentState}. Pass `hasMessages` so a
 * `ready` status reads as `done` after a turn but `idle` before the first one.
 */
export function fromVercelStatus(
  status: VercelChatStatus,
  options: { hasMessages?: boolean } = {},
): AgentState {
  switch (status) {
    case 'submitted':
      return 'thinking';
    case 'streaming':
      return 'streaming';
    case 'error':
      return 'error';
    case 'ready':
      return options.hasMessages ? 'done' : 'idle';
    default:
      return 'idle';
  }
}

// ------------------------------------------------------------------- AG-UI

/** Lifecycle-relevant event types from the AG-UI protocol. */
export type AgUiEventType =
  | 'RUN_STARTED'
  | 'STEP_STARTED'
  | 'TEXT_MESSAGE_START'
  | 'TEXT_MESSAGE_CONTENT'
  | 'TEXT_MESSAGE_END'
  | 'TOOL_CALL_START'
  | 'TOOL_CALL_ARGS'
  | 'TOOL_CALL_END'
  | 'RUN_FINISHED'
  | 'RUN_ERROR'
  | 'RUN_CANCELLED'
  | (string & {});

/**
 * Map an AG-UI event type to an {@link AgentState}, or `null` for events that
 * are transitions rather than durable states (e.g. `TEXT_MESSAGE_END`). Feed
 * every event through this and apply the non-null results.
 */
export function fromAgUiEvent(type: AgUiEventType): AgentState | null {
  switch (type) {
    case 'RUN_STARTED':
    case 'STEP_STARTED':
      return 'thinking';
    case 'TEXT_MESSAGE_START':
    case 'TEXT_MESSAGE_CONTENT':
      return 'streaming';
    case 'TOOL_CALL_START':
    case 'TOOL_CALL_ARGS':
      return 'tool-calling';
    case 'RUN_FINISHED':
      return 'done';
    case 'RUN_ERROR':
      return 'error';
    case 'RUN_CANCELLED':
      return 'cancelled';
    default:
      return null;
  }
}

// -------------------------------------------------------------- OpenAI streaming

/**
 * A distilled signal from an OpenAI stream. Populate whichever fields you have
 * from the chunk you are processing:
 *  - `type`: a Responses API event type (e.g. `response.output_text.delta`).
 *  - `finishReason`: a Chat Completions `finish_reason` on the final chunk.
 *  - `toolCall`: whether the current delta carries tool-call data.
 */
export interface OpenAiStreamSignal {
  type?: string;
  finishReason?: 'stop' | 'length' | 'tool_calls' | 'content_filter' | null;
  toolCall?: boolean;
}

/**
 * Map an OpenAI streaming signal to an {@link AgentState}, or `null` when the
 * chunk does not change the state. Handles both the Responses API event types
 * and Chat Completions `finish_reason`.
 */
export function fromOpenAiStream(signal: OpenAiStreamSignal): AgentState | null {
  const { type, finishReason, toolCall } = signal;

  if (finishReason) {
    if (finishReason === 'tool_calls') return 'tool-calling';
    if (finishReason === 'content_filter') return 'error';
    return 'done';
  }

  if (type) {
    if (type === 'response.created' || type === 'response.in_progress') return 'thinking';
    if (type.startsWith('response.function_call') || type.includes('tool')) return 'tool-calling';
    if (type.startsWith('response.output_text') || type.includes('delta')) return 'streaming';
    if (type === 'response.completed') return 'done';
    if (type === 'error' || type === 'response.failed') return 'error';
    if (type === 'response.incomplete') return 'cancelled';
  }

  if (toolCall) return 'tool-calling';
  return null;
}

// ----------------------------------------------------------------- abort

/**
 * Reflect a `cancelled` state when an `AbortController` fires — the loader
 * shows a neutral stop instead of a success or failure cue. Returns a cleanup
 * function. Handy for wiring a "Stop" button to any in-flight request.
 */
export function bindAbort(loader: { state: AgentState }, signal: AbortSignal): () => void {
  const onAbort = (): void => {
    loader.state = 'cancelled';
  };
  if (signal.aborted) onAbort();
  else signal.addEventListener('abort', onAbort, { once: true });
  return () => signal.removeEventListener('abort', onAbort);
}

/** Coerce any string (e.g. a custom protocol) to a valid {@link AgentState}. */
export function fromString(value: unknown): AgentState {
  return toAgentState(value);
}
