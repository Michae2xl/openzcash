import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { NETWORK_EXPLORERS, TOR_EXPLORER, transactionExplorers } from "./explorers";

const TXID = "3ad07a5e214b44da6c6fb6a5f4018ce1f18ed84e09ade768596f29c238993281";

describe("transaction pages of the listed explorers", () => {
  it("links a transaction on each of the listed explorers, in the order of the list", () => {
    const links = transactionExplorers(TXID);
    expect(links.map(({ id, href }) => [id, href])).toEqual([
      ["zecblock", `https://zecblock.com/tx/${TXID}`],
      ["shieldedscan", `https://shieldedscan.xyz/tx/${TXID}`],
      ["zcashinfo", `https://zcashinfo.com/tx/${TXID}`],
      ["zscan", `https://zscan.cash/tx/${TXID}`],
    ]);
    // Name, domain and logo come from the same list the Zcash Network page shows.
    for (const link of links) {
      const listed = NETWORK_EXPLORERS.find(({ id }) => id === link.id);
      expect(link).toMatchObject({
        name: listed?.name,
        domain: listed?.domain,
        logo: listed?.logo,
      });
    }
  });

  it("keeps every transaction page on the explorer's own domain, over https", () => {
    let checked = 0;
    for (const explorer of NETWORK_EXPLORERS) {
      if (!("transactionUrl" in explorer)) continue;
      checked += 1;
      const url = new URL(explorer.transactionUrl);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe(explorer.domain);
      expect(explorer.transactionUrl.endsWith("/")).toBe(true);
    }
    expect(checked).toBe(NETWORK_EXPLORERS.length);
  });

  it("builds no link for anything that is not a transaction id", () => {
    for (const value of [
      "",
      "3ad07a",
      TXID.toUpperCase(),
      `${TXID}/../x`,
      `${TXID}?next=https://example.com`,
      "g".repeat(64),
    ]) {
      expect(transactionExplorers(value)).toEqual([]);
    }
  });
});

describe("the Tor explorer's addresses", () => {
  const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
  const decode = (name: string) => {
    const bits = [...name].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
    return Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  };

  it("carry one valid v3 onion name, so a mistyped character fails here", () => {
    const names = TOR_EXPLORER.addresses.map(({ url }) => new URL(url).hostname.split(".").at(-2)!);
    expect(new Set(names).size).toBe(1);
    const raw = decode(names[0]);
    expect(raw).toHaveLength(35);
    const checksum = createHash("sha3-256")
      .update(Buffer.concat([Buffer.from(".onion checksum"), raw.subarray(0, 32), Buffer.from([3])]))
      .digest().subarray(0, 2);
    expect(raw.subarray(32, 34)).toEqual(checksum);
    expect(raw[34]).toBe(3);
  });

  it("stay out of the list ordinary browsers open", () => {
    expect(JSON.stringify(NETWORK_EXPLORERS)).not.toContain(".onion");
  });
});
