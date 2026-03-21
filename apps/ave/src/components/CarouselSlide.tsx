import { createEffect, type JSX } from "solid-js";

interface Props {
  active:   boolean;
  class?:   string;
  children: JSX.Element;
}

export function CarouselSlide(props: Props): JSX.Element {
  let ref: HTMLDivElement | undefined;

  // Replay enter animation each time this slide becomes active
  createEffect(() => {
    if (props.active && ref) {
      ref.classList.remove("screen-enter");
      void ref.offsetWidth; // force reflow
      ref.classList.add("screen-enter");
    }
  });

  return (
    <div
      ref={ref}
      class={`carousel-slide ${props.active ? "is-active" : ""} ${props.class ?? ""}`}
    >
      {props.children}
    </div>
  );
}
