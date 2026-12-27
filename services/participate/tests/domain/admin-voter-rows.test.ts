import { describe, expect, it } from "vitest";
import {
  buildAdminTurnout,
  buildAdminVoterRows
} from "@/lib/domain/admin-voter-rows";

describe("buildAdminVoterRows", () => {
  it("masks completed voter status before results are released", () => {
    const [row] = buildAdminVoterRows(
      [
        {
          id: "access_1",
          nick: "michae2xl",
          email: "voter@example.test",
          invites: [{ status: "SENT" }],
          assignments: [{ ticket: { status: "VOTED" } }]
        }
      ],
      { resultsVisible: false }
    );

    expect(row.inviteStatus).toBe("Sent");
    expect(row.statusTone).toBe("neutral");
    expect(row.canSelect).toBe(false);
  });

  it("reveals completed voter status after results are released", () => {
    const [row] = buildAdminVoterRows(
      [
        {
          id: "access_1",
          nick: "michae2xl",
          email: "voter@example.test",
          invites: [{ status: "SENT" }],
          assignments: [{ ticket: { status: "VOTED" } }]
        }
      ],
      { resultsVisible: true }
    );

    expect(row.inviteStatus).toBe("Vote received");
    expect(row.statusTone).toBe("success");
    expect(row.canSelect).toBe(false);
  });

  it("keeps failed delivery rows selectable without using vote completion", () => {
    const [row] = buildAdminVoterRows(
      [
        {
          id: "access_1",
          nick: "alice",
          email: "alice@example.com",
          invites: [{ status: "FAILED" }],
          assignments: [{ ticket: { status: "VOTED" } }]
        }
      ],
      { resultsVisible: false }
    );

    expect(row.inviteStatus).toBe("Failed");
    expect(row.statusTone).toBe("warning");
    expect(row.canSelect).toBe(true);
  });

  it("offers a new link once an invite was delivered, without using vote completion", () => {
    const rows = buildAdminVoterRows(
      [
        { id: "access_1", nick: "alice", invites: [{ status: "SENT" }], assignments: [] },
        { id: "access_2", nick: "bob", invites: [{ status: "OPENED" }], assignments: [{ ticket: { status: "ISSUED" } }] },
        { id: "access_3", nick: "carol", invites: [{ status: "OPENED" }], assignments: [{ ticket: { status: "VOTED" } }] }
      ],
      { resultsVisible: false }
    );

    expect(rows.map((row) => row.canReissue)).toEqual([true, true, true]);
    expect(rows.map((row) => row.canSelect)).toEqual([false, false, false]);
  });

  it("offers no new link before the first delivery or after results are released", () => {
    const undelivered = buildAdminVoterRows(
      [
        { id: "access_1", nick: "alice", invites: [], assignments: [] },
        { id: "access_2", nick: "bob", invites: [{ status: "PENDING" }], assignments: [] },
        { id: "access_3", nick: "carol", invites: [{ status: "FAILED" }], assignments: [] }
      ],
      { resultsVisible: false }
    );
    const released = buildAdminVoterRows(
      [
        { id: "access_1", nick: "alice", invites: [{ status: "SENT" }], assignments: [] },
        { id: "access_2", nick: "bob", invites: [{ status: "OPENED" }], assignments: [{ ticket: { status: "VOTED" } }] }
      ],
      { resultsVisible: true }
    );

    expect(undelivered.map((row) => row.canReissue)).toEqual([false, false, false]);
    expect(released.map((row) => row.canReissue)).toEqual([false, false]);
  });
});

describe("buildAdminTurnout", () => {
  it("returns aggregate vote count and turnout percentage", () => {
    const turnout = buildAdminTurnout([
      {
        assignments: [{ ticket: { status: "VOTED" } }]
      },
      {
        assignments: [{ ticket: { status: "ISSUED" } }]
      }
    ]);

    expect(turnout).toEqual({
      completed: 1,
      total: 2,
      percent: 50,
      label: "1/2 received (50%)"
    });
  });
});
