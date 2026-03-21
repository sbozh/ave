import { type JSX } from "solid-js";
import { LaurelWatermark } from "./LaurelWatermark";

export function Atmosphere(): JSX.Element {
  return (
    <>
      <div class="candlelight" />
      <div class="noise" />
      <div class="fixed inset-0 flex items-center justify-center pointer-events-none z-0">
        <LaurelWatermark />
      </div>
    </>
  );
}
