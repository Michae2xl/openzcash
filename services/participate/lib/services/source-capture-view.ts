import { createHash } from "node:crypto";
import { z } from "zod";
import { verifyArchivePackage, decodeFile } from "@/lib/archive/format";
import { sourceCaptureSummary, verifySourceProposal } from "@/lib/archive/source-proposals";

type SourceCaptureRevision = { packageJson: string; manifestHash: string };

async function computeSourceCaptureView(revision: SourceCaptureRevision) {
  const bundle = JSON.parse(revision.packageJson);
  const kind = JSON.parse(bundle.manifest).kind;
  if (kind === "NATIVE_PROPOSAL") {
    const checked = await verifyArchivePackage(bundle, revision.manifestHash);
    const file = checked.bundle.files.find(file => file.path === "application.json");
    if (!file) throw new Error("NATIVE_APPLICATION_MISSING");
    const application = z.object({ applicant: z.string(), requestedAmountUsd: z.string(), submittedAt: z.string().datetime(),
      publication: z.enum(["PILOT_DEMO", "COMMUNITY_PUBLICATION"]) }).parse(JSON.parse(new TextDecoder().decode(decodeFile(file))));
    return { application };
  }
  if (kind !== "SOURCE_PROPOSAL") return;
  // The board needs only the latest status; full source evidence loads with its selected revision.
  return sourceCaptureSummary(await verifySourceProposal(bundle, revision.manifestHash));
}

type SourceCaptureView = NonNullable<Awaited<ReturnType<typeof computeSourceCaptureView>>>;

const SOURCE_CAPTURE_CACHE_MAX = 500;
const SOURCE_CAPTURE_CACHE_TTL_MS = 10 * 60_000;
const sourceCaptureCache = new Map<string, { packageDigest: string; value: SourceCaptureView; expiresAt: number }>();

export async function sourceCaptureView(revision?: SourceCaptureRevision) {
  if (!revision) return {};
  // A manifest commits to the expected files. A hit must also match the package we verified.
  const packageDigest = createHash("sha256").update(revision.packageJson).digest("hex");
  const cached = sourceCaptureCache.get(revision.manifestHash);
  if (cached && cached.expiresAt > Date.now() && cached.packageDigest === packageDigest) return cached.value;

  const value = await computeSourceCaptureView(revision);
  if (!value) return {};
  sourceCaptureCache.delete(revision.manifestHash);
  if (sourceCaptureCache.size >= SOURCE_CAPTURE_CACHE_MAX) {
    const oldest = sourceCaptureCache.keys().next().value;
    if (oldest !== undefined) sourceCaptureCache.delete(oldest);
  }
  sourceCaptureCache.set(revision.manifestHash, { packageDigest, value, expiresAt: Date.now() + SOURCE_CAPTURE_CACHE_TTL_MS });
  return value;
}
