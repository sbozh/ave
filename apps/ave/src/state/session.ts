import { createStore } from "solid-js/store";

export interface Message {
  role:    "user" | "system";
  content: string;
}

export interface SessionState {
  name:         string;
  messages:     Message[];
  currentSwipe: number;
}

const [session, setSession] = createStore<SessionState>({
  name:         "",
  messages:     [],
  currentSwipe: 0,
});

export { session };

export function confirmName(name: string) {
  setSession("name", name);
  setSession("messages", msgs => [...msgs, { role: "system", content: `Session opened for ${name}.` }]);
  setSession("currentSwipe", 1);
}

export function submitAnswer(content: string) {
  setSession("messages", msgs => [...msgs, { role: "user", content }]);
}

export function advanceSwipe() {
  setSession("currentSwipe", s => s + 1);
}
