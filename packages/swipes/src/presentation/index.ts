// Context & provider
export { SwipeProvider, useSwipeEngine } from "./context";

// Reactive hooks
export {
  useCurrentStage,
  useStageData,
  useCanUndo,
  useSettled,
  useCurrentIndex,
  useMaxReachedIndex,
  useStageCount,
} from "./hooks";

// Components
export { SwipeViewport } from "./SwipeViewport";
export { SwipeSlide } from "./SwipeSlide";
export { SwipeNav } from "./SwipeNav";

// Bridges
export {
  useKeyboardBridge,
  useTimingBridge,
  useFocusBridge,
} from "./bridges/index";

export type { KeyBinding } from "./bridges/KeyboardBridge";
export type { TransitionConfig } from "./bridges/TimingBridge";
export type { FocusTarget } from "./bridges/FocusBridge";
