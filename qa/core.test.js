import test from "node:test";
import assert from "node:assert/strict";
import { convert, readLine, csv } from "../web/meter.js";
test("ideal divider, sensor midpoint and signed response", () => {
  assert.equal(convert(0, 511.5), 12.5);
  assert.equal(convert(1, 511.5), 0);
  assert(convert(1, 500) < 0);
  assert.equal(convert(2, 511.5), 10000);
  for (const n of [0, 1023, null, NaN, -5]) assert.equal(convert(2, n), null);
  assert.equal(convert(1, 980), null);
});
test("reject corrupt frames and mask rail hits", () => {
  assert.deepEqual(readLine("VQ1,1050,4802,345,2\r"), [105, null, 34.5]);
  for (const s of [
    "VQ1,1050,99999,0,0",
    "VQ1,3,4,5,9",
    "1,2,3",
    "VQ1,1,2,3,0=",
  ])
    assert.equal(readLine(s), null);
});
test("CSV states source, units and overload", () =>
  assert.match(
    csv([{ time: "2026", code: null, value: null }], 1, "serial"),
    /serial,2026,current,,overrange,A/,
  ));
