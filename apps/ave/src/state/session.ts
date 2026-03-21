import { createStore } from "solid-js/store";

export interface Message {
  role:    "user" | "system";
  content: string;
}

export interface SessionState {
  name:       string;
  messages:   Message[];
  currentAct: number;
  maxAct:     number;
  command:    string | null; // selection made in act 1
}

const [session, setSession] = createStore<SessionState>({
  name:       "",
  messages:   [],
  currentAct: 0,
  maxAct:     0,
  command:    null,
});

export { session };

export function confirmName(name: string) {
  setSession("name", name);
  setSession("messages", msgs => [...msgs, { role: "system", content: `Session opened for ${name}.` }]);
  setSession({ currentAct: 1, maxAct: 1 });
}

export function submitAnswer(content: string) {
  setSession("messages", msgs => [...msgs, { role: "user", content }]);
}

export function selectCommand(value: string) {
  setSession("command", value);
  submitAnswer(value);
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

/** Set act index directly — used by scroll/carousel, no maxAct gate */
export function setAct(index: number) {
  setSession(s => ({
    currentAct: index,
    maxAct:     Math.max(s.maxAct, index),
  }));
}
