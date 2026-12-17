"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./coinholders.module.css";

/** Room kept beside the selected tab when it is scrolled into view. */
const EDGE_PX = 24;

/**
 * The round tabs. Where they scroll sideways (phones), the selected tab is
 * scrolled into view on load and on every round change, and an edge fades
 * wherever more tabs wait. Only the strip scrolls, never the page.
 */
export function RoundTabsNav({
  current,
  children,
}: {
  current: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const edges = () => {
      const max = nav.scrollWidth - nav.clientWidth;
      nav.toggleAttribute("data-more-start", nav.scrollLeft > 1);
      nav.toggleAttribute("data-more-end", nav.scrollLeft < max - 1);
    };
    // Only reposition on navigation, focus or resize. Manual swipes must stay put.
    const reveal = () => {
      const tab = nav.querySelector<HTMLElement>("a:focus") ??
        nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (tab && nav.scrollWidth > nav.clientWidth) {
        const box = nav.getBoundingClientRect();
        const at = tab.getBoundingClientRect();
        const room = Math.max(0, Math.min(EDGE_PX, (box.width - at.width) / 2));
        if (at.left < box.left + room) nav.scrollLeft += at.left - box.left - room;
        else if (at.right > box.right - room) nav.scrollLeft += at.right - box.right + room;
      }
      edges();
    };
    reveal();
    nav.addEventListener("scroll", edges, { passive: true });
    nav.addEventListener("focusin", reveal);
    const resize = new ResizeObserver(reveal);
    resize.observe(nav);
    return () => {
      nav.removeEventListener("focusin", reveal);
      nav.removeEventListener("scroll", edges);
      resize.disconnect();
    };
  }, [current]);

  return (
    <nav ref={ref} className={styles.tabs} aria-label="Rounds">
      {children}
    </nav>
  );
}
