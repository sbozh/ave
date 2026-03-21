import { createStore } from "solid-js/store";

export type MessageRole = "user" | "ave" | "event";

export interface Message {
  role:    MessageRole;
  speaker: string;       // key into session.speakers
  content: string;
  act:     number;
}

export type MessageInput = Omit<Message, "act">;

export interface SessionState {
  speakers:   Record<string, string>;   // speaker key → display name
  name:       string;
  messages:   Message[];
  currentAct: number;
  maxAct:     number;
  command:    string | null;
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
    ave:  "AVE",
    kagurame: "Kagurame",
    action: "Action",
    event: "Event"
  },
  name:       "",
  messages:   [],
  currentAct: 0,
  maxAct:     0,
  command:    null,
});

export { session };

/** Resolve speaker key to display name */
export function speakerName(key: string): string {
  return session.speakers[key] ?? key;
}

/** Register or update a speaker */
export function setSpeaker(key: string, name: string) {
  setSession("speakers", key, name);
}

/** Batch-record messages for a given act */
export function recordActHistory(act: number, messages: MessageInput[]) {
  setSession("messages", msgs => [
    ...msgs,
    ...messages.map(m => ({ ...m, act })),
  ]);
}

export function confirmName(name: string) {
  setSession("name", name);
  setSpeaker("user", name);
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

/** Set act index directly — used by scroll/carousel */
export function setAct(index: number) {
  setSession(s => ({
    currentAct: index,
    maxAct:     Math.max(s.maxAct, index),
  }));
}
