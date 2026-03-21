import type { JSX } from "solid-js";

const CAP = "border: 1px solid rgba(201,168,76,0.2); border-radius: 4px; background: rgba(201,168,76,0.06)";

/** Shift arrow-up icon (12×12) */
const ShiftIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style="vertical-align: middle">
    <path d="M6 2.5L10 7H7.5V9.5H4.5V7H2L6 2.5Z" stroke="rgba(201,168,76,0.5)" stroke-width="1" fill="none" />
  </svg>
);

/** Enter/return icon (12×12) */
const EnterIcon = () => (
  <svg width="14" height="12" viewBox="0 0 14 12" fill="none" style="vertical-align: middle">
    <path d="M11 2.5V6.5H4M4 6.5L6.5 4M4 6.5L6.5 9" stroke="rgba(201,168,76,0.5)" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

/** Arrow-down icon (12×12) */
const ArrowDownIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style="vertical-align: middle">
    <path d="M6 2.5V9.5M6 9.5L3 6.5M6 9.5L9 6.5" stroke="rgba(201,168,76,0.5)" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

/** A single key cap with icon + label */
function Cap(props: { children: JSX.Element; label: string }): JSX.Element {
  return (
    <span class="inline-flex items-center gap-1 px-1.5 py-0.5" style={CAP}>
      {props.children}
      <span class="font-body text-[9px] tracking-wider" style="color: rgba(201,168,76,0.45)">
        {props.label}
      </span>
    </span>
  );
}

/** Shift+Enter key combo */
export function ShiftEnterKeys(): JSX.Element {
  return (
    <span class="inline-flex items-center gap-1">
      <Cap label="Shift"><ShiftIcon /></Cap>
      <span style="color: rgba(201,168,76,0.25); font-size: 9px">+</span>
      <Cap label="Enter"><EnterIcon /></Cap>
    </span>
  );
}

/** Single arrow-down key */
export function ArrowDownKey(): JSX.Element {
  return <Cap label="Next"><ArrowDownIcon /></Cap>;
}
