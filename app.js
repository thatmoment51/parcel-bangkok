import { study, sample, pairs, dist, valid, roofPlan } from "./engine";
import { viewer, finishes } from "./scene";
import data from "./site.json";
import { exposure, rainfall } from "./sunlight";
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
let finish = "Terracotta";
for (const [name, colors] of Object.entries(finishes)) {
  const swatch = document.createElement("button");
  swatch.title = name;
  swatch.setAttribute("aria-label", name);
  swatch.setAttribute("aria-pressed", String(name === finish));
  swatch.style.background =
    "linear-gradient(135deg," +
    colors.glass +
    " 50%," +
    colors.accent +
    " 50%)";
  swatch.onclick = () => {
    finish = name;
    $("finishName").textContent = name;
    for (const b of $("finishes").querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b === swatch));
    if (mode !== "model") switchTo("model");
    else {
      d.finish = name;
      world?.draw(plot, d, choice, false, false);
    }
  };
  $("finishes").append(swatch);
}
function render(fit = false) {
  const width = Math.min(80, Math.max(2, +$("width").value));
  $("transitRow").hidden =
    $("use").value !== "Office" || width >= 16 || width < 10;
  const transit = !$("transitRow").hidden && $("transit").checked;
  d = study(
    plot,
    edge,
    width,
    $("use").value,
    $("walk").checked ? 3 : 0,
    transit,
  );
  d.transit = transit;
  d.extra = $("walk").checked ? 3 : 0;
  d.finish = finish;
  d.light = exposure(d, +$("day").value, +$("hour").value);
  d.showLight =
    mode === "model" && $("sunToggle").getAttribute("aria-pressed") === "true";
  $("sunTools").hidden = !d.showLight;
  $("sunToggle").textContent = d.showLight ? "Hide shade" : "Show shade";
  $("shadeResults").textContent = d.light.results
    .map((s, i) => (i ? "B" : "A") + " · " + s.percent + "% shaded")
    .join("     /     ");
  const base = d.extra
    ? study(plot, edge, width, $("use").value, 0, transit).options[choice]
    : null;
  const current = d.options[choice];
  d.panels = roofPlan(current.floors.at(-1)?.p || [], $("solar").checked);
  $("roofInfo").textContent = (d.panels.length * 0.425).toFixed(1) + " kWp ↗";
  const signed = (v) => (Math.abs(v) < 0.5 ? "0" : (v > 0 ? "+" : "") + num(v));
  $("insight").textContent = !current.floors.length
    ? "No usable floors. Try a wider parcel or reduce the reserve."
    : base
      ? signed(current.space - base.space) +
        " m² open land · " +
        signed(current.gfa - base.gfa) +
        " m² GFA · " +
        signed(current.floors.length - base.floors.length) +
        " floors vs baseline"
      : num(current.space) +
        " m² unbuilt · Test extra space for a step-free route.";
  refreshRain();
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
$("use").onchange = $("transit").onchange = () => render(true);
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
  $("transit").checked = false;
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
    $("transit").checked = false;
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
  else if (history.length) {
    $("transit").checked = false;
    [plot, edge] = history.pop();
  }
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
function refreshRain() {
  const results = d.options.map((o) =>
    rainfall(o.floors[0]?.size || 0, +$("rain").value, +$("tank").value),
  );
  const r = results[choice];
  $("rainResult").textContent =
    "Roof + terraces receive " +
    r.volume.toFixed(1) +
    " m³. With the same empty tank, excess is " +
    results[0].overflow.toFixed(1) +
    " m³ for A and " +
    results[1].overflow.toFixed(1) +
    " m³ for B. " +
    (r.overflow > 0
      ? "Allow " +
        r.overflow.toFixed(1) +
        " m³ more storage or route excess to drainage. "
      : "Tank covers this scenario. ") +
    "Assumes complete collection and no outflow. Excludes ground runoff and surrounding streets. Not a flood forecast.";
}
$("rain").oninput = $("tank").oninput = refreshRain;
$("walk").onchange = () => render(true);
$("solar").onchange = () => {
  if (mode === "model") render();
  else switchTo("model");
};
on("roofInfo", () =>
  show(`<h2>Roof allocation</h2><b>${d.panels.length} modules · ${(d.panels.length * 0.425).toFixed(2)} kWp nominal</b>
<p>Each illustrated flush panel uses 2 × 1.1 m and assumes a 425 W rating. The grid leaves a 2 m margin, maintenance aisles and part of the roof for planting or services. The preview stops at 500 modules.</p>
<p>Capacity is a layout scenario. It does not estimate annual power production. Confirm structure, drainage, wind loads, maintenance, fire access, shading and rooftop equipment before sizing a system. Green areas are proposed planting, with no runoff credit in the rain calculation.</p>`),
);
$("hour").onchange = $("day").onchange = () => render();
on("sunToggle", () => {
  const button = $("sunToggle");
  button.setAttribute("aria-pressed", String(!d.showLight));
  if (mode !== "model") switchTo("model");
  else render();
});
on("local", () =>
  show(`<h2>People on Si Lom Road</h2>
<b>Who uses the street?</b>
<p>The <a href="https://webportal.bangkok.go.th/public/user_files_editor/79/ITA/2567/O01/ข้อมูลประชากร.pdf" target="_blank">Bang Rak district register</a> counted 16,070 Silom residents on 31 March 2024. This count excludes unregistered commuters and cannot predict demand for apartments.</p>
<b>Make walking easier</b>
<p>A <a href="https://he02.tci-thaijo.org/index.php/VMED/article/view/218254" target="_blank">Silom Line sidewalk study</a> identified obstacles, missing ramps and missing tactile surfaces. Try adding 3 m beside the frontage for a step-free path, keeping fire clearance separate. Confirm the kerb connection, slopes, tactile guidance, crossing and lighting on site. The extra width is a design choice.</p>
<b>Compare lunchtime shade</b>
<p><a href="https://tsukuba.repo.nii.ac.jp/record/2005477/files/DA010285_abstract.pdf" target="_blank">Silom–Sathorn research</a> links lunchtime walking and shade. Test different months before choosing a massing. Sample rays use approximate solar position at 13.728° N. Neighbours, weather and trees are excluded. Consider shade planting only outside clear paths and fire access.</p>
<b>Plan for rain</b>
<p><a href="https://thailand.prd.go.th/en/content/category/detail/id/48/iid/545038" target="_blank">Bangkok drainage reports</a> illustrate why roof runoff matters. Compare collection volumes with the same tank. The initial 50 mm rain and 100 m³ tank are editable examples, not local design standards.</p>`),
);
on("compare", () =>
  show(
    "<h2>Design comparison</h2><p>" +
      decision() +
      "</p><table><tr><th>Measure</th><th>Terraced</th><th>Slender</th></tr>" +
      [
        "Gross area",
        "Height",
        "Floors",
        "Open land",
        "Shade · " +
          $("day").selectedOptions[0].text +
          " at " +
          $("hour").value +
          ":00",
        "Roof rain (m³)",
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
                    d.light.results[d.options.indexOf(o)].percent + "%",
                    rainfall(
                      o.floors[0]?.size || 0,
                      +$("rain").value,
                      +$("tank").value,
                    ).volume.toFixed(1),
                  ][i] ?? (o.checks[i - 6][1] ? "✓ Pass" : "✕ Fail")) +
                  "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</table>",
  ),
);
function decision() {
  const [a, b] = d.options;
  if (!a.floors.length || !b.floors.length)
    return "One or both designs have no usable plate. Review the parcel and frontage.";
  const delta = b.space - a.space,
    shade = d.light.results[1].percent - d.light.results[0].percent;
  const words =
    Math.abs(delta) < 0.5
      ? "Both leave similar open land."
      : (delta > 0 ? "B" : "A") +
        " leaves " +
        num(Math.abs(delta)) +
        " m² more open land.";
  return (
    words +
    " " +
    (shade === 0
      ? "The sampled shade is equal."
      : (shade > 0 ? "B" : "A") +
        " shades " +
        Math.abs(shade) +
        " percentage points more of the frontage at this time.") +
    " Compare height and area below."
  );
}
on("sources", () =>
  show(`<h2>Silom rulebook</h2>
<b>พ.5-6 · Commercial · 2013 plan scenario</b>
<p>For offices above 10,000 m² of operating area, assume at least 16 m road width unless the site is confirmed within 500 m of a mass transit station. Screening uses gross area conservatively. See the Silom appraisal §5.1 item 10.</p>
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
    pedestrianReserve: d.extra,
    transitException: d.transit,
    selectedOption: choice ? "Slender" : "Terraced",
    facade: finish,
    solarModules: d.panels,
    solarKWp: d.panels.length * 0.425,
    shade: {
      dayOfYear: +$("day").value,
      bangkokHour: +$("hour").value,
      percent: d.light.results.map((o) => o.percent),
    },
    rainMM: +$("rain").value,
    tankM3: +$("tank").value,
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
