type Label = { center: number; size: number };

/** Names below the bar may wrap to separate lines. Counts stay centered. */
export function placeVoteLabels(width: number, labels: Label[], gap: number) {
  const items = labels.map(({ center, size }) => {
    const half = size / 2;
    const x = Math.max(half, Math.min(center, width - half));
    return { center, half, x };
  });
  // Give close neighbours equal room when they can stay near their anchors.
  // Edge labels are clamped to the plot. Crowded pairs get separate lines.
  for (let i = 1; i < items.length; i++) {
    const a = items[i - 1], b = items[i];
    const overlap = a.x + a.half + gap - (b.x - b.half);
    if (overlap <= 0 || overlap > b.center - a.center) continue;
    a.x = Math.max(a.half, a.x - overlap / 2);
    b.x = Math.min(width - b.half, b.x + overlap / 2);
  }
  const ends: number[] = [];
  return items.map(({ center, half, x }) => {
    let lane = 0;
    while (ends[lane] > x - half - gap + 0.01) lane++;
    ends[lane] = x + half;
    return { offset: x - center, lane };
  });
}
