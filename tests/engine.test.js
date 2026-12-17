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
import { blocked, exposure, sunVector, rainfall } from "../sunlight.js";
test("shadow rays hit walls only within floor height", () => {
  const floors = [
    {
      p: [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      h: 10,
    },
  ];
  assert.ok(blocked([5, -5], floors, [0, 1, 1]));
  assert.ok(!blocked([5, -11], floors, [0, 1, 1]));
  assert.ok(!blocked([5, -1], floors, [0, 1, -1]));
  assert.ok(!blocked([12, -1], floors, [0, 1, 1]));
  assert.ok(sunVector(172, 12)[2] < 0);
  assert.ok(sunVector(355, 12)[2] > 0);
  assert.ok(sunVector(172, 10)[0] > 0);
  assert.ok(sunVector(172, 15)[0] < 0);
});
test("rainfall mass balance", () => {
  assert.deepEqual(rainfall(1000, 50, 40), { volume: 50, overflow: 10 });
  assert.deepEqual(rainfall(1000, 50, 51), { volume: 50, overflow: 0 });
  assert.deepEqual(rainfall(1000, 0, 0), { volume: 0, overflow: 0 });
});
test("reserve preserves street and fire clearances", () => {
  for (const width of [4, 10, 24]) {
    const r = study(sample, 0, width, "Condominium", 3);
    for (const o of r.options) {
      assert.ok(o.floors.length);
      assert.ok(
        o.checks.every((c) => c[1]),
        JSON.stringify(o.checks),
      );
      assert.ok(
        o.floors.every((f) =>
          f.p.every((p) => r.depth(p) >= Math.max(r.gap, r.street) + 3 - 0.002),
        ),
      );
    }
    const shade = exposure(r, 172, 13);
    assert.ok(shade.results.every((x) => x.percent >= 0 && x.percent <= 100));
  }
});
import { roofPlan } from "../engine.js";
test("roof modules fit within two metre margin on an L roof", () => {
  const p = [
    [0, 0],
    [50, 0],
    [50, 15],
    [18, 15],
    [18, 40],
    [0, 40],
  ];
  const panels = roofPlan(p);
  assert.ok(panels.length > 1);
  assert.equal(roofPlan(p, false).length, 0);
  assert.equal(roofPlan([]).length, 0);
  for (const panel of panels)
    assert.ok(Math.abs(area(overlap(inset(p, 2)[0], panel)[0]) - 2.2) < 0.001);
});
test("office threshold requires confirmed rail exception on 10–16 m roads", () => {
  for (const width of [10, 12, 15.99]) {
    const standard = study(sample, 0, width, "Office");
    assert.ok(standard.options.every((o) => o.gfa <= 10000));
    assert.ok(
      study(sample, 0, width, "Office", 0, true).options.every(
        (o) => o.gfa > 10000,
      ),
    );
  }
  assert.ok(study(sample, 0, 16, "Office").options.every((o) => o.gfa > 10000));
  assert.ok(
    study(sample, 0, 9, "Office", 0, true).options.every((o) => o.gfa < 10000),
  );
});
test("stress 72 rotated irregular site and road combinations", () => {
  for (let i = 0; i < 72; i++) {
    const n = 5 + (i % 8);
    const p = Array.from({ length: n }, (_, j) => {
      const a = (2 * Math.PI * j) / n + i * 0.19,
        r = 25 + ((j * 17 + i * 13) % 51);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    assert.ok(valid(p));
    const d = study(
      p,
      i % n,
      [4, 9, 10, 15, 16, 24][i % 6],
      i % 2 ? "Office" : "Condominium",
      i % 3 === 0 ? 3 : 0,
    );
    for (const o of d.options) {
      assert.ok(o.gfa <= d.cap + 0.01);
      assert.ok(o.space >= d.open * d.site - 0.01);
      assert.ok(o.space >= 0.03 * o.gfa - 0.01);
      assert.ok(
        o.floors.every((f) =>
          f.p.every(
            (v) =>
              f.h <= 2 * (d.depth(v) + [4, 9, 10, 15, 16, 24][i % 6]) + 0.01,
          ),
        ),
      );
    }
  }
});
import { facilities, weather } from "../facilities.js";
test("roof allocations and room budget agree with massing", () => {
  for (const width of [5, 12, 24])
    for (const o of study(sample, 0, width, "Condominium").options) {
      const plan = facilities(o, { pool: true, parking: true, solar: true });
      const sum =
        plan.core +
        plan.lobby +
        plan.services +
        plan.community +
        plan.garage +
        plan.available;
      assert.ok(Math.abs(sum - o.gfa) < 0.001);
      if (plan.swim) {
        assert.ok(
          plan.panels.every((p) => overlap(p, plan.swim.deck).length === 0),
        );
        assert.ok(
          Math.abs(
            area(overlap(o.floors.at(-1).p, plan.swim.deck)[0]) -
              area(plan.swim.deck),
          ) < 0.01,
        );
      }
    }
});
test("projected area uses floor widths and respects height target", () => {
  const o = study(sample, 0, 24, "Condominium", 0, false, 45).options[0];
  assert.ok(o.height <= 45);
  const rect = {
    height: 3,
    floors: [
      {
        p: [
          [0, 0],
          [40, 0],
          [40, 15],
          [0, 15],
        ],
        h: 3,
      },
    ],
  };
  assert.equal(weather(rect, {}, 0).profile, 120);
  assert.ok(Math.abs(weather(rect, {}, 90).profile - 45) < 0.001);
  assert.equal(
    weather(rect, { swim: { length: 20, width: 6 } }, 0).waterTonnes,
    144,
  );
});
import { floorsFor, yieldFor } from "../interior.js";
test("interior bays stay inside the plate and never overlap", () => {
  for (const use of ["Office", "Condominium"])
    for (const o of study(sample, 0, 24, use).options) {
      const plan = facilities(o, { parking: true, office: use === "Office" });
      const floors = floorsFor(o, plan);
      assert.equal(floors[0].count + floors[1].count, 0);
      assert.ok(floors[2].count > 0);
      for (const f of floors) {
        const bays = f.cells.filter((c) => c.entry);
        assert.equal(f.count, bays.length);
        if (!f.core) assert.equal(f.count, 0);
        assert.ok(f.net <= f.size);
        for (const [i, c] of f.cells.entries()) {
          const covered = overlap(c.shape, f.outline).reduce(
            (sum, p) => sum + area(p),
            0,
          );
          assert.ok(Math.abs(covered - c.area) < 0.05);
          for (const other of f.cells.slice(i + 1))
            assert.ok(
              !overlap(c.shape, other.shape).length,
              c.label + " overlaps " + other.label,
            );
        }
      }
      const totals = yieldFor(floors, plan, 2, 0.5);
      assert.ok(totals.net <= plan.available);
      assert.equal(totals.shortfall, Math.max(0, totals.demand - plan.cars));
    }
});
test("reference repeats a complete plate within the same budgets and height plane", () => {
  for (const width of [5, 10, 16, 24])
    for (const extra of [0, 3])
      for (const use of ["Office", "Condominium"]) {
        const d = study(sample, 0, width, use, extra);
        const r = d.reference;
        assert.ok(r.floors.length > 0);
        assert.ok(
          r.checks.every((c) => c[1]),
          JSON.stringify(r.checks),
        );
        assert.ok(r.floors.every((f) => f.size === r.floors[0].size));
        assert.ok(r.gfa <= d.cap + 0.01);
        assert.ok(Math.abs(r.space - d.options[0].space) < 0.01);
      }
});
import { inspectRules } from "../engine.js";
test("rule previews use the same height, width, stack and footprint limits", () => {
  for (const w of [6, 12, 24]) {
    const d = study(sample, 0, w, "Condominium");
    const n = d.envelope.length;
    const preview = inspectRules(d, sample, n, "budget");
    assert.ok(
      preview.frontArea <= d.site &&
        preview.ground <= preview.frontArea &&
        preview.top <= preview.ground,
    );
    assert.equal(preview.flags.length, n);
    assert.ok(preview.flags.includes(true));
    assert.equal(
      preview.sum,
      d.envelope.reduce(
        (sum, parts) => sum + parts.reduce((a, p) => a + area(p), 0),
        0,
      ),
    );
    for (const stage of ["site", "street", "clear", "height"])
      assert.equal(inspectRules(d, sample, 2, stage).layers.length, 2);
  }
});
