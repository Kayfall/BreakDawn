// Keep the usual upper-third line until the last screen. For short endings,
// aim inside the last passage so it activates before the scroll limit.
// The line moves continuously so intervening paragraphs each get a turn.
export function breakdownLine(
  start: number,
  height: number,
  remaining: number,
  last: Pick<DOMRect, "top" | "height">,
) {
  const line = start + height / 3;
  const distance = Math.max(0, remaining);
  const finalTop = last.top - distance;
  const target = finalTop + Math.min(last.height, height / 6);
  const progress = Math.max(0, 1 - distance / height);
  return line + Math.max(0, target - line) * progress;
}
