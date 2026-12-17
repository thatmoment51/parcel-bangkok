import { area, inset, overlap, pairs, dist, roofPlan } from "./engine.js";
function poolFit(roof) {
  const zones = inset(roof, 1.5);
  for (const [length, width] of [
    [20, 6],
    [12, 5],
    [8, 4],
  ])
    for (const zone of zones) {
      const L = length + 4,
        W = width + 4;
      if (area(zone) < L * W) continue;
      const [a, b] = pairs(zone).sort(
        ([p, q], [u, v]) => dist(u, v) - dist(p, q),
      )[0];
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const r of [angle, angle + Math.PI / 2, 0, Math.PI / 2]) {
        const c = Math.cos(r),
          s = Math.sin(r);
        const xs = zone.map(([x, y]) => x * c + y * s),
          ys = zone.map(([x, y]) => -x * s + y * c);
        const left = Math.min(...xs),
          right = Math.max(...xs),
          top = Math.min(...ys),
          bottom = Math.max(...ys);
        if (right - left < L || bottom - top < W) continue;
        for (let i = 0; i <= 6; i++)
          for (let j = 0; j <= 6; j++) {
            const x = left + L / 2 + (right - left - L) * (0.05 + i * 0.15),
              y = top + W / 2 + (bottom - top - W) * (0.05 + j * 0.15);
            const point = (u, v) => [
              (x + u) * c - (y + v) * s,
              (x + u) * s + (y + v) * c,
            ];
            const box = (w, h) => [
              point(-w / 2, -h / 2),
              point(w / 2, -h / 2),
              point(w / 2, h / 2),
              point(-w / 2, h / 2),
            ];
            const deck = box(L, W);
            const actual = overlap(deck, zone).reduce(
              (sum, p) => sum + area(p),
              0,
            );
            if (Math.abs(actual - area(deck)) < 0.001)
              return {
                deck,
                water: box(length, width),
                length,
                width,
                lanes: [-1, 1].map((k) => [
                  point(-length / 2 + 0.3, (k * width) / 6),
                  point(length / 2 - 0.3, (k * width) / 6),
                ]),
              };
          }
      }
    }
  return null;
}
export function facilities(o, { pool, solar, parking, office }) {
  const roof = o.floors.at(-1)?.p || [];
  const swim = pool ? poolFit(roof) : null;
  const exclusion = swim ? inset(swim.deck, -0.8)[0] : null;
  const panels = roofPlan(roof, solar).filter(
    (p) => !exclusion || !overlap(p, exclusion).length,
  );
  // A budget per floor rather than a claim that rooms or vehicle paths fit.
  const plates = o.floors.map((f) => f.size);
  const core = plates.map((a) => Math.min(a, Math.max(55, a * 0.18)));
  const free = plates.map((a, i) => a - core[i]);
  const ground = free[0] || 0;
  const lobby = Math.min(ground, 85),
    services = Math.min(ground - lobby, 95 + (swim ? 25 : 0));
  const community = Math.min(ground - lobby - services, office ? 140 : 180);
  const garage = parking ? free[1] || 0 : 0;
  const available = Math.max(
    0,
    o.gfa -
      core.reduce((s, v) => s + v, 0) -
      lobby -
      services -
      community -
      garage,
  );
  return {
    panels,
    swim,
    room: office ? "Meeting rooms + pantry" : "Gym + residents’ lounge",
    office,
    core: core.reduce((s, v) => s + v, 0),
    small: plates.some((a) => a < 55),
    lobby,
    services,
    community,
    garage,
    cars: Math.floor(garage / 32),
    available,
  };
}
export function planMarkup(o, plan) {
  const { swim, panels } = plan;
  const roof = o.floors.at(-1)?.p;
  if (!roof) return "<p>No usable floor plate.</p>";
  const xs = roof.map((p) => p[0]),
    ys = roof.map((p) => p[1]);
  const bbox = [
    Math.min(...xs) - 3,
    Math.min(...ys) - 3,
    Math.max(...xs) - Math.min(...xs) + 6,
    Math.max(...ys) - Math.min(...ys) + 6,
  ];
  const poly = (p, c) =>
    '<polygon fill="' + c + '" points="' + p.join(" ") + '"/>';
  return (
    '<svg class="roofSketch" aria-label="Rooftop plan" viewBox="' +
    bbox.join(" ") +
    '">' +
    poly(roof, "#99ba89") +
    panels.map((p) => poly(p, "#264965")).join("") +
    (swim
      ? poly(swim.deck, "#ecd3a1") +
        poly(swim.water, "#0caabb") +
        swim.lanes
          .map(
            (line) =>
              '<polyline points="' +
              line.join(" ") +
              '" stroke="white" stroke-width=".09"/>',
          )
          .join("")
      : "") +
    "</svg>"
  );
}

export function weather(o, plan, bearing) {
  const angle = (bearing * Math.PI) / 180;
  function extent(p, r) {
    const values = p.map(([x, y]) => x * Math.cos(r) + y * Math.sin(r));
    return Math.max(...values) - Math.min(...values);
  }
  let profile = 0,
    previous = 0;
  for (const f of o.floors) {
    profile += extent(f.p, angle) * (f.h - previous);
    previous = f.h;
  }
  const base = o.floors[0]?.p || [];
  const breadth = base.length
    ? Math.min(
        ...pairs(base).map(([a, b]) =>
          extent(base, Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2),
        ),
      )
    : 0;
  return {
    bearing,
    profile,
    breadth,
    ratio: breadth ? o.height / breadth : 0,
    waterTonnes: plan.swim ? plan.swim.width * plan.swim.length * 1.2 : 0,
  };
}
export function bufferPlan(o, d) {
  const p = o.floors[0]?.p;
  if (!p) return "";
  const depths = p.map(d.depth),
    cut =
      Math.min(...depths) + (Math.max(...depths) - Math.min(...depths)) * 0.32;
  const near = overlap(p, [
    d.point(-2000, -2000),
    d.point(2000, -2000),
    d.point(2000, cut),
    d.point(-2000, cut),
  ]);
  const x = p.map((a) => a[0]),
    y = p.map((a) => a[1]);
  const box = [
    Math.min(...x) - 2,
    Math.min(...y) - 2,
    Math.max(...x) - Math.min(...x) + 4,
    Math.max(...y) - Math.min(...y) + 4,
  ];
  return (
    '<svg class="roofSketch" viewBox="' +
    box.join(" ") +
    '" aria-label="Illustrative street buffer"><polygon points="' +
    p.join(" ") +
    '" fill="#77af98"/>' +
    near
      .map((q) => '<polygon fill="#e8ae65" points="' + q.join(" ") + '"/>')
      .join("") +
    "</svg>"
  );
}
