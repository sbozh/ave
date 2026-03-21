import { createEffect, onCleanup, onMount } from "solid-js";
import EmblaCarousel, { type EmblaCarouselType } from "embla-carousel";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { session, setSwipe, prevSwipe, nextSwipe } from "../state/session";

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
        startIndex: session.currentSwipe,
      },
      [WheelGesturesPlugin({ forceWheelAxis: "y", wheelDraggingClass: "" })]
    );

    // Sync embla → session (direct, no maxSwipe gate)
    embla.on("select", () => {
      setSwipe(embla!.selectedScrollSnap());
    });
  });

  // Sync session → embla reactively (keyboard / button / confirmName)
  createEffect(() => {
    const target = session.currentSwipe;
    if (embla && embla.selectedScrollSnap() !== target) {
      embla.scrollTo(target);
    }
  });

  onCleanup(() => embla?.destroy());
}
