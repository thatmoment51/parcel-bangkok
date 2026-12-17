import { study, sample, pairs, dist, valid } from "./engine";
import { viewer } from "./scene";
import data from "./site.json";
const $ = (id) => document.getElementById(id),
  on = (id, f) => ($(id).onclick = f);
let plot = sample.slice(),
  edge = 0,
  choice = 0,
  mode = "model",
  d,
  world;
const num = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 0 });
const m = (x) => Number(x.toFixed(1)) + " m";
const map = $("map"),
  hint = $("hint");
let center = [0, 65],
  span = innerWidth < 831 ? 220 : 180,
  draft = null,
  history = [],
  drag;
const road = (k) => (k === "primary" ? 11 : k === "secondary" ? 8 : 4);
const basemap = data
  .map(([k, n, h, p]) =>
    k === "building"
      ? '<polygon points="' +
        p.join(" ") +
        '" fill="#d2d4cf" stroke="#c5c8c2" stroke-width=".25"/>'
      : '<polyline points="' +
        p.join(" ") +
        '" stroke="white" fill="none" stroke-width="' +
        road(k) +
        '"/>',
  )
  .join("");
map.innerHTML = basemap + '<g id="overlay"></g>';
function unit() {
  return span / Math.min(map.clientWidth, map.clientHeight);
}
function mapDraw() {
  const u = unit(),
    w = map.clientWidth * u,
    h = map.clientHeight * u;
  map.setAttribute(
    "viewBox",
    [center[0] - w / 2, center[1] - h / 2, w, h].join(" "),
  );
  const pts = draft || plot;
  let html = "";
  const seen = new Set();
  for (const [k, n, , p] of data) {
    if (k === "building" || !n || seen.has(n)) continue;
    for (let j = 1; j < p.length; j++) {
      const [x, y] = p[j - 1],
        [a, b] = p[j],
        xx = (x + a) / 2,
        yy = (y + b) / 2;
      if (
        Math.abs(xx - center[0]) > w * 0.45 ||
        Math.abs(yy - center[1]) > h * 0.44 ||
        dist(p[j - 1], p[j]) < n.length * 5 * u
      )
        continue;
      let angle = (Math.atan2(b - y, a - x) * 180) / Math.PI;
      if (Math.abs(angle) > 90) angle += 180;
      html +=
        '<text transform="translate(' +
        xx +
        " " +
        yy +
        ") rotate(" +
        angle +
        ')" text-anchor="middle" fill="#65706e" font-size="' +
        12 * u +
        '">' +
        n.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</text>";
      seen.add(n);
      break;
    }
  }
  html +=
    "<" +
    (draft ? "polyline" : "polygon") +
    ' points="' +
    pts.join(" ") +
    '" fill="#19956d26" stroke="#087453" stroke-width="' +
    u * 2 +
    '"/>';
  if (!draft) {
    for (const p of d.envelope[0] || [])
      html +=
        '<polygon points="' +
        p.join(" ") +
        '" stroke="#277c6b" stroke-dasharray="' +
        u * 5 +
        '" stroke-width="' +
        u +
        '" fill="#2c876b33"/>';
    const footprint = d.options[choice].floors[0]?.p;
    if (footprint)
      html +=
        '<polygon fill="#19584e66" points="' + footprint.join(" ") + '"/>';
    const [a, b] = pairs(plot)[edge];
    html +=
      '<polyline points="' +
      a +
      " " +
      b +
      '" stroke="#ed762e" stroke-width="' +
      u * 6 +
      '"/>';
    for (const [i, [a, b]] of pairs(plot).entries()) {
      const x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2;
      html +=
        '<text x="' +
        x +
        '" y="' +
        (y - 9 * u) +
        '" text-anchor="middle" font-size="' +
        12 * u +
        '" stroke="white" stroke-width="' +
        3 * u +
        '" paint-order="stroke">' +
        (i + 1) +
        " · " +
        m(dist(a, b)) +
        '</text><circle data-mid="' +
        i +
        '" cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        5 * u +
        '" fill="#176654" stroke="white" stroke-width="' +
        u +
        '"/>';
    }
  }
  pts.forEach(
    ([x, y], i) =>
      (html +=
        '<circle data-id="' +
        i +
        '" cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        7 * u +
        '" fill="white" stroke="#13634f" stroke-width="' +
        u * 2 +
        '" style="cursor:move"/>'),
  );
  $("overlay").innerHTML = html;
  $("scale").textContent = "N ↑ · " + m(100 * u) + " / 100 px · ";
  hint.textContent = draft
    ? "Click corners, then Finish · First side faces road"
    : "Drag corners · Midpoints add · Right-click removes · Orange faces road";
  $("finish").hidden = !draft;
  $("draw").textContent = draft ? "Cancel" : "Draw plot";
}
function render(fit = false) {
  d = study(plot, edge, +$("width").value, $("use").value);
  const o = d.options[choice],
    good = o.checks.filter((c) => c[1]).length;
  $("land").textContent = num(d.site) + " m²";
  $("edge").innerHTML = pairs(plot)
    .map(
      ([a, b], i) =>
        "<option " +
        (i === edge ? "selected" : "") +
        ' value="' +
        i +
        '">Edge ' +
        (i + 1) +
        " · " +
        m(dist(a, b)) +
        "</option>",
    )
    .join("");
  $("options").innerHTML = d.options
    .map(
      (v, i) =>
        '<button class="' +
        (i === choice ? "chosen" : "") +
        '">' +
        (i ? "B · Slender" : "A · Terraced") +
        "<span>" +
        v.floors.length +
        " floors · " +
        m(v.height) +
        "</span></button>",
    )
    .join("");
  Array.from($("options").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        choice = i;
        if (mode === "volume") switchTo("model");
        else render(true);
      }),
  );
  $("stats").innerHTML = [
    ["Gross area", num(o.gfa), "m²"],
    ["Footprint", num(o.floors[0]?.size || 0), "m²"],
    ["Site cover", Math.round((100 * (o.floors[0]?.size || 0)) / d.site), "%"],
  ]
    .map(
      ([name, n, s]) =>
        "<div>" + name + "<b>" + n + " <em>" + s + "</em></b></div>",
    )
    .join("");
  $("status").textContent = good + " / " + o.checks.length + " passed";
  $("status").className = good === o.checks.length ? "" : "fail";
  $("checks").innerHTML = o.checks
    .map(
      ([name, ok, val]) =>
        '<div class="row"><b class="' +
        (ok ? "" : "fail") +
        '">' +
        (ok ? "✓" : "✕") +
        "</b><span>" +
        name +
        "</span><i>" +
        val +
        "</i></div>",
    )
    .join("");
  $("schedule").innerHTML = o.floors
    .map(
      ({ size, h }, i) =>
        '<div class="row">Floor ' +
        (i + 1) +
        " · " +
        m(h) +
        "<b>" +
        size.toFixed(2) +
        " m²</b></div>",
    )
    .join("");
  $("limits").textContent =
    "GFA cap " +
    num(d.cap) +
    " m² · " +
    (d.gap === 6 ? "6 m fire clearance" : "Low-rise · below 23 m");
  $("slice").hidden = mode !== "volume" || !d.envelope.length;
  $("level").max = Math.max(1, d.envelope.length);
  $("level").value = $("level").max;
  $("sliceInfo").textContent = m(d.envelope.length * d.step);
  if (mode === "plan") return mapDraw();
  $("scale").textContent = "";
  hint.textContent = !o.floors.length
    ? "No usable floor plate · Edit plot or road"
    : mode === "volume"
      ? "Spatial envelope · " +
        m(d.step * d.envelope.length) +
        " peak · Area limits apply separately"
      : "Drag to orbit · Scroll to zoom · Right-drag to pan";
  try {
    world ??= viewer($("scene"), data);
    world.draw(plot, d, choice, mode === "volume", fit);
  } catch (e) {
    console.error(e);
    hint.textContent = "3D unavailable · Enable WebGL 2 or open Site plan";
  }
}
$("level").oninput = () => {
  const count = +$("level").value;
  $("sliceInfo").textContent = "Floor " + count + " · " + m(count * d.step);
  world?.draw(
    plot,
    { ...d, envelope: d.envelope.slice(0, count) },
    choice,
    true,
    false,
  );
};
function switchTo(next) {
  mode = next;
  draft = null;
  map.toggleAttribute("hidden", mode !== "plan");
  $("editbar").hidden = mode !== "plan";
  $("scene").hidden = mode === "plan";
  for (const b of ["model", "volume", "plan"])
    $(b).classList.toggle("active", mode === b);
  render(true);
}
for (const b of ["model", "volume", "plan"]) on(b, () => switchTo(b));
on("edit", () => {
  switchTo("plan");
  $("view").scrollIntoView({ block: "nearest" });
});
$("edge").onchange = (e) => {
  edge = +e.target.value;
  render(true);
};
$("use").onchange = () => render(true);
$("width").oninput = (e) => {
  if (e.target.valueAsNumber >= 2 && e.target.valueAsNumber <= 80) render(true);
};
$("width").onchange = (e) => {
  e.target.value = Math.max(2, Math.min(80, +e.target.value));
  render(true);
};
function zoom(f) {
  if (mode === "plan") {
    span = Math.max(25, Math.min(880, span / f));
    mapDraw();
  } else world?.zoom(f);
}
on("plus", () => zoom(1.25));
on("minus", () => zoom(0.8));
on("north", () => (mode === "plan" ? $("fit").click() : world?.north()));
on("fit", () => {
  if (mode !== "plan") return render(true);
  center = [0, 1].map((k) => plot.reduce((s, p) => s + p[k] / plot.length, 0));
  span = Math.max(
    50,
    ...plot.map((p) => dist(p, center) * (innerWidth < 831 ? 4 : 3)),
  );
  mapDraw();
});
map.onwheel = (e) => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
};
function pos(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    map.getScreenCTM().inverse(),
  );
  return [p.x, p.y].map((x) => Math.round(x * 100) / 100);
}
function change(p, i) {
  if (!valid(p) || p.some((a) => a.some((x) => Math.abs(x) > 425))) {
    hint.textContent = "Keep a simple plot inside the mapped district";
    return false;
  }
  history.push([plot, edge]);
  plot = p;
  edge = i % p.length;
  render();
  return true;
}
map.onpointerdown = (e) => {
  if (e.button !== 0) return;
  const p = pos(e),
    { id, mid } = e.target.dataset;
  if (draft) {
    if (id === "0" && draft.length >= 3) return $("finish").click();
    draft.push(p);
    mapDraw();
    return;
  }
  if (mid != null) {
    const q = plot.slice();
    q.splice(+mid + 1, 0, p);
    change(q, edge > +mid ? edge + 1 : edge);
    return;
  }
  map.setPointerCapture(e.pointerId);
  drag = { id, p, original: plot, center };
};
map.onpointermove = (e) => {
  if (!drag) return;
  const p = pos(e);
  if (drag.id == null) {
    center = center.map((v, k) => v + drag.p[k] - p[k]);
    mapDraw();
    return;
  }
  const q = plot.slice();
  q[drag.id] = p;
  if (valid(q) && p.every((x) => Math.abs(x) < 425)) {
    plot = q;
    render();
  } else
    hint.textContent =
      "Invalid corner · Avoid crossing edges or leaving the district";
};
map.onlostpointercapture = () => {
  if (drag && drag.original !== plot) history.push([drag.original, edge]);
  drag = null;
};
map.oncontextmenu = (e) => {
  e.preventDefault();
  const i = e.target.dataset.id;
  if (!draft && i != null && plot.length > 3)
    change(
      plot.filter((a, j) => j !== +i),
      edge > +i ? edge - 1 : edge,
    );
};
on("draw", () => {
  draft = draft ? null : [];
  mapDraw();
});
on("finish", () => {
  const p = draft;
  draft = null;
  if (!change(p, 0)) draft = p;
});
on("undo", () => {
  if (draft) draft.pop();
  else if (history.length) [plot, edge] = history.pop();
  render();
});
on("reset", () => {
  draft = null;
  change(sample.slice(), 0);
  $("fit").click();
});
function show(html) {
  document.querySelector("article").innerHTML = html;
  document.querySelector("dialog").showModal();
}
on("compare", () =>
  show(
    "<h2>Design comparison</h2><table><tr><th>Measure</th><th>Terraced</th><th>Slender</th></tr>" +
      [
        "Gross area",
        "Height",
        "Floors",
        "Open land",
        ...d.options[0].checks.map((c) => c[0]),
      ]
        .map(
          (name, i) =>
            "<tr><td>" +
            name +
            "</td>" +
            d.options
              .map(
                (o) =>
                  "<td>" +
                  ([
                    num(o.gfa) + " m²",
                    m(o.height),
                    o.floors.length,
                    num(o.space) + " m²",
                  ][i] ?? (o.checks[i - 4][1] ? "✓ Pass" : "✕ Fail")) +
                  "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</table>",
  ),
);
on("sources", () =>
  show(`<h2>Silom rulebook</h2>
<b>พ.5-6 · Commercial · 2013 plan scenario</b>
<p>FAR 10 limits gross area to ${num(d.site * 10)} m². Open land must also cover 3% of gross area. No bonuses or exclusions. <a target="_blank" href="https://www.cptreit.com/storage/downloads/appraisal-report/20260514-cpt-tower-1-silom-building-1q2026-th.pdf#page=34">Silom appraisal, table 2-2</a>.</p>
<b>Street and boundaries</b><p>Assume the orange edge sits on a straight public road. Under 10 m wide, allow 6 m from its centre. From 10–20 m, allow 10% of width, then 2 m above 20 m. Every point stays below twice the perpendicular distance to the opposite road edge. Keep 30% of residential land or 10% of office land open. Use 3 m around low-rise walls with openings as a conservative baseline. <a target="_blank" href="https://webportal.bangkok.go.th/public/user_files_editor/76/law/y07.pdf#page=16">BMA §§50–55</a> · <a target="_blank" href="https://www.scribd.com/document/733373713/MR-No-55-BE-2543-ENG">MR 55 §44</a>.</p>
<b>Large buildings and access</b><p>At 23 m or 10,000 m² require 6 m clear around the building, 12 m of frontage and a continuous 10 m public road, increasing to 18 m above 30,000 m². Without access we limit concepts to 22.99 m and 9,999 m². <a target="_blank" href="https://webportal.bangkok.go.th/public/user_files_editor/426/Manual/คู่มือควบคุมอาคารสำหรับเจ้าหน้าที่.pdf">Building control manual</a>.</p>
<b>Model assumptions</b><p>Sample redevelopment parcel near Si Lom Road. You supply zone confirmation, road width and frontage. Nearby OSM buildings intersecting the plot are cleared. Missing heights are illustrative. Envelope slices show spatial constraints at ${d.step} m floor intervals. Total area and open land are checked per design. Only one connected plate is used per level. The 30 m² and 4 m core screens are design assumptions.</p>
<p>Verify legal boundaries, road continuity, fire access, parking, environmental review, use restrictions and other overlays separately. This is an early feasibility estimate.</p>`),
);
on("save", () => {
  const a = document.createElement("a");
  const json = {
    zone: "พ.5-6 assumed",
    use: $("use").value,
    roadWidth: +$("width").value,
    frontageIndex: edge,
    coordinatesLonLat: plot.map(([x, y]) => [
      100.53 + x / 108160,
      13.728 - y / 110637,
    ]),
    site: d.site,
    options: d.options,
    units: "metres east and south from 100.530 E, 13.728 N",
  };
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }),
  );
  a.download = "silom-study.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
render(true);

new ResizeObserver(() => {
  if (mode === "plan" && map.clientWidth) mapDraw();
}).observe(map);
