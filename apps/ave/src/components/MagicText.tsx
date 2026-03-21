import { For, type JSX } from "solid-js";

interface Props {
  text:   string;
  chars:  number;
  class?: string;
  style?: string;
}

/**
 * Renders text character-by-character.
 * Revealed chars get the `letter-in` animation; unrevealed are invisible.
 */
export function MagicText(props: Props): JSX.Element {
  return (
    <span class={props.class} style={props.style}>
      <For each={[...props.text]}>
        {(ch, i) => (
          <span
            class={`letter-in${ch === " " ? " is-space" : ""}`}
            style={i() < props.chars ? undefined : "visibility: hidden; animation: none"}
          >
            {ch}
          </span>
        )}
      </For>
    </span>
  );
}
