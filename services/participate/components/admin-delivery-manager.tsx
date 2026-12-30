"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

type DeliveryRow = {
  id: string;
  nick: string;
  deliveryTarget: string;
  inviteStatus: string;
  statusTone: "neutral" | "success" | "warning";
  canSelect: boolean;
  canReissue: boolean;
};

type DeliveryResponse = {
  sent?: number;
  failed?: number;
  skippedMissingDelivery?: number;
  error?: string;
} | null;

function newLinkRefusal(nick: string, code?: string) {
  if (code === "NO_INVITE_TO_REISSUE") {
    return `${nick} cannot get a new link: the voter access is no longer active, or no configured channel reaches this voter.`;
  }

  return code ?? "Failed to send a new link";
}

function resendRefusal(code?: string) {
  if (code === "NO_ACTIVE_VOTER_SELECTED") {
    return "None of the selected voters is still active. Reload this page to see the current list.";
  }

  return code ?? "Failed to resend invites";
}

// The server names its reason whenever it refuses before replacing a link. A
// server error without one may have come after the link was already replaced.
function mayHaveReplacedLink(status: number, code?: string) {
  return status >= 500 && !code;
}

function unconfirmedNewLink(nick: string) {
  return `Could not confirm the new link for ${nick}. If the invite status now shows Pending, the earlier link no longer works: select the row and resend the invite.`;
}

export function AdminDeliveryManager({
  pollId,
  rows
}: {
  pollId: string;
  rows: DeliveryRow[];
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [reissuingId, setReissuingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const selectableRows = useMemo(() => rows.filter((row) => row.canSelect), [rows]);
  const isBusy = isSending || reissuingId !== null;

  function toggleRow(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );
  }

  async function handleResend() {
    setIsSending(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/admin/polls/${pollId}/invites/send-selected`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ pollVoterAccessIds: selectedIds })
      });
      const json = (await response.json().catch(() => null)) as DeliveryResponse;

      if (!response.ok) {
        setError(resendRefusal(json?.error));
        return;
      }

      setNotice(
        `Sent ${json?.sent ?? 0}, failed ${json?.failed ?? 0}, missing delivery ${json?.skippedMissingDelivery ?? 0}.`
      );
      setSelectedIds([]);
      router.refresh();
    } catch {
      setError("Could not confirm the resend. Reload this page to see the invite status.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleNewLink(row: DeliveryRow) {
    setReissuingId(row.id);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/admin/polls/${pollId}/invites/send-selected`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({ pollVoterAccessIds: [row.id], newLink: true })
      });
      const json = (await response.json().catch(() => null)) as DeliveryResponse;

      if (!response.ok) {
        if (mayHaveReplacedLink(response.status, json?.error)) {
          setError(unconfirmedNewLink(row.nick));
          router.refresh();
          return;
        }

        setError(newLinkRefusal(row.nick, json?.error));
        return;
      }

      if ((json?.sent ?? 0) > 0) {
        setNotice(
          `New link sent to ${row.nick}. The earlier link and the session it opened no longer work.`
        );
      } else {
        setError(
          `The earlier link for ${row.nick} no longer works, but the new one was not delivered. Select the row and resend the invite.`
        );
      }

      router.refresh();
    } catch {
      setError(unconfirmedNewLink(row.nick));
      router.refresh();
    } finally {
      setReissuingId(null);
    }
  }

  return (
    <div className="editorial-stack">
      <section className="editorial-module">
        <div className="editorial-section-head">
          <div>
            <p className="section-label">Delivery</p>
            <h3>Select rows before resending</h3>
          </div>
          <button
            type="button"
            className="button-link button-link-primary"
            disabled={isBusy || selectedIds.length === 0}
            onClick={() => void handleResend()}
          >
            {isSending ? "Resending..." : "Resend invites to selected"}
          </button>
        </div>
        <p className="muted-text">
          New voters added after opening stay pending until you select them here and
          resend the invite. Send new link replaces a delivered link and ends the
          session it opened; the ticket and any locked answer stay the same.
        </p>
        {notice ? <p className="muted-text">{notice}</p> : null}
        {error ? <p className="error-notice">{error}</p> : null}
      </section>

      <div className="editorial-table-wrap">
        <table className="editorial-table">
          <thead>
            <tr>
              <th className="editorial-table-check">Select</th>
              <th>Nick</th>
              <th>Delivery ID</th>
              <th>Invite status</th>
              <th className="editorial-table-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="editorial-table-check">
                  {row.canSelect ? (
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.nick}`}
                      checked={selectedIds.includes(row.id)}
                      onChange={() => toggleRow(row.id)}
                    />
                  ) : (
                    <span className="muted-text">-</span>
                  )}
                </td>
                <td>{row.nick}</td>
                <td>{row.deliveryTarget}</td>
                <td>
                  <span className={`status-pill status-pill--${row.statusTone}`}>
                    {row.inviteStatus}
                  </span>
                </td>
                <td className="editorial-table-actions">
                  {row.canReissue ? (
                    <button
                      type="button"
                      className="secondary-button editorial-inline-button"
                      aria-label={`Send new link to ${row.nick}`}
                      disabled={isBusy}
                      onClick={() => void handleNewLink(row)}
                    >
                      {reissuingId === row.id ? "Sending..." : "Send new link"}
                    </button>
                  ) : (
                    <span className="muted-text">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!selectableRows.length ? (
        <p className="muted-text">No pending or failed rows need a resend right now.</p>
      ) : null}
    </div>
  );
}
