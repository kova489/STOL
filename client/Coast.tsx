import React from "react";
// Ilustracija splitske rive od vektorskih oblika.
export default function Coast() {
  return (
    <svg viewBox="0 0 740 230" aria-hidden="true" className="coast">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#f8efda" />
          <stop offset="1" stopColor="#f8d7af" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#f9f1e0" />
          <stop offset=".35" stopColor="#f9f1e0" stopOpacity="0" />
        </linearGradient>
        <g id="tree" fill="#204e47">
          <path d="M-1 0L0 -66 2 0Z" />
          <path d="M0 -7 Q-13 -21 0 -81 Q14 -20 0 -7" />
        </g>
        <g id="palm" fill="#163f3d">
          <path d="M-4 0Q-7 -50 2 -95Q-2 -39 3 0Z" />
          {[-85, -55, -22, 13, 51, 85, 110, -115].map((x) => (
            <path
              key={x}
              transform={"translate(1 -93) rotate(" + x + ")"}
              d="M0 0Q-16 -23 3 -39 L0 -27 4 -30 0 -19 4 -20Z"
            />
          ))}
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H740V230H0Z" />
      <circle r="53" cx="327" cy="93" fill="#f2a061" />
      <path
        fill="#d0cdb6"
        d="M0 153 L167 116 205 125 227 120 301 146 356 139 428 109 486 120 599 80 662 94 740 56V180H0Z"
      />
      <path
        fill="#88a69a"
        d="M0 158L109 135 194 147 220 141 279 150 377 148 509 119 589 125 671 102 740 110V184H0Z"
      />
      <path d="M0 159H740V230H0Z" fill="#6ba6a2" />
      {Array.from({ length: 61 }, (_, i) => (
        <path
          key={i}
          d={`M${(i * 67) % 728} ${162 + ((i * 31) % 68)}h${7 + ((i * 19) % 68)}`}
          stroke={i % 3 ? "#a1c9bd" : "#337570"}
          strokeWidth={(i % 3) + 1}
        />
      ))}
      {[36, 27, 22, 32, 14, 9, 13].map((w, i) => (
        <path
          key={i}
          d={`M${326 - w / 2} ${163 + i * 7}h${w}`}
          stroke="#ffe0a2"
          strokeWidth="3"
        />
      ))}
      <g transform="translate(226 174)">
        <path d="M-26 0H23L15 7H-18Z" fill="#154443" />
        <path d="M0 -50V-3H-23Z M3 -38V-3H19Z" fill="#fffdf3" />
      </g>
      <g fill="#174440">
        {Array.from({ length: 13 }, (_, i) => (
          <use
            key={i}
            href="#tree"
            transform={`translate(${400 + i * 29} 160) scale(${0.55 + ((i * 17) % 11) / 16})`}
          />
        ))}
      </g>
      <path fill="#e1ae79" d="M498 155V60H529V155Z" />
      <path fill="#fff0cb" d="M498 62H517V155H498Z" />
      <path d="M494 58L513 15 533 58Z" fill="#ba5836" />
      <path d="M513 15L533 58H518Z" fill="#914632" />
      {[61, 86, 111].map((y) => (
        <g key={y}>
          <path d={`M495 ${y}h37`} stroke="#b37c55" strokeWidth="4" />
          {[501, 510, 521].map((x) => (
            <path
              key={x}
              d={`M${x} ${y + 19}v-11a3 3 0 0 1 6 0v11Z`}
              fill="#375651"
            />
          ))}
        </g>
      ))}
      {[
        [359, 43, 24],
        [395, 50, 37],
        [439, 49, 32],
        [481, 63, 29],
        [533, 59, 46],
        [583, 43, 31],
        [619, 47, 38],
        [662, 58, 27],
        [714, 45, 46],
      ].map(([x, w, h], i) => (
        <g key={x} transform={`translate(${x} ${164 - h})`}>
          <path
            d={`M0 0h${w}v${h}h-${w}Z`}
            fill={["#fbe2b8", "#e3b887", "#f4cca0"][i % 3]}
          />
          <path
            d={`M-4 0L5 -10H${w - 8}L${w + 3} 0Z`}
            fill={i % 2 ? "#b25238" : "#d77348"}
          />
          {[...Array(Math.floor(w / 11))].map((_, k) => (
            <g key={k} fill="#315956">
              <rect x={6 + 11 * k} y={5} width="5" height="9" />
              <rect x={6 + 11 * k} y={h - 10} width="6" height="10" />
            </g>
          ))}
        </g>
      ))}
      <path d="M348 164H740V178L683 176 351 169Z" fill="#214f4a" />
      <path d="M340 162H740" stroke="#fff1ce" strokeWidth="5" />
      <use href="#palm" transform="translate(679 168) scale(1.38)" />
      <use href="#palm" transform="translate(608 164) scale(.91)" />
      <use href="#palm" transform="translate(455 162) scale(.54)" />
      <path d="M494 230 Q613 194 740 193V230Z" fill="#f2c595" />
      {[
        ["375", "53"],
        ["423", "36"],
        ["260", "73"],
      ].map(([x, y]) => (
        <path
          key={x}
          d={`M${x} ${y}q8 -1 13 6q6 -8 15 -7`}
          fill="none"
          stroke="#284742"
          strokeWidth="2"
        />
      ))}
      <rect width="740" height="230" fill="url(#fade)" />
    </svg>
  );
}
