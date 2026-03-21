export function LaurelWatermark() {
  return (
    <svg
      viewBox="0 0 320 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      class="absolute inset-0 m-auto w-[480px] max-w-full opacity-[0.055] pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Left branch */}
      <g stroke="#C9A84C" stroke-width="1.2" stroke-linecap="round">
        <path d="M155 60 Q130 52 110 38" />
        <path d="M150 58 Q128 44 112 28" />
        <path d="M145 57 Q122 46 108 34" />
        <path d="M140 57 Q116 50 100 42" />
        <path d="M135 58 Q110 56 96 50" />
        <path d="M130 60 Q106 62 94 60" />
        <path d="M128 63 Q104 70 94 70" />

        {/* Left leaves */}
        <ellipse cx="108" cy="30" rx="9" ry="4" transform="rotate(-30 108 30)" />
        <ellipse cx="98"  cy="40" rx="8" ry="3.5" transform="rotate(-45 98 40)" />
        <ellipse cx="93"  cy="52" rx="8" ry="3.5" transform="rotate(-60 93 52)" />
        <ellipse cx="92"  cy="64" rx="8" ry="3" transform="rotate(-80 92 64)" />
        <ellipse cx="108" cy="22" rx="7" ry="3" transform="rotate(-20 108 22)" />
      </g>

      {/* Right branch */}
      <g stroke="#C9A84C" stroke-width="1.2" stroke-linecap="round">
        <path d="M165 60 Q190 52 210 38" />
        <path d="M170 58 Q192 44 208 28" />
        <path d="M175 57 Q198 46 212 34" />
        <path d="M180 57 Q204 50 220 42" />
        <path d="M185 58 Q210 56 224 50" />
        <path d="M190 60 Q214 62 226 60" />
        <path d="M192 63 Q216 70 226 70" />

        {/* Right leaves */}
        <ellipse cx="212" cy="30" rx="9" ry="4" transform="rotate(30 212 30)" />
        <ellipse cx="222" cy="40" rx="8" ry="3.5" transform="rotate(45 222 40)" />
        <ellipse cx="227" cy="52" rx="8" ry="3.5" transform="rotate(60 227 52)" />
        <ellipse cx="228" cy="64" rx="8" ry="3" transform="rotate(80 228 64)" />
        <ellipse cx="212" cy="22" rx="7" ry="3" transform="rotate(20 212 22)" />
      </g>

      {/* Base knot */}
      <path d="M148 68 Q160 74 172 68" stroke="#C9A84C" stroke-width="1.5" stroke-linecap="round" />
      <path d="M152 70 Q160 77 168 70" stroke="#C9A84C" stroke-width="1" stroke-linecap="round" opacity="0.6" />
    </svg>
  );
}
