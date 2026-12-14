import type { ReactNode } from "react";
import Link from "next/link";
import { NU71_RESULT, NU8 } from "@/lib/governance/open-decisions";

export function Nu71FundingNote({ children }: { children: ReactNode }) {
  return (
    <aside className="mb-5 text-sm leading-relaxed text-stone-600" aria-label="NU7.1 funding decision">
      <strong>NU8 · Mainnet block {NU8.mainnetBlock}. </strong>{children}{" "}
      <Link className="underline" href="/governance?view=now#nu8">NU8 and NU7.1 results</Link>
      {" · "}<a className="underline" href={NU71_RESULT.lockboxDraft.href}>ZIP 1018 draft</a>
    </aside>
  );
}
