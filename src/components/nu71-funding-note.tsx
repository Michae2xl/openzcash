import type { ReactNode } from "react";
import Link from "next/link";
import { NU71_RESULT } from "@/lib/governance/open-decisions";

export function Nu71FundingNote({ children }: { children: ReactNode }) {
  return (
    <aside className="mb-5 text-sm leading-relaxed text-stone-600" aria-label="NU7.1 funding decision">
      <strong>NU7.1 · Activation pending. </strong>{children}{" "}
      <Link className="underline" href="/governance?view=now">Poll results</Link>
      {" · "}<a className="underline" href={NU71_RESULT.lockboxDraft.href}>Draft ZIP</a>
    </aside>
  );
}
