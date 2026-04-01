import type { StageId } from "@ave/swipes";

/** Per-stage data stored in the swipe engine. */
export interface StageData {
  /** Named values collected from inputs, cards, etc. */
  values: Record<string, string>;
  /** Messages recorded during this stage. */
  messages: StageMessage[];
}

export interface StageMessage {
  speaker: string;
  content: string;
  stageId: StageId;
}

export type MessageRole = "user" | "ave" | "event";

export interface SpeakerDef {
  name: string;
  role: MessageRole;
}
