import type { SwipeScript, Command, EngineContext, StageId } from "@ave/swipes";

// ─── Stage IDs ─────────────────────────────────────────────────

export const STAGES = {
  GREET:  "greet",
  SELECT: "select",
  RECORD: "record",
} as const;

// ─── Per-stage data shapes ─────────────────────────────────────

export type MessageRole = "user" | "ave" | "event";

export interface SpeakerDef {
  name: string;
  role: MessageRole;
}

export interface Message {
  speaker: string;
  content: string;
  stageId: StageId;
}

export type MessageInput = Omit<Message, "stageId">;

export interface GreetData {
  name: string;
  messages: Message[];
}

export interface SelectData {
  command: string;
  messages: Message[];
}

// ─── Speaker registry (static for now) ────────────────────────

export const SPEAKERS: Record<string, SpeakerDef> = {
  ave:      { name: "Kagurame",  role: "ave" },
  kagurame: { name: "Kagurame",  role: "ave" },
  user:     { name: "Peregrini", role: "user" },
  action:   { name: "Action",    role: "event" },
};

export function speakerName(key: string): string {
  return SPEAKERS[key]?.name ?? key;
}

export function speakerRole(key: string): MessageRole {
  return SPEAKERS[key]?.role ?? "event";
}

export function msg(speaker: string, content: string): MessageInput {
  return { speaker, content };
}

// ─── Act labels ────────────────────────────────────────────────

const STAGE_NAMES: Record<string, string> = {
  [STAGES.GREET]:  "Greeting the Operator",
  [STAGES.SELECT]: "Command Selection",
  [STAGES.RECORD]: "Session Record",
};

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

export function stageLabel(stageId: StageId, index: number): string {
  return `ACT ${ROMAN[index] ?? index + 1}: ${STAGE_NAMES[stageId] ?? ""}`;
}

// ─── Custom Commands ───────────────────────────────────────────

export function ConfirmName(
  name: string,
  messages: MessageInput[],
): Command {
  return {
    id: "ave:confirm-name",
    payload: { name, messages },
    execute(ctx: EngineContext) {
      // Update speaker registry
      SPEAKERS.user = { name, role: "user" };

      ctx.setStageData<GreetData>(STAGES.GREET, {
        name,
        messages: messages.map((m) => ({ ...m, stageId: STAGES.GREET })),
      });

      ctx.transitionTo(STAGES.SELECT);
    },
  };
}

export function SelectCommand(
  command: string,
  messages: MessageInput[],
): Command {
  return {
    id: "ave:select-command",
    payload: { command, messages },
    execute(ctx: EngineContext) {
      ctx.setStageData<SelectData>(STAGES.SELECT, {
        command,
        messages: messages.map((m) => ({ ...m, stageId: STAGES.SELECT })),
      });

      ctx.transitionTo(STAGES.RECORD);
    },
  };
}

// ─── The Script ────────────────────────────────────────────────

export const aveScript: SwipeScript = {
  name: "ave-greeting",
  stages: [
    { id: STAGES.GREET,  undoable: false },
    { id: STAGES.SELECT, undoable: true },
    { id: STAGES.RECORD, undoable: false },
  ],
};
