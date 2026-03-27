import { createStore } from "solid-js/store";

export type MessageRole = "user" | "ave" | "event";

export interface SpeakerDef {
  name: string;
  role: MessageRole;
}

export interface Message {
  speaker: string;
  content: string;
  act:     number;
}

export type MessageInput = Omit<Message, "act">;

export interface SessionState {
  speakers:    Record<string, SpeakerDef>;
  name:        string;
  messages:    Message[];
  currentAct:  number;
  maxAct:      number;
  settledAct:  number;   // only updates after scroll transition finishes
  command:     string | null;
}

export const ACT_NAMES: Record<number, string> = {
  0: "Greeting the Operator",
  1: "Command Selection",
  2: "Session Record",
};

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
export function actLabel(act: number): string {
  return `ACT ${ROMAN[act] ?? act + 1}: ${ACT_NAMES[act] ?? ""}`;
}

const [session, setSession] = createStore<SessionState>({
  speakers: {
    ave:      { name: "Kagurame",  role: "ave" },
    kagurame: { name: "Kagurame",  role: "ave" },
    user:     { name: "Peregrini", role: "user" },
    action:   { name: "Action",    role: "event" },
  },
  name:        "",
  messages:    [],
  currentAct:  0,
  maxAct:      0,
  settledAct:  0,
  command:     null,
});

export { session };

// ── Speaker registry ──

export function speakerName(key: string): string {
  return session.speakers[key]?.name ?? key;
}

export function speakerRole(key: string): MessageRole {
  return session.speakers[key]?.role ?? "event";
}

export function setSpeaker(key: string, name: string, role: MessageRole) {
  setSession("speakers", key, { name, role });
}

// ── Message builder ──

export function msg(speaker: string, content: string): MessageInput {
  return { speaker, content };
}

export function recordActHistory(act: number, messages: MessageInput[]) {
  setSession("messages", msgs => [
    ...msgs,
    ...messages.map(m => ({ ...m, act })),
  ]);
}

// ── Session lifecycle ──

export function confirmName(name: string) {
  setSession("name", name);
  setSpeaker("user", name, "user");
  setSession({ currentAct: 1, maxAct: 1 });
}

export function selectCommand(value: string) {
  setSession("command", value);
}

export function advanceAct() {
  setSession(s => ({
    currentAct: s.currentAct + 1,
    maxAct:     Math.max(s.maxAct, s.currentAct + 1),
  }));
}

export function prevAct() {
  setSession("currentAct", s => Math.max(0, s - 1));
}

export function nextAct() {
  setSession("currentAct", s => Math.min(session.maxAct, s + 1));
}

export function setAct(index: number) {
  setSession(s => ({
    currentAct: index,
    maxAct:     Math.max(s.maxAct, index),
  }));
}

/** Called after scroll transition finishes — ratchets up only */
export function settleAct(index: number) {
  setSession("settledAct", a => Math.max(a, index));
}
