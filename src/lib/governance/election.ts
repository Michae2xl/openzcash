/** ZCAP committee polls close at 20:00 UTC. The database stores the UTC day. */
export const electionDeadline = (day: string) => `${day}T20:00:00Z`;

export const DECEMBER_ELECTION = {
  id: "december-2026",
  announcement: "https://zfnd.org/zcap-poll-now-open-zcg-election-december-2026/",
  opens: "2026-12-03",
  instructions: "ZCAP members vote through the SIV invitation in their email. Check the spam folder if it is missing.",
};
