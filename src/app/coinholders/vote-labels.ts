type Label = { center: number; size: number };

/** Keep the percentages on one line inside the bar. Reserve room from the
 * right, then push crowded labels away from the left edge and each other. */
export function fitBarLabels(width: number, labels: Label[]) {
  const gap = 2;
  const room = Math.max(0, width - gap * (labels.length + 1));
  const required = labels.reduce((sum, label) => sum + label.size, 0);
  const scale = required > room ? room / required : 1;
  const centers = labels.map(label => label.center);
  let right = width - gap;
  for (let i = labels.length - 1; i >= 0; i--) {
    const half = labels[i].size * scale / 2;
    centers[i] = Math.min(centers[i], right - half);
    right = centers[i] - half - gap;
  }
  let left = gap;
  const offsets = labels.map(({ center, size }, i) => {
    const half = size * scale / 2;
    const x = Math.max(centers[i], left + half);
    left = x + half + gap;
    return x - center;
  });
  return { offsets, scale };
}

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
