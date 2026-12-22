import { getTreasurySummary } from "@/lib/zcash/treasury-summary";

export const dynamic = "force-dynamic";

/** The same cached, formatted public figures used to render the shell. */
export async function GET() {
  const data = await getTreasurySummary();
  const available = data && (data.operating || data.lockbox || data.devLegal || data.nsm);
  return Response.json(available ? data : null, {
    status: available ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
