import { createEffect, onCleanup, onMount } from "solid-js";
import EmblaCarousel, { type EmblaCarouselType } from "embla-carousel";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { session, setAct, prevAct, nextAct } from "../state/session";

export function useEmblaSwipe(getRoot: () => HTMLElement | undefined) {
  let embla: EmblaCarouselType | undefined;

  onMount(() => {
    const root = getRoot();
    if (!root) return;

    embla = EmblaCarousel(
      root,
      {
        axis:       "y",
        loop:       false,
        dragFree:   false,
        startIndex: session.currentAct,
      },
      [WheelGesturesPlugin({ forceWheelAxis: "y", wheelDraggingClass: "" })]
    );

    // Sync embla → session (direct, no maxAct gate)
    embla.on("select", () => {
      setAct(embla!.selectedScrollSnap());
    });
  });

  // Sync session → embla reactively (keyboard / button / confirmName)
  createEffect(() => {
    const target = session.currentAct;
    if (embla && embla.selectedScrollSnap() !== target) {
      embla.scrollTo(target);
    }
  });

  onCleanup(() => embla?.destroy());
}
