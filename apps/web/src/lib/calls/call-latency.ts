/**
 * Where the time goes between the caller falling silent and the bot's first sound, one line per
 * turn. The line holds only stage names and milliseconds: no words, no ids.
 */
export const CALL_LATENCY_STAGES = [
  /** The recorder was stopped because the quiet gap ran out, to the transcript being back. */
  "transcript",
  /** The turn reached the server and the run was accepted. */
  "sent",
  /** The first finished sentence of the reply arrived, which is the model's first sentence. */
  "sentence",
  /** The server split that sentence into the pieces to say. */
  "prepared",
  /** The first piece came back as audio. */
  "rendered",
  /** The first sound started playing. */
  "playing",
] as const;

type CallLatencyStage = (typeof CALL_LATENCY_STAGES)[number];
type CallLatencyLine = Partial<Record<CallLatencyStage | "total", number>>;

const KNOWN = new Set<string>(CALL_LATENCY_STAGES);

/** Dev builds always show the line; elsewhere it is switched on in the browser's storage. */
function callLatencyShown(): boolean {
  try {
    if (import.meta.env?.DEV) return true;
    return globalThis.localStorage?.getItem("paibot.callLatency") === "1";
  } catch {
    return false;
  }
}

export function createCallLatency(
  opts: { now?: () => number; sink?: (line: CallLatencyLine) => void } = {},
) {
  const now = opts.now ?? (() => performance.now());
  const sink =
    opts.sink ??
    ((line: CallLatencyLine) => {
      if (callLatencyShown()) console.info("[call-latency]", line);
    });
  let turn: { started: number; last: number; line: CallLatencyLine } | null = null;
  return {
    /** The caller's quiet gap ran out: a turn starts here, and a turn left open is dropped. */
    begin() {
      const at = now();
      turn = { started: at, last: at, line: {} };
    },
    /** A stage of the open turn was reached; the first time counts, the sound closes the turn. */
    mark(stage: CallLatencyStage) {
      if (!turn || !KNOWN.has(stage) || stage in turn.line) return;
      const at = now();
      turn.line[stage] = Math.max(0, Math.round(at - turn.last));
      turn.last = at;
      if (stage !== "playing") return;
      const line = { ...turn.line, total: Math.max(0, Math.round(at - turn.started)) };
      turn = null;
      sink(line);
    },
  };
}

export const callLatency = createCallLatency();
