import {
  createContext,
  useContext,
  onCleanup,
  type JSX,
  type ParentProps,
} from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import type { EngineState, SwipeScript, Command } from "../domain/types";
import { SwipeEngine } from "../application/engine";

// ─── Context Shape ─────────────────────────────────────────────

interface SwipeContextValue {
  engine: SwipeEngine;
  state: EngineState;
  dispatch: (command: Command) => Promise<boolean>;
  undo: () => Promise<boolean>;
}

const SwipeContext = createContext<SwipeContextValue>();

// ─── Provider ──────────────────────────────────────────────────

interface SwipeProviderProps extends ParentProps {
  script: SwipeScript;
}

export function SwipeProvider(props: SwipeProviderProps): JSX.Element {
  const engine = SwipeEngine.fromScript(props.script);

  // Reactive Solid store mirroring engine state
  const [state, setState] = createStore<EngineState>(
    structuredClone(engine.state) as EngineState,
  );

  // Sync engine state → Solid store
  const unsub = engine.onStateChange((next) => {
    setState(reconcile(structuredClone(next) as EngineState));
  });

  engine.start();

  onCleanup(() => {
    unsub();
    engine.destroy();
  });

  const value: SwipeContextValue = {
    engine,
    get state() {
      return state;
    },
    dispatch: (cmd) => engine.dispatch(cmd),
    undo: () => engine.undo(),
  };

  return (
    <SwipeContext.Provider value={value}>
      {props.children}
    </SwipeContext.Provider>
  );
}

// ─── Hook ──────────────────────────────────────────────────────

export function useSwipeEngine(): SwipeContextValue {
  const ctx = useContext(SwipeContext);
  if (!ctx) {
    throw new Error("useSwipeEngine must be used within a <SwipeProvider>");
  }
  return ctx;
}
