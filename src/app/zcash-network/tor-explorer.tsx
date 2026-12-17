"use client";

import { useEffect, useState } from "react";
import { TOR_EXPLORER } from "@/lib/network/explorers";
import s from "./tor-explorer.module.css";

type Copied = { url: string; ok: boolean } | null;

/** The Tor explorer's full addresses: a visitor checks the whole onion name, then copies it. */
export function TorExplorer() {
  const [copied, setCopied] = useState<Copied>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2_500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied({ url, ok: true });
    } catch {
      setCopied({ url, ok: false });
    }
  }

  return (
    <section id="tor" className={s.tor} aria-labelledby="tor-explorer">
      <div className={s.heading}>
        <h2 id="tor-explorer">{TOR_EXPLORER.name} <span className={s.beta}>Beta</span></h2>
        <p>Over Tor. Open in <a href="https://www.torproject.org/download/" target="_blank" rel="noopener noreferrer">Tor Browser ↗</a></p>
      </div>
      <ul className={s.addresses}>
        {TOR_EXPLORER.addresses.map(({ label, url }) => {
          const state = copied?.url === url ? copied : null;
          return (
            <li key={url}>
              <span className={s.label}>{label}</span>
              <a href={url} target="_blank" rel="noopener noreferrer" className={s.address}>{url}</a>
              <button type="button" className={s.copy} onClick={() => void copy(url)} aria-label={`Copy address: ${label}`}>
                {state ? (state.ok ? "Copied" : "Select it") : "Copy"}
              </button>
            </li>
          );
        })}
      </ul>
      <span className={s.live} role="status">
        {copied ? (copied.ok ? "Address copied" : "Copy failed. Select the address and copy it.") : ""}
      </span>
    </section>
  );
}
