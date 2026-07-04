/**
 * The canonical OrbUX agent state model.
 *
 * Every loader maps its motion to these states. The model is transport-agnostic —
 * it deliberately does not depend on any AI SDK. Adapters (v2) map external
 * protocols (e.g. Vercel AI SDK, AG-UI) onto these names.
 */
export const AGENT_STATES = [
  'idle',
  'thinking',
  'streaming',
  'tool-calling',
  'waiting',
  'done',
  'error',
] as const;

export type AgentState = (typeof AGENT_STATES)[number];

/** The state a loader shows when none is specified. */
export const DEFAULT_STATE: AgentState = 'thinking';

/** Human-readable, screen-reader-friendly label for each state. */
export const STATE_LABELS: Record<AgentState, string> = {
  idle: 'Idle',
  thinking: 'Thinking',
  streaming: 'Generating a response',
  'tool-calling': 'Running a tool',
  waiting: 'Waiting for input',
  done: 'Done',
  error: 'Something went wrong',
};

/**
 * States that represent ongoing activity. Loaders that only animate while
 * "busy" (most CSS loaders) use this to decide whether to run. Terminal or
 * quiet states (`idle`, `waiting`, `done`, `error`) are not included.
 */
export const ACTIVE_STATES: ReadonlySet<AgentState> = new Set<AgentState>([
  'thinking',
  'streaming',
  'tool-calling',
]);

/** Terminal states — the agent has stopped. */
export const TERMINAL_STATES: ReadonlySet<AgentState> = new Set<AgentState>(['done', 'error']);

export function isAgentState(value: unknown): value is AgentState {
  return typeof value === 'string' && (AGENT_STATES as readonly string[]).includes(value);
}

/** Coerce arbitrary input into a valid state, falling back to the default. */
export function toAgentState(value: unknown): AgentState {
  return isAgentState(value) ? value : DEFAULT_STATE;
}
