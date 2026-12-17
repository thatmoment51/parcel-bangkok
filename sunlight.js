// Local coordinates use east / south. Approximate solar declination and
// equation of time, local standard meridian 105 E (Thailand, UTC+7).
export function sunVector(day, hour) {
  const rad = Math.PI / 180,
    lat = 13.728 * rad;
  const b = ((360 * (day - 81)) / 364) * rad;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const delta = 23.45 * rad * Math.sin(((360 * (284 + day)) / 365) * rad);
  const angle = rad * 15 * (hour - 12 + (4 * (100.53 - 105) + eot) / 60);
  const east = -Math.cos(delta) * Math.sin(angle);
  const up =
    Math.sin(lat) * Math.sin(delta) +
    Math.cos(lat) * Math.cos(delta) * Math.cos(angle);
  const south =
    Math.sin(lat) * Math.cos(delta) * Math.cos(angle) -
    Math.cos(lat) * Math.sin(delta);
  return [east, up, south];
}
// A ground ray starts outside the lowest plate. All upper plates are
// nested, so it can enter the solid only by crossing a vertical face.
export function blocked([x, y], floors, [east, up, south]) {
  if (up <= 0) return false;
  const dx = east / up,
    dy = south / up;
  let bottom = 0;
  for (const { p, h } of floors) {
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i],
        [bx, by] = p[(i + 1) % p.length];
      const ex = bx - ax,
        ey = by - ay,
        det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-10) continue;
      const z = ((ax - x) * ey - (ay - y) * ex) / det;
      const t = ((ax - x) * dy - (ay - y) * dx) / det;
      if (z >= bottom && z <= h && t >= 0 && t <= 1) return true;
    }
    bottom = h;
  }
  return false;
}
export function exposure(d, day, hour) {
  const sun = sunVector(day, hour);
  const count = Math.max(20, Math.min(160, Math.ceil(d.front * 2)));
  const results = d.options.map((o) => {
    const bands = Array.from({ length: count }, (_, i) =>
      blocked(d.point((d.front * (i + 0.5)) / count, -1), o.floors, sun),
    );
    return {
      bands,
      percent: Math.round((100 * bands.filter(Boolean).length) / count),
    };
  });
  return { sun, results };
}
export function rainfall(area, mm, tank) {
  const volume = (area * Math.max(0, mm)) / 1000;
  return { volume, overflow: Math.max(0, volume - Math.max(0, tank)) };
}
