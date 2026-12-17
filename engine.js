import C from "clipper-lib";
export const sample = [
  [-30, 106],
  [48, 77],
  [32, 42],
  [9, 50],
  [1, 32],
  [-49, 51],
];
export const pairs = (p) => p.map((a, i) => [a, p[(i + 1) % p.length]]);
export const dist = ([x, y], [u, v]) => Math.hypot(u - x, v - y);
const path = (p) =>
  p.map(([x, y]) => ({ X: Math.round(x * 1000), Y: Math.round(y * 1000) }));
const unpack = (p) => p.map(({ X, Y }) => [X / 1000, Y / 1000]);
export const area = (p) => Math.abs(C.Clipper.Area(path(p))) / 1e6;
function sorted(paths) {
  return paths
    .map(unpack)
    .filter((p) => area(p) > 0.01)
    .sort((a, b) => area(b) - area(a));
}
export function inset(p, d) {
  if (!p.length) return [];
  const co = new C.ClipperOffset(5, 30),
    out = [];
  co.AddPath(path(p), C.JoinType.jtMiter, C.EndType.etClosedPolygon);
  co.Execute(out, -1000 * d);
  return sorted(out);
}
export function overlap(a, b) {
  if (!a.length || !b.length) return [];
  const c = new C.Clipper(),
    out = [];
  c.AddPath(path(a), 0, true);
  c.AddPath(path(b), 1, true);
  c.Execute(C.ClipType.ctIntersection, out);
  return sorted(out);
}
export function valid(p) {
  if (p.length < 3 || area(p) < 1) return false;
  const e = pairs(p);
  function side([x, y], [u, v], [i, j]) {
    return (u - x) * (j - y) - (v - y) * (i - x);
  }
  return e.every(
    ([a, b], i) =>
      dist(a, b) > 0.3 &&
      e.every(([c, d], j) => {
        if (
          i === j ||
          Math.abs(i - j) === 1 ||
          Math.abs(i - j) === p.length - 1
        )
          return true;
        if (
          [0, 1].some(
            (k) =>
              Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
              Math.max(c[k], d[k]) < Math.min(a[k], b[k]),
          )
        )
          return true;
        return (
          side(a, b, c) * side(a, b, d) > 0 || side(c, d, a) * side(c, d, b) > 0
        );
      }),
  );
}
export function study(
  plot,
  edge,
  width,
  use,
  extra = 0,
  transit = false,
  heightTarget = Infinity,
) {
  const site = area(plot),
    [a, b] = pairs(plot)[edge],
    front = dist(a, b);
  const ux = (b[0] - a[0]) / front,
    uy = (b[1] - a[1]) / front,
    s = C.Clipper.Orientation(path(plot)) ? 1 : -1;
  const point = (x, y) => [
    a[0] + ux * x - s * uy * y,
    a[1] + uy * x + s * ux * y,
  ];
  const depth = ([x, y]) => s * ((y - a[1]) * ux - (x - a[0]) * uy);
  const high = width >= 10 && front >= 12;
  const res = use === "Condominium",
    step = res ? 3.2 : 3.8,
    open = res ? 0.3 : 0.1;
  const street = width < 10 ? 6 - width / 2 : Math.min(2, width / 10);
  function build(tall) {
    const cap = Math.min(
      site * 10,
      !res && width < 16 && !transit ? 10000 : Infinity,
      !tall ? 9999 : width < 18 ? 30000 : Infinity,
    );
    const gap = tall ? 6 : 3;
    const base = inset(plot, gap);
    const slice = (h) =>
      base
        .flatMap((p) => {
          const y = Math.max(street, h / 2 - width);
          return overlap(p, [
            point(-3000, y),
            point(3000, y),
            point(3000, 3000),
            point(-3000, 3000),
          ]);
        })
        .sort((a, b) => area(b) - area(a));
    const maxDepth = Math.max(0, ...base.flat().map(depth));
    const limit = Math.max(
      0,
      Math.min(tall ? Infinity : 22.99, 2 * (width + maxDepth)),
    );
    const envelope = [];
    for (let i = 1; i * step <= limit + 0.0001; i++) {
      const parts = slice(i * step);
      if (!parts.length) break;
      envelope.push(parts);
    }
    function design(index, repeated = false) {
      const floors = [];
      let gfa = 0,
        foot = 0;
      const max = Math.min(
        envelope.length,
        Math.ceil(cap / 30),
        Math.floor(heightTarget / step),
      );
      const reserve = Math.max(gap, street) + extra;
      const first =
        (extra ? slice(2 * (width + reserve))[0] : envelope[0]?.[0]) || [];
      const budget = Math.min(
        site * (1 - open),
        cap /
          (index
            ? Math.max(
                1,
                Math.min(max, Math.round(((width + gap) * 2) / step) + 3),
              )
            : Math.max(1, Math.min(5, max))),
        area(first) * (index ? 0.61 : 1),
      );
      function shrink(p, target) {
        if (area(p) <= target) return p;
        let l = 0,
          r = 1500,
          best = [];
        for (let i = 0; i < 23; i++) {
          const m = (l + r) / 2,
            q = inset(p, m)[0] || [];
          if (area(q) > target) l = m;
          else {
            best = q;
            r = m;
          }
        }
        return best;
      }
      const start = shrink(first, budget);
      for (let i = 0; i < max; i++) {
        if (repeated) {
          // Use complete copies of A's starting plate, never a partial top floor.
          const size = area(start);
          if (
            size < 30 ||
            (!i && !inset(start, 2).length) ||
            gfa + size > Math.min(cap, (site - size) / 0.03) ||
            start.some((v) => (i + 1) * step > 2 * (width + depth(v)) + 0.005)
          )
            break;
          gfa += size;
          floors.push({ p: start, size, h: (i + 1) * step });
          continue;
        }
        const prev = i ? floors[i - 1].p : start;
        let p =
          envelope[i]
            .flatMap((q) => overlap(prev, q))
            .sort((a, b) => area(b) - area(a))[0] || [];
        if (!index && i && i % 4 === 0) p = inset(p, 1.65)[0] || [];
        if (index && i === 2) p = inset(p, 1.1)[0] || [];
        if (!i) foot = area(p);
        p = shrink(p, Math.min(cap, (site - foot) / 0.03) - gfa);
        const size = area(p);
        if (size < 30 || !inset(p, 2).length) break;
        gfa += size;
        floors.push({ p, size, h: (i + 1) * step });
      }
      const height = floors.length * step,
        space = site - (floors[0]?.size || 0);
      const access = height >= 23 || gfa >= 10000;
      const checks = [
        [
          "Floor area ratio",
          gfa / site <= 10.00001,
          (gfa / site).toFixed(2) + " / 10",
        ],
        [
          "Open space ratio",
          space >= 0.03 * gfa,
          gfa ? ((100 * space) / gfa).toFixed(1) + "% ≥ 3%" : "—",
        ],
        [
          "Unbuilt land",
          space >= open * site - 0.01,
          Math.round((space / site) * 100) +
            "% ≥ " +
            Math.round(open * 100) +
            "%",
        ],
        [
          "Perimeter clearance",
          floors.every(
            (f) =>
              Math.abs(
                area(f.p) -
                  base.reduce(
                    (v, q) =>
                      v + overlap(q, f.p).reduce((t, z) => t + area(z), 0),
                    0,
                  ),
              ) < 0.15,
          ),
          gap + " m",
        ],
        [
          "Street setback",
          floors.every((f) => f.p.every((v) => depth(v) >= street - 0.002)),
          street.toFixed(1) + " m",
        ],
        [
          "Height plane",
          floors.every((f) =>
            f.p.every((v) => f.h <= 2 * (width + depth(v)) + 0.005),
          ),
          "2 × distance",
        ],
        [
          "Road / frontage",
          !access || (front >= 12 && width >= (gfa > 30000 ? 18 : 10)),
          access ? (gfa > 30000 ? 18 : 10) + " m / 12 m" : "Low-rise",
        ],
        ["Usable plate", !!floors.length, "≥ 30 m²"],
      ];
      if (!res)
        checks.push([
          "Office use",
          gfa <= 10000 || width >= 16 || transit,
          width >= 16
            ? "Road ≥ 16 m"
            : transit
              ? "Transit ≤ 500 m"
              : "≤ 10,000 m²",
        ]);
      if (extra)
        checks.push([
          "Pedestrian reserve",
          !!floors.length &&
            floors[0].p.every((v) => depth(v) >= reserve - 0.002),
          extra + " m extra",
        ]);
      // Keep rows aligned for comparison without claiming a non-existent
      // building passed checks on the empty set of floor plates.
      if (!floors.length) {
        for (const check of checks) {
          if (check[0] === "Usable plate") continue;
          check[1] = null;
          check[2] = "Not assessed";
        }
      }
      return { floors, gfa, height, space, checks };
    }
    return {
      site,
      front,
      step,
      gap,
      street,
      cap,
      envelope,
      limit,
      options: [design(0), design(1)],
      reference: design(0, true),
      width,
      base,
      depth,
      point,
      open,
    };
  }
  const result = build(high);
  return high && result.options.every((o) => o.height < 23 && o.gfa < 10000)
    ? build(false)
    : result;
}

// Each preview uses the same selected level. Aggregate budgets constrain a
// stack of plates, not an individual point in the geometric envelope.
export function inspectRules(d, plot, count, stage) {
  const floorArea = (parts) => parts.reduce((a, p) => a + area(p), 0);
  const front = overlap(plot, [
    d.point(-3000, d.street),
    d.point(3000, d.street),
    d.point(3000, 3000),
    d.point(-3000, 3000),
  ]);
  const n = Math.min(count, d.envelope.length);
  const slices = d.envelope.slice(0, n);
  const ground = floorArea(slices[0] || []);
  const maxFoot = d.site * (1 - d.open);
  const osrCap = (d.site - ground) / 0.03;
  const limit = Math.min(d.cap, osrCap);
  let sum = 0;
  const flags = slices.map((parts) => {
    sum += floorArea(parts);
    return ground > maxFoot + 0.01 || sum > limit + 0.01;
  });
  const previews = { site: [plot], street: front, clear: d.envelope[0] || [] };
  const layers = previews[stage]
    ? Array.from({ length: n }, () => previews[stage])
    : slices;
  return {
    layers,
    flags: stage === "budget" ? flags : [],
    sum,
    ground,
    maxFoot,
    osrCap,
    limit,
    frontArea: floorArea(front),
    top: floorArea(slices.at(-1) || []),
  };
}

// Grid aligned to geographic axes. A gap after each bank keeps access aisles.
// Require the complete module inside the inset, including concave corners.
export function roofPlan(outline, solar = true) {
  const core = inset(outline, 2)[0] || [];
  const panels = [];
  if (!solar || !core.length) return panels;
  const xs = core.map((p) => p[0]),
    ys = core.map((p) => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys);
  const endX = Math.max(...xs),
    endY = Math.max(...ys);
  for (let i = 0; ; i++) {
    const y = y0 + i * 1.3 + Math.floor(i / 4) * 1.5;
    if (y + 1.1 > endY) break;
    for (let j = 0; ; j++) {
      const x = x0 + j * 2.2 + Math.floor(j / 6) * 1.5;
      if (x + 2 > endX || x - x0 > (endX - x0) * 0.55) break;
      const p = [
        [x, y],
        [x + 2, y],
        [x + 2, y + 1.1],
        [x, y + 1.1],
      ];
      if (
        Math.abs(overlap(core, p).reduce((a, q) => a + area(q), 0) - 2.2) <
        0.0001
      )
        panels.push(p);
      if (panels.length >= 500) return panels;
    }
  }
  return panels;
}
