import { useId } from "react";
import styles from "./treasury.module.css";

/** Decorative safe. Only the ledger status indicates whether the feed is synced. */
export function TreasuryVault() {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;

  return (
    <svg className={styles.vault} viewBox="0 0 184 164" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-shadow`}>
          <stop stopColor="#1c1610" stopOpacity=".32" />
          <stop offset="1" stopColor="#1c1610" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-case`} x2=".25" y2="1">
          <stop stopColor="#73716b" />
          <stop offset=".45" stopColor="#464541" />
          <stop offset="1" stopColor="#242422" />
        </linearGradient>
        <linearGradient id={`${id}-door`} x2=".85" y2="1">
          <stop stopColor="#555551" />
          <stop offset=".55" stopColor="#363633" />
          <stop offset="1" stopColor="#2b2a27" />
        </linearGradient>
        <linearGradient id={`${id}-brass`} x2=".4" y2="1">
          <stop stopColor="#fff2c5" />
          <stop offset=".4" stopColor="#dda348" />
          <stop offset=".7" stopColor="#ffda7e" />
          <stop offset="1" stopColor="#9a631f" />
        </linearGradient>
      </defs>

      <ellipse cx="92" cy="150" rx="90" ry="12" fill={paint("shadow")} />
      <path d="M30 140v10q0 4 4 4h14q4 0 4-4v-10m60 0v10q0 4 4 4h14q4 0 4-4v-10" fill="#252421" />
      <path d="M19 32 40 16q5-4 13-4h101q17 0 17 17v85q0 10-7 16l-20 15Z"
        fill={paint("case")} stroke="#88857c" />
      <path d="m144 33 22-16q5 5 5 12v85q0 10-7 16l-20 15Z" fill="#141411" opacity=".55" />
      <rect x="13" y="28" width="138" height="120" rx="17" fill={paint("case")} stroke="#24231f" />
      <rect x="14" y="29" width="136" height="118" rx="16" stroke="#fff7df" strokeOpacity=".34" />
      <rect x="23" y="38" width="118" height="100" rx="11" fill="#171714" />
      <rect x="26" y="41" width="112" height="94" rx="8" fill={paint("door")} stroke="#797770" />
      <g fill={paint("brass")} stroke="#241f14">
        <rect x="19" y="52" width="10" height="21" rx="3" />
        <rect x="19" y="103" width="10" height="21" rx="3" />
        <rect x="124" y="75" width="7" height="26" rx="3.5" />
      </g>
      <path d="M20 62h8m-8 51h8" stroke="#614319" />

      {/* Recessed combination dial around the official Zcash mark. */}
      <circle cx="80" cy="90" r="37" fill="#191815" />
      <circle cx="80" cy="87" r="36" fill="#24231f" stroke={paint("brass")} strokeWidth="2" />
      <circle cx="80" cy="87" r="31" stroke="#efd397" strokeWidth="4" strokeDasharray="1 5.087" />
      <path d="M76 52h8l-4 6Z" fill="#ffda7e" />
      <circle cx="80" cy="87" r="25" fill="#211e16" stroke={paint("brass")} strokeWidth="2" />
      <svg x="57" y="64" width="46" height="46" viewBox="270 270 540 540">
        <path fill="var(--gold)" fillRule="evenodd" d="m270,540c0-148.9,121.1-270,270-270s270,121.1,270,270-121.1,270-270,270-270-121.1-270-270Zm366.31-125.3v41.09l-114.28,155h114.28v54.5h-73.67v45.16h-45.28v-45.16h-73.67v-41.09l114.16-155h-114.16v-54.5h73.67v-45.28h45.28v45.28h73.67Z" />
      </svg>
    </svg>
  );
}
