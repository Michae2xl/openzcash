import "server-only";
import { Q4_QUESTIONS } from "./q4-live";

// Public vote-sdk envelopes, as in scripts/coinholder-activity.py. Decode only
// the fields needed to reconcile commitments, never store raw proof bytes.
type Field = Buffer | number;
export function fields(bytes: Buffer) {
  const result = new Map<number, Field[]>();
  let offset = 0;
  function uint() {
    let value = 0;
    for (let shift = 0; shift <= 49 && offset < bytes.length; shift += 7) {
      const b = bytes[offset++];
      value += (b & 127) * 2 ** shift;
      if (!(b & 128) && Number.isSafeInteger(value)) return value;
    }
    throw new Error("Invalid vote varint");
  }
  let n = 0;
  while (offset < bytes.length) {
    const tag = uint(), id = Math.floor(tag / 8), wire = tag % 8;
    if (!id || ++n > 1024) throw new Error("Invalid vote fields");
    const entries = result.get(id) ?? [];
    if (wire === 0) entries.push(uint());
    else {
      const length = wire === 2 ? uint() : wire === 1 ? 8 : wire === 5 ? 4 : -1;
      if (length < 0 || length > bytes.length - offset) throw new Error("Invalid vote bytes");
      entries.push(bytes.subarray(offset, offset + length));
      offset += length;
    }
    result.set(id, entries);
  }
  return result;
}

function one(msg: ReturnType<typeof fields>, id: number) {
  const values = msg.get(id);
  if (values?.length !== 1) throw new Error("Missing or repeated vote field");
  return values[0];
}
function bytes(field: Field, length?: number) {
  if (!Buffer.isBuffer(field) || (length && field.length !== length)) throw new Error("Invalid vote message");
  return field;
}

/** The tree has both authority and vote leaves. Only inner casts count. */
export function decodeQ4Casts(raw: Buffer, part: number, roundId: string) {
  const tag = raw[0];
  if (![2, 3, 6, 7].includes(tag)) return null;
  const msg = fields(raw.subarray(1));
  const matches = (field: Field) => bytes(field, 32).toString("hex") === roundId;
  const leaf = (field: Field) => bytes(field, 32).toString("base64");
  if (tag === 2) {
    return matches(one(msg, 9)) ? { leaves: [leaf(one(msg, 6))], proposals: [] } : null;
  }

  const batch = tag === 7 ? fields(bytes(one(msg, 2))) : msg;
  const votes = tag === 3 ? [msg] : (batch.get(1) ?? []).map(value => fields(bytes(value)));
  const rounds = votes.map(vote => matches(one(vote, 6)));
  if (tag === 7) rounds.push(matches(one(fields(bytes(one(msg, 1))), 9)));
  if (!rounds.some(Boolean)) return null;
  if (!votes.length || !rounds.every(Boolean)) throw new Error("Mixed ballot batch");

  const proposals = votes.map(vote => {
    const id = one(vote, 4);
    const index = Q4_QUESTIONS.findIndex(q => q.part === part && q.id === id);
    if (index < 0) throw new Error("Unknown Q4 proposal");
    return index + 1;
  });
  // Batches consume all intermediate authority commitments atomically.
  const authorities = votes.map(vote => leaf(one(vote, 2)));
  return {
    leaves: [authorities[authorities.length - 1], ...votes.map(vote => leaf(one(vote, 3)))],
    proposals,
  };
}
