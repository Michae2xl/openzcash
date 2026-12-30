import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDeliveryManager } from "@/components/admin-delivery-manager";

const navigation = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

const rows = [
  {
    id: "access_1",
    nick: "alice",
    deliveryTarget: "alice@example.test",
    inviteStatus: "Opened",
    statusTone: "neutral" as const,
    canSelect: false,
    canReissue: true
  },
  {
    id: "access_2",
    nick: "bob",
    deliveryTarget: "bob.01",
    inviteStatus: "Failed",
    statusTone: "warning" as const,
    canSelect: true,
    canReissue: false
  },
  {
    id: "access_3",
    nick: "carol",
    deliveryTarget: "carol@example.test",
    inviteStatus: "Sent",
    statusTone: "neutral" as const,
    canSelect: false,
    canReissue: true
  }
];

function stubFetch(response: { ok: boolean; status?: number; body: unknown }) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: response.ok,
    status: response.status ?? (response.ok ? 200 : 409),
    json: async () => response.body
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const unconfirmedNewLink = (nick: string) =>
  `Could not confirm the new link for ${nick}. If the invite status now shows Pending, the earlier link no longer works: select the row and resend the invite.`;

beforeEach(() => {
  navigation.refresh.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AdminDeliveryManager", () => {
  it("offers a new link only on rows whose invite was delivered", () => {
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    expect(screen.getByRole("columnheader", { name: "Actions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send new link to alice" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Send new link to carol" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Send new link to bob" })).not.toBeInTheDocument();
  });

  it("sends one voter a new link and says the earlier one stopped working", async () => {
    const fetchMock = stubFetch({ ok: true, body: { sent: 1, failed: 0, skippedMissingDelivery: 0 } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to alice" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/polls/poll_1/invites/send-selected");
    expect(request.method).toBe("POST");
    expect(JSON.parse(request.body)).toEqual({ pollVoterAccessIds: ["access_1"], newLink: true });
    expect(
      screen.getByText("New link sent to alice. The earlier link and the session it opened no longer work.")
    ).toBeInTheDocument();
  });

  it("says so when the new link was not delivered", async () => {
    stubFetch({ ok: true, body: { sent: 0, failed: 1, skippedMissingDelivery: 0 } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to carol" }));

    expect(
      await screen.findByText(
        "The earlier link for carol no longer works, but the new one was not delivered. Select the row and resend the invite."
      )
    ).toBeInTheDocument();
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
  });

  it("explains a refusal in words and changes nothing", async () => {
    stubFetch({ ok: false, body: { error: "NO_INVITE_TO_REISSUE" } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to alice" }));

    expect(
      await screen.findByText(
        "alice cannot get a new link: the voter access is no longer active, or no configured channel reaches this voter."
      )
    ).toBeInTheDocument();
    expect(navigation.refresh).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send new link to alice" })).toBeEnabled();
  });

  it("does not report a plain failure when the server fails after the link may have been replaced", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError("not json");
      }
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to alice" }));

    expect(await screen.findByText(unconfirmedNewLink("alice"))).toBeInTheDocument();
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Send new link to alice" })).toBeEnabled();
  });

  it("treats a server refusal that names its reason as nothing changed, even with a 503", async () => {
    stubFetch({ ok: false, status: 503, body: { error: "ZCASH_NOT_CONFIGURED" } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to alice" }));

    expect(await screen.findByText("ZCASH_NOT_CONFIGURED")).toBeInTheDocument();
    expect(navigation.refresh).not.toHaveBeenCalled();
  });

  it("reloads the rows when the answer to a new link never arrives", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network down")));
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("button", { name: "Send new link to carol" }));

    expect(await screen.findByText(unconfirmedNewLink("carol"))).toBeInTheDocument();
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Send new link to carol" })).toBeEnabled();
  });

  it("holds the other actions while a new link is being sent", async () => {
    let finish: (value: unknown) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise((resolve) => {
        finish = resolve;
      }))
    );
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select bob" }));

    fireEvent.click(screen.getByRole("button", { name: "Send new link to alice" }));

    expect(screen.getByRole("button", { name: "Send new link to alice" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send new link to carol" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Resend invites to selected" })).toBeDisabled();

    finish({ ok: true, json: async () => ({ sent: 1, failed: 0, skippedMissingDelivery: 0 }) });
    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Send new link to carol" })).toBeEnabled();
  });

  it("keeps the resend of pending and failed rows on their current link", async () => {
    const fetchMock = stubFetch({ ok: true, body: { sent: 1, failed: 0, skippedMissingDelivery: 0 } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select bob" }));
    fireEvent.click(screen.getByRole("button", { name: "Resend invites to selected" }));

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ pollVoterAccessIds: ["access_2"] });
    expect(screen.getByText("Sent 1, failed 0, missing delivery 0.")).toBeInTheDocument();
  });

  it("frees every action again when a resend never gets an answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network down")));
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select bob" }));
    fireEvent.click(screen.getByRole("button", { name: "Resend invites to selected" }));

    expect(
      await screen.findByText("Could not confirm the resend. Reload this page to see the invite status.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend invites to selected" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Send new link to alice" })).toBeEnabled();
  });

  it("says in words when none of the selected voters is still active", async () => {
    stubFetch({ ok: false, status: 409, body: { error: "NO_ACTIVE_VOTER_SELECTED" } });
    render(<AdminDeliveryManager pollId="poll_1" rows={rows} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Select bob" }));
    fireEvent.click(screen.getByRole("button", { name: "Resend invites to selected" }));

    expect(
      await screen.findByText("None of the selected voters is still active. Reload this page to see the current list.")
    ).toBeInTheDocument();
    expect(navigation.refresh).not.toHaveBeenCalled();
  });
});
