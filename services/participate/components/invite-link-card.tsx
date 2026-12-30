import Link from "next/link";
import type { ReactNode } from "react";
import { WorkspaceThemeControl } from "@/components/workspace-theme";

type InviteLinkCardProps = {
  title: string;
  description: string;
  children?: ReactNode;
};

// One card for every state of an invite link, so a link that opens, one that
// was used and one that no longer resolves look like the same place.
export function InviteLinkCard({ title, description, children }: InviteLinkCardProps) {
  return (
    <main className="dao-app dao-auth-page">
      <header className="dao-auth-header">
        <Link className="dao-brand" href="/communities" aria-label="Proposals home">
          <span className="dao-zcash-mark" aria-hidden="true" />
        </Link>
        <WorkspaceThemeControl />
      </header>
      <section className="dao-auth-card" aria-labelledby="invite-title">
        <h1 id="invite-title">{title}</h1>
        <p className="dao-auth-description">{description}</p>
        {children}
      </section>
    </main>
  );
}
