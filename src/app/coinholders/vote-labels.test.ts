import { describe, expect, it } from "vitest";
import { fitBarLabels, placeVoteLabels } from "./vote-labels";

describe("Vote labels", () => {
  it("keeps the option name centered whenever it fits, including after a resize", () => {
    const labels = [{ center: 12, size: 34 }, { center: 90, size: 42 }, { center: 196, size: 34 }];
    expect(placeVoteLabels(200, labels, 4)).toEqual([
      { offset: 5, lane: 0 }, { offset: 0, lane: 0 }, { offset: -13, lane: 0 },
    ]);
    expect(placeVoteLabels(400, labels.map(l => ({ ...l, center: l.center + 80 })), 4))
      .toEqual(labels.map(() => ({ offset: 0, lane: 0 })));
  });

  it("separates adjacent option names even when several collapse onto one edge", () => {
    const labels = [0.01, 0.03, 0.07, 0.11].map(center => ({ center, size: 39 }));
    const positions = placeVoteLabels(250, labels, 4);
    expect(positions.map(p => p.lane)).toEqual([0, 1, 2, 3]);
    positions.forEach(({ offset }, i) => expect(labels[i].center + offset).toBeCloseTo(19.5));
  });
});

describe("Percentages inside a vote bar", () => {
  it.each([140, 208, 320, 740])("fits multiple tiny neighboring shares within %d pixels", width => {
    for (const centers of [[0.1, 0.2, 0.3, width / 2], [width / 2, width - 0.3, width - 0.2, width - 0.1]]) {
      const labels = centers.map(center => ({ center, size: 42 }));
      const { offsets, scale } = fitBarLabels(width, labels);
      expect(scale).toBeGreaterThan(0);
      if (width >= 208) expect(scale).toBe(1);
      let end = 0;
      labels.forEach(({ center, size }, i) => {
        const x = center + offsets[i];
        expect(x - size * scale / 2).toBeGreaterThan(end);
        end = x + size * scale / 2;
        expect(end).toBeLessThan(width);
      });
    }
  });
});
