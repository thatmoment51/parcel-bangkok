import test from "node:test";
import assert from "node:assert/strict";
import { study, valid, sample, inset, area, overlap } from "../engine.js";
test("area, winding and metric offset", () => {
  const rect = [
    [0, 0],
    [50, 0],
    [50, 40],
    [0, 40],
  ];
  assert.equal(area(rect), 2000);
  assert.equal(area(inset(rect, 6)[0]), 38 * 28);
  assert.equal(area(inset(rect.reverse(), 6)[0]), 38 * 28);
  assert.equal(
    valid([
      [0, 0],
      [30, 20],
      [10, 20],
      [40, 0],
    ]),
    false,
  );
});
test("access thresholds and height planes", () => {
  for (const w of [4, 9.99, 10, 17.99, 18, 25]) {
    const r = study(sample, 0, w, "Office");
    for (const o of r.options) {
      assert.ok(o.gfa <= r.site * 10 + 0.01);
      if (w < 10) assert.ok(o.height < 23 && o.gfa < 10000);
      if (w < 18) assert.ok(o.gfa <= 30000);
      for (const f of o.floors)
        assert.ok(f.p.every((p) => f.h <= 2 * (w + r.depth(p)) + 0.01));
    }
  }
});
test("narrow frontage prevents tall massing", () => {
  const r = study(
    [
      [0, 0],
      [11, 0],
      [60, 40],
      [0, 65],
    ],
    0,
    22,
    "Condominium",
  );
  assert.ok(r.options.every((o) => o.height < 23));
});
test("tiny plot provides explicit failure", () => {
  const r = study(
    [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ],
    0,
    6,
    "Office",
  );
  assert.ok(
    r.options.every((o) => !o.floors.length && o.checks.some((c) => !c[1])),
  );
});
test("concave plots, both windings and connected floors", () => {
  for (const p of [
    sample,
    sample.slice().reverse(),
    [
      [0, 0],
      [90, 0],
      [90, 40],
      [55, 40],
      [55, 8],
      [35, 8],
      [35, 40],
      [0, 40],
    ],
  ]) {
    for (const use of ["Condominium", "Office"]) {
      const r = study(p, 0, 24, use);
      for (const o of r.options) {
        assert.ok(o.floors.length);
        assert.ok(
          o.checks.every((c) => c[1]),
          JSON.stringify(o.checks),
        );
        assert.equal(
          o.floors.reduce((a, f) => a + area(f.p), 0),
          o.gfa,
        );
        for (const [i, f] of o.floors.entries()) {
          const prev = i ? o.floors[i - 1].p : p;
          assert.ok(
            Math.abs(
              overlap(prev, f.p).reduce((v, q) => v + area(q), 0) - f.size,
            ) < 0.1,
          );
        }
      }
    }
  }
});
