"use client";

import { useEffect, useRef, useState } from "react";

// A plain form, so the invite opens without scripts. The script only holds a
// repeated submission: a second POST would find the invite already spent
// before the first response had set the session.
export function InviteOpenForm({ action }: { action: string }) {
  const submitted = useRef(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function restoreFromHistory(event: PageTransitionEvent) {
      if (event.persisted) {
        submitted.current = false;
        setPending(false);
      }
    }

    window.addEventListener("pageshow", restoreFromHistory);

    return () => window.removeEventListener("pageshow", restoreFromHistory);
  }, []);

  return (
    <form
      className="dao-auth-form"
      method="post"
      action={action}
      aria-busy={pending}
      onSubmit={(event) => {
        if (submitted.current) {
          event.preventDefault();
          return;
        }

        submitted.current = true;
        setPending(true);
      }}
    >
      <button className="dao-auth-submit" type="submit" disabled={pending}>
        {pending ? "Opening..." : "Open ballot"}
      </button>
    </form>
  );
}
