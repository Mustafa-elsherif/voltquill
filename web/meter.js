export const units = ["V", "A", "Ω"];
export function readLine(line) {
  const match = /^VQ1,(\d{1,5}),(\d{1,5}),(\d{1,5}),([0-7])\r?$/.exec(line);
  if (!match) return null;
  const [a, b, c, flags] = match.slice(1).map(Number);
  if (Math.max(a, b, c) > 10230) return null;
  return [a, b, c].map((sum, i) => (flags & (1 << i) ? null : sum / 10));
}
export function convert(index, code) {
  if (!Number.isFinite(code) || code <= 0 || code >= 1023) return null;
  const pin = (5 * code) / 1023;
  const value = [pin * 5, (pin - 2.5) / 0.185, (10000 * (5 - pin)) / pin][
    index
  ];
  if (index === 1 && Math.abs(value) > 5) return null;
  return value;
}
export function simulated(i, t, center) {
  const ripple = [22, 7, 32][i] * Math.sin(t / 4) + 4 * Math.sin(t * 1.7);
  return Math.round(center + ripple);
}
export function csv(rows, i, source) {
  return [
    "source,time_utc,mode,mean_adc,value,unit",
    ...rows.map(({ time, code, value }) =>
      [
        source,
        time,
        ["voltage", "current", "resistance"][i],
        code ?? "",
        value ?? "overrange",
        units[i],
      ].join(","),
    ),
  ].join("\r\n");
}
