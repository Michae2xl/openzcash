import { InviteLinkCard } from "@/components/invite-link-card";

// A replaced link no longer resolves, so its holder lands here like anyone
// with an unknown link. Nothing on this page depends on the link.
export default function InviteNotFound() {
  return (
    <InviteLinkCard
      title="Invitation not found"
      description="This link may have been replaced. Use the latest invitation you received, or ask the poll organizer."
    />
  );
}
