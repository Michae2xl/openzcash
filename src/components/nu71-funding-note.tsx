import type { ReactNode } from "react";
import Link from "next/link";
import { NU71_RESULT } from "@/lib/governance/open-decisions";

export function Nu71FundingNote({ children }: { children: ReactNode }) {
  return (
    <aside className="mb-5 text-sm leading-relaxed text-stone-600" aria-label="NU7.1 funding decision">
      <strong>ZIP 1018 · Mainnet activation pending. </strong>{children}{" "}
      <Link className="underline" href="/governance?view=now">NU7.1 poll results</Link>
      {" · "}<a className="underline" href={NU71_RESULT.lockboxDraft.href}>ZIP 1018 draft</a>
    </aside>
  );
}
