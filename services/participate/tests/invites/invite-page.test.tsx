import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  findUniqueInviteMock,
  updateInviteManyMock,
  updatePollVoterAccessMock,
  readSessionMock,
  writeSessionCookieMock
} = vi.hoisted(() => ({
  findUniqueInviteMock: vi.fn(),
  updateInviteManyMock: vi.fn(),
  updatePollVoterAccessMock: vi.fn(),
  readSessionMock: vi.fn(),
  writeSessionCookieMock: vi.fn()
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((target: string) => {
    throw new Error(`redirect:${target}`);
  }),
  notFound: () => {
    throw new Error("not-found");
  }
}));

vi.mock("@/lib/db", () => ({
  db: {
    pollInvite: {
      findUnique: findUniqueInviteMock,
      updateMany: updateInviteManyMock
    },
    pollVoterAccess: {
      update: updatePollVoterAccessMock
    }
  }
}));

vi.mock("@/lib/auth/session", () => ({
  readSession: readSessionMock,
  writeSessionCookie: writeSessionCookieMock
}));

import InviteNotFound from "@/app/invites/[inviteToken]/not-found";
import InvitePage from "@/app/invites/[inviteToken]/page";

function voterInvite(overrides: Record<string, unknown> = {}) {
  return {
    id: "invite_1",
    pollId: "poll_1",
    poll: { communityId: "community_1" },
    openedAt: null,
    pollVoterAccessId: "access_1",
    pollVoterAccess: {
      id: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      status: "ACTIVE",
      inviteToken: "token_1",
      expiresAt: new Date(Date.now() + 60_000)
    },
    ...overrides
  };
}

function loadPage(inviteToken = "token_1") {
  return InvitePage({ params: Promise.resolve({ inviteToken }) });
}

beforeEach(() => {
  findUniqueInviteMock.mockReset();
  updateInviteManyMock.mockReset();
  updatePollVoterAccessMock.mockReset();
  readSessionMock.mockReset();
  writeSessionCookieMock.mockReset();
  readSessionMock.mockResolvedValue(null);
});

describe("invite page", () => {
  it("asks the voter to confirm and leaves the invite unopened", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());

    const { container } = render(await loadPage());

    expect(screen.getByRole("heading", { level: 1, name: "Open your ballot" })).toBeInTheDocument();
    const form = container.querySelector("form");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/invites/token_1/open");
    expect(screen.getByRole("button", { name: "Open ballot" })).toBeEnabled();
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(updatePollVoterAccessMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("shows no poll or voter details before the invite is opened", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());

    const { container } = render(await loadPage());

    expect(container).not.toHaveTextContent("michae2xl");
    expect(container).not.toHaveTextContent("poll_1");
  });

  it("returns not found for an unknown link and for unassigned legacy history", async () => {
    findUniqueInviteMock.mockResolvedValueOnce(null);
    await expect(loadPage()).rejects.toThrow("not-found");

    findUniqueInviteMock.mockResolvedValueOnce(voterInvite({ poll: { communityId: null } }));
    await expect(loadPage("legacy")).rejects.toThrow("not-found");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
  });

  it("tells the holder of a link that no longer resolves to use the latest invitation", () => {
    render(<InviteNotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "Invitation not found" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "This link may have been replaced. Use the latest invitation you received, or ask the poll organizer."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open ballot" })).not.toBeInTheDocument();
  });

  it("redirects to login with the poll path without mutating invite state", async () => {
    findUniqueInviteMock.mockResolvedValue({
      id: "invite_1",
      pollId: "poll_1",
      poll: { communityId: "community_1" },
      openedAt: null
    });

    await expect(loadPage()).rejects.toThrow("redirect:/login?next=%2Fpolls%2Fpoll_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
  });

  it("says a used link is used and offers no way to open it again", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));

    const { container } = render(await loadPage());

    expect(screen.getByRole("heading", { level: 1, name: "Link already used" })).toBeInTheDocument();
    expect(container).toHaveTextContent("Ask the poll organizer for a new link.");
    expect(container.querySelector("form")).toBeNull();
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("takes the browser that already holds the session straight to the poll", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));
    readSessionMock.mockResolvedValue({
      subjectType: "poll_voter_access",
      pollVoterAccessId: "access_1",
      pollId: "poll_1",
      nick: "michae2xl",
      role: "VOTER_TEMP"
    });

    await expect(loadPage()).rejects.toThrow("redirect:/polls/poll_1");
    expect(updateInviteManyMock).not.toHaveBeenCalled();
    expect(writeSessionCookieMock).not.toHaveBeenCalled();
  });

  it("does not let another voter's session through a used link", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite({ openedAt: new Date() }));
    readSessionMock.mockResolvedValue({
      subjectType: "poll_voter_access",
      pollVoterAccessId: "access_2",
      pollId: "poll_1",
      nick: "someone-else",
      role: "VOTER_TEMP"
    });

    render(await loadPage());

    expect(screen.getByRole("heading", { level: 1, name: "Link already used" })).toBeInTheDocument();
  });

  it("says an invite is no longer valid once the voter access is inactive or expired", async () => {
    findUniqueInviteMock.mockResolvedValue(
      voterInvite({
        pollVoterAccess: {
          id: "access_1",
          pollId: "poll_1",
          nick: "michae2xl",
          status: "ACTIVE",
          inviteToken: "token_1",
          expiresAt: new Date(Date.now() - 1)
        }
      })
    );

    const { container } = render(await loadPage());

    expect(screen.getByRole("heading", { level: 1, name: "Invitation no longer valid" })).toBeInTheDocument();
    expect(container.querySelector("form")).toBeNull();
    expect(updateInviteManyMock).not.toHaveBeenCalled();
  });

  it("keeps a link with unusual characters inside its own form address", async () => {
    findUniqueInviteMock.mockResolvedValue(voterInvite());

    const { container } = render(await loadPage("a/b?c"));

    expect(container.querySelector("form")).toHaveAttribute("action", "/invites/a%2Fb%3Fc/open");
  });
});
