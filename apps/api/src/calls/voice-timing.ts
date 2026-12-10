/**
 * One log line per voice request: how long the server took and how big the request and the
 * answer were. Numbers and a flag only, never the text spoken, the words heard or an id, so the
 * line can be read next to a call's client timing without exposing the conversation.
 */
type VoiceTiming = {
  kind: "speak" | "transcribe";
  startedAt: number;
  endedAt: number;
  /** Characters sent to be spoken, or bytes of audio sent to be transcribed. */
  inputSize: number;
  /** Bytes of audio that came back, or characters of the transcript. */
  outputSize: number;
  call: boolean;
};

export function voiceTimingFields(timing: VoiceTiming): Record<string, string | number | boolean> {
  return {
    "voice.kind": timing.kind,
    "voice.total_ms": Math.max(0, Math.round(timing.endedAt - timing.startedAt)),
    "voice.input_size": timing.inputSize,
    "voice.output_size": timing.outputSize,
    "voice.call": timing.call,
  };
}

/** The same duration as a `Server-Timing` header, which the browser's network panel shows. */
export function voiceServerTiming(timing: Pick<VoiceTiming, "startedAt" | "endedAt">): string {
  return `voice;dur=${Math.max(0, Math.round(timing.endedAt - timing.startedAt))}`;
}
