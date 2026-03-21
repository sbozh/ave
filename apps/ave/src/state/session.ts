import { createStore } from "solid-js/store";

export interface Message {
  role:    "user" | "system";
  content: string;
}

export interface SessionState {
  name:         string;
  messages:     Message[];
  currentSwipe: number;
  maxSwipe:     number;
}

const [session, setSession] = createStore<SessionState>({
  name:         "",
  messages:     [],
  currentSwipe: 0,
  maxSwipe:     0,
});

export { session };

export function confirmName(name: string) {
  setSession("name", name);
  setSession("messages", msgs => [...msgs, { role: "system", content: `Session opened for ${name}.` }]);
  setSession({ currentSwipe: 1, maxSwipe: 1 });
}

export function submitAnswer(content: string) {
  setSession("messages", msgs => [...msgs, { role: "user", content }]);
}

export function advanceSwipe() {
  setSession(s => ({
    currentSwipe: s.currentSwipe + 1,
    maxSwipe:     Math.max(s.maxSwipe, s.currentSwipe + 1),
  }));
}

export function prevSwipe() {
  setSession("currentSwipe", s => Math.max(0, s - 1));
}

export function nextSwipe() {
  setSession("currentSwipe", s => Math.min(session.maxSwipe, s + 1));
}

/** Set swipe index directly — used by scroll/carousel, no maxSwipe gate */
export function setSwipe(index: number) {
  setSession(s => ({
    currentSwipe: index,
    maxSwipe:     Math.max(s.maxSwipe, index),
  }));
}
