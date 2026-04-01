/**
 * Atmosphere — background layers for the war-room aesthetic.
 *
 * Three layers:
 *   1. Candlelight — warm amber radial gradient from bottom
 *   2. Noise — stone grain texture at 4% with overlay blend
 *   3. Laurel watermark (optional, can be added later)
 */

import { type JSX } from "solid-js";

export function Atmosphere(): JSX.Element {
  return (
    <>
      <div class="candlelight" />
      <div class="noise" />
    </>
  );
}
