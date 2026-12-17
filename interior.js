import { area, dist, pairs, overlap, inset } from "./engine.js";
const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const bounds = (p) => {
  const x = p.map((a) => a[0]),
    y = p.map((a) => a[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
const inside = (p, q) =>
  Math.abs(overlap(p, q).reduce((a, b) => a + area(b), 0) - area(q)) < 0.005;
// All plates use the same coordinate system and vertically aligned core.
// Test the smallest plate first because floor outlines are nested.
function frame(floors) {
  const p = floors[0].p;
  const [a, b] = pairs(p).sort(([a, b], [c, d]) => dist(c, d) - dist(a, b))[0];
  let r = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (Math.cos(r) < 0) r += Math.PI;
  const c = Math.cos(r),
    s = Math.sin(r);
  const rotated = ([x, y]) => [x * c + y * s, y * c - x * s];
  for (let i = floors.length - 1; i >= 0; i--) {
    const ring = floors[i].p.map(rotated);
    const [l, t, h, k] = bounds(ring);
    if (h - l < 14 || k - t < 5) continue;
    for (const dy of [0.5, 0.25, 0.75, 0.1, 0.9])
      for (const dx of [0.5, 0.25, 0.75, 0.1, 0.9]) {
        const x = l + 7 + dx * (h - l - 14),
          y = t + 2.5 + dy * (k - t - 5);
        if (!inside(ring, rect(x - 7, y - 2.5, 14, 5))) continue;
        return {
          last: i,
          local: (v) => {
            const [u, w] = rotated(v);
            return [u - x, w - y];
          },
          world: ([u, w]) => [
            (u + x) * c - (w + y) * s,
            (u + x) * s + (w + y) * c,
          ],
        };
      }
  }
  return {
    last: -1,
    local: rotated,
    world: ([u, w]) => [u * c - w * s, u * s + w * c],
  };
}
export const palette = {
  studio: "#95cabe",
  suite: "#efb576",
  office: "#98bfdc",
  stair: "#d67a58",
  lift: "#48658d",
  hall: "#fff5d7",
  lobby: "#9ccec3",
  gym: "#c8acd9",
  service: "#a3b0b7",
  parking: "#94b1c0",
};
export function floorsFor(o, plan, bay = 6) {
  if (!o.floors.length) return [];
  const axes = frame(o.floors);
  const cache = new Map();
  return o.floors.map(({ p, size, h }, index) => {
    const type = !index
      ? "Arrival"
      : index === 1 && plan.garage
        ? "Parking"
        : plan.office
          ? "Office"
          : "Homes";
    const key = type + JSON.stringify(p);
    if (cache.has(key)) return { ...cache.get(key), h, index };
    const outline = p.map(axes.local),
      [l, t, r, b] = bounds(outline),
      cells = [];
    const result = {
      index,
      h,
      type,
      size,
      outline,
      cells,
      count: 0,
      net: 0,
      core: index <= axes.last,
    };
    if (!result.core) return result;
    function add(shape, kind, label) {
      const cell = {
        shape,
        points: shape.map(axes.world),
        kind,
        label,
        area: area(shape),
      };
      cells.push(cell);
      return cell;
    }
    // Access spine between two stair bays, with lift and service shafts.
    add(rect(-7, -2.5, 3, 5), "stair", "S1");
    add(rect(4, -2.5, 3, 5), "stair", "S2");
    add(rect(-4, -2.5, 2.8, 3), "lift", "Lift");
    add(rect(-4, 0.5, 2.8, 2), "hall", "");
    add(rect(1.2, -2.5, 2.8, 3), "service", "MEP");
    add(rect(1.2, 0.5, 2.8, 2), "hall", "");
    for (const c of cells) {
      if (c.kind === "hall") continue;
      const sign = c.shape[0][0] < 0 ? -1 : 1;
      c.opening =
        c.kind === "stair"
          ? [
              [4 * sign, 0.9],
              [4 * sign, 2.1],
            ]
          : [
              [1.9 * sign, 0.5],
              [3.1 * sign, 0.5],
            ];
      c.gap = c.opening.map(axes.world);
    }
    const spine = overlap(outline, rect(-1.2, t - 1, 2.4, b - t + 2)).find(
      (q) => {
        const [x, y, u, v] = bounds(q);
        return y < 0 && v > 0 && x <= 0 && u >= 0;
      },
    );
    if (!spine) return result;
    add(spine, "hall", "");
    const [, north, , south] = bounds(spine);
    // Place each transverse passage close to its exterior wall. The
    // centre spine provides a continuous connection back to the core.
    for (const side of [-1, 1]) {
      const reach = side < 0 ? -l : r;
      for (const sign of [-1, 1]) {
        const end = sign > 0 ? b : -t;
        const edge = sign > 0 ? south : -north;
        const station = Math.min(edge - 1, Math.max(3.55, end - 10.5));
        if (station < 3.5) continue;
        const y = sign * station,
          start = 1.2;
        const x = side < 0 ? -reach - 1 : start;
        if (reach <= start) continue;
        const strip = overlap(
          outline,
          rect(x, y - 1, reach - start + 1, 2),
        ).find((q) =>
          side < 0
            ? bounds(q)[2] >= -start - 0.002
            : bounds(q)[0] <= start + 0.002,
        );
        if (!strip) continue;
        add(strip, "hall", "");
        const far = side < 0 ? -bounds(strip)[0] : bounds(strip)[2];
        const depth = Math.min(13, end - station - 1);
        const width = type === "Parking" ? 8 : bay;
        for (let offset = 1.2; offset < far - 0.5; offset += width) {
          if (depth < 2.5) continue;
          const x0 = side < 0 ? -offset - width : offset;
          const y0 = sign > 0 ? y + 1 : y - 1 - depth;
          const cell = overlap(outline, rect(x0, y0, width, depth))[0];
          if (!cell || area(cell) < 12) continue;
          const [left, top, right, bottom] = bounds(cell);
          if (sign > 0 ? top > y + 1.005 : bottom < y - 1.005) continue;
          if (type === "Parking") {
            add(cell, "parking", "P");
            continue;
          }
          if (type === "Arrival") {
            const name = cells.filter(
              (c) =>
                ["lobby", "service", "gym"].includes(c.kind) &&
                c.label !== "MEP",
            ).length;
            if (name < 6)
              add(
                cell,
                ["lobby", "lobby", "service", "service", "gym", "gym"][name],
                [
                  "Lobby",
                  "Entry",
                  "WC",
                  "Plant",
                  plan.office ? "Meet" : "Gym",
                  "Lounge",
                ][name],
              );
            continue;
          }
          // A counted bay must meet the passage, have usable depth, and have
          // an exterior boundary. The rest remains grey, outside the yield.
          const touches = pairs(cell).some(([a, b]) =>
            pairs(outline).some(([u, v]) => {
              const d = dist(u, v);
              const off = (w) =>
                Math.abs(
                  (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]),
                ) / d;
              return dist(a, b) > 1.5 && off(a) < 0.003 && off(b) < 0.003;
            }),
          );
          if (!touches || area(cell) < 28 || !inset(cell, 1.8).length) continue;
          const access = [
            [side * (offset + 0.7), y + sign],
            [side * (offset + 1.9), y + sign],
          ];
          if (
            ![strip, cell].every((shape) =>
              pairs(shape).some(([a, b]) =>
                access.every(
                  (v) => Math.abs(dist(a, v) + dist(v, b) - dist(a, b)) < 0.003,
                ),
              ),
            )
          )
            continue;
          const kind = plan.office
            ? "office"
            : area(cell) < 45
              ? "studio"
              : "suite";
          const unit = add(cell, kind, String(++result.count));
          unit.door = access;
          unit.sign = sign;
          unit.side = side;
          unit.entry = access.map(axes.world);
          result.net += unit.area * 0.9;
        }
      }
    }
    // Side wings use the part of the facade between transverse passages.
    // Only connect a return corridor if its entire rectangle is inside.
    if (type === "Homes" || type === "Office") {
      for (const side of [-1, 1]) {
        const horizontal = cells.filter(
          (c) =>
            c.kind === "hall" &&
            area(c.shape) > 10 &&
            c.shape.every(([x]) => side * x >= 1.19),
        );
        if (horizontal.length !== 2) continue;
        const [upper, lower] = horizontal
          .map((c) => bounds(c.shape))
          .sort((a, b) => a[1] - b[1]);
        const minY = upper[3],
          maxY = lower[1],
          n = Math.floor((maxY - minY) / bay);
        if (!n) continue;
        const limit = side > 0 ? r : -l;
        const boundary = Math.min(
          side > 0 ? upper[2] : -upper[0],
          side > 0 ? lower[2] : -lower[0],
        );
        const line = Math.min(limit - 9, boundary - 0.4);
        if (line < 9.2 || limit - line > 14) continue;
        const link = rect(side > 0 ? line - 2 : -line, minY, 2, maxY - minY);
        if (
          !inside(outline, link) ||
          cells.some((c) => overlap(c.shape, link).length)
        )
          continue;
        const width = (maxY - minY) / n;
        const previous = result.count;
        for (let j = 0; j < n; j++) {
          const y = minY + j * width;
          const q = overlap(
            outline,
            rect(side > 0 ? line : -limit, y, limit - line, width),
          )[0];
          if (!q || area(q) < 28 || !inset(q, 1.8).length) continue;
          const entry = [
            [line * side, y + 0.7],
            [line * side, y + 1.9],
          ];
          if (
            !pairs(q).some(([a, b]) =>
              entry.every(
                (v) => Math.abs(dist(a, v) + dist(v, b) - dist(a, b)) < 0.003,
              ),
            )
          )
            continue;
          const unit = add(
            q,
            plan.office ? "office" : area(q) < 45 ? "studio" : "suite",
            String(++result.count),
          );
          unit.door = entry;
          unit.entry = entry.map(axes.world);
          unit.side = 1;
          unit.sign = side;
          unit.swap = true;
          result.net += unit.area * 0.9;
        }
        if (previous !== result.count) add(link, "hall", "");
      }
    }
    cache.set(key, result);
    return result;
  });
}
export function yieldFor(levels, plan, people, rate) {
  const count = levels.reduce((n, f) => n + f.count, 0);
  const net = levels.reduce((n, f) => n + f.net, 0);
  const occupants = plan.office
    ? Math.floor(net / people)
    : Math.round(count * people);
  const demand = Math.ceil((plan.office ? occupants : count) * rate);
  return {
    count,
    net,
    occupants,
    demand,
    parking: plan.cars,
    shortfall: Math.max(0, demand - plan.cars),
    unserved: levels.filter((f) => !f.core).length,
  };
}
function poly(shape, c, attr = "") {
  return (
    '<polygon points="' +
    shape.join(" ") +
    '" fill="' +
    c +
    '" stroke="#354744" stroke-width=".13" ' +
    attr +
    "/>"
  );
}
function label(x, y, text, color = "#213e36", size = 1.2) {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    size +
    '" text-anchor="middle" dominant-baseline="middle" fill="' +
    color +
    '">' +
    text +
    "</text>"
  );
}
export function drawing(f) {
  const [l, t, r, b] = bounds(f.outline);
  const pad = Math.max(2, (r - l) / 24);
  let s = poly(f.outline, "#e6e6df");
  for (const [i, c] of f.cells.entries()) {
    const [left, top, right, bottom] = bounds(c.shape);
    const x = (left + right) / 2,
      y = (top + bottom) / 2;
    s += poly(
      c.shape,
      palette[c.kind],
      c.door
        ? 'data-unit="' +
            i +
            '" tabindex="0" role="button" aria-label="Inspect bay ' +
            c.label +
            '"'
        : "",
    );
    if (c.kind === "stair") {
      for (let j = 0; j < 11; j++)
        s +=
          '<path stroke="#884733" stroke-width=".075" d="M' +
          left +
          " " +
          (top + 0.3 + j * 0.43) +
          'h3"/>';
    }
    if (c.door || c.opening) {
      s +=
        '<polyline points="' +
        (c.door || c.opening).join(" ") +
        '" stroke="#fff5d7" stroke-width=".29" pointer-events="none"/>';
    }
    if (c.label && right - left > 1.7 && bottom - top > 1.2)
      s += label(
        x,
        y,
        c.label,
        ["lift", "stair"].includes(c.kind) ? "white" : "#153831",
        Math.min(1.35, ((right - left) * 1.35) / c.label.length),
      );
  }
  return (
    '<svg viewBox="' +
    [l - pad, t - pad, r - l + 2 * pad, b - t + 2 * pad].join(" ") +
    '" aria-label="Schematic floor plan">' +
    s +
    "</svg>"
  );
}
export function inspect(c, office) {
  if (c.swap)
    c = {
      ...c,
      shape: c.shape.map(([x, y]) => [y, x]),
      door: c.door.map(([x, y]) => [y, x]),
    };
  const [l, t, r, b] = bounds(c.shape),
    w = r - l,
    h = b - t;
  const x = c.side > 0 ? r - 2 : l,
    y = c.sign === 1 ? t : b - 2.4;
  const wet = overlap(c.shape, rect(x, y, 2, 2.4))[0];
  const bed = overlap(
    c.shape,
    rect(x === l ? l : r - 3.1, c.sign === 1 ? b - 3 : t, 3.1, 3),
  )[0];
  const fits = (p) => p && inset(p, 0.8).length;
  const room = (p, color, name) => {
    const [l, t, r, b] = bounds(p);
    const bed =
      name === "Bedroom" && inside(p, rect(l + 0.22, t + 0.2, 1.6, 2.05));
    const symbol = bed
      ? '<g fill="#fffaf1" stroke="#58786d" stroke-width=".035"><rect x="' +
        (l + 0.22) +
        '" y="' +
        (t + 0.2) +
        '" rx=".09" width="1.6" height="2.05"/><rect x="' +
        (l + 0.32) +
        '" y="' +
        (t + 0.29) +
        '" width=".65" height=".32" rx=".07"/><rect x="' +
        (l + 1.04) +
        '" y="' +
        (t + 0.29) +
        '" width=".65" height=".32" rx=".07"/><rect x="' +
        (l + 0.22) +
        '" y="' +
        (t + 0.72) +
        '" width="1.6" height="1.4" fill="#7aa995"/></g>'
      : "";
    return (
      poly(p, color) +
      symbol +
      label((l + r) / 2, bed ? b - 0.34 : (t + b) / 2, name, "#25423b", 0.36)
    );
  };
  const bathroom = fits(wet) && area(wet) > 4.3,
    bedroom = fits(bed) && area(bed) > 8 && h >= 7;
  const compact = office
    ? "Open desks"
    : bedroom
      ? "Living + kitchen"
      : "Studio + kitchen";
  return (
    "<h2>" +
    (office ? "Office bay " : "Home ") +
    c.label +
    "</h2><p>" +
    c.area.toFixed(1) +
    " m² gross · " +
    (c.area * 0.9).toFixed(1) +
    ' m² indicative net</p><svg class="unitSketch" viewBox="' +
    [l - 0.6, t - 0.6, w + 1.2, h + 1.2].join(" ") +
    '">' +
    poly(c.shape, "#f1dfbb") +
    (bathroom ? room(wet, "#aed5e3", office ? "Store" : "Bath") : "") +
    (bedroom ? room(bed, "#abceba", office ? "Meeting" : "Bedroom") : "") +
    label(
      (l + r) / 2,
      (t + b) / 2,
      compact,
      "#493b2d",
      Math.min(0.43, w / 23),
    ) +
    '<polyline points="' +
    c.door.join(" ") +
    '" stroke="#139964" stroke-width=".26"/></svg><p>Green marks the proposed entry. Room blocks illustrate one possible arrangement. ' +
    (!bathroom && !office ? "Bathroom placement unresolved. " : "") +
    "Check partitions, doors, drainage, light, ventilation and access before relying on this layout.</p>"
  );
}
