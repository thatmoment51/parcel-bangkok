import { exposure, rainfall } from "./sunlight";
import { facilities, weather } from "./facilities";
const fmt = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 1 });
const names = ["Terraced", "Slender", "Reference"];
const $ = (id) => document.getElementById(id);
export function review(d, plot, world, choice, volume, select) {
  const options = [...d.options, d.reference];
  const refPlan = facilities(d.reference, {
    solar: $("solar").checked,
    pool: $("pool").checked,
    parking: $("parking").checked,
    office: d.plans[0].office,
  });
  d = { ...d, options, plans: [...d.plans, refPlan] };
  const day = +$("day").value;
  const panels = d.plans.map((p) => p.panels);
  const images = world?.portraits(plot, d, choice, volume, panels) || [];
  const hours = [10, 11, 12, 13, 14, 15];
  const timeline = hours.map((h) =>
    exposure(d, day, h).results.map((s) => s.percent),
  );
  const avg = options.map((_, i) =>
    Math.round(timeline.slice(1, 5).reduce((sum, row) => sum + row[i], 0) / 4),
  );
  const rain = options.map((o) =>
    rainfall(o.floors[0]?.size || 0, +$("rain").value, +$("tank").value),
  );
  const measures = [
    ["Open land", options.map((o) => o.space), "m²", "more open land", 1],
    ["Height", options.map((o) => o.height), "m", "lower height", -1],
    ["Lunch shade", avg, "pp", "more shade", 1],
    [
      "Solar capacity",
      panels.map((p) => p.length * 0.425),
      "kWp",
      "more solar capacity",
      1,
    ],
    ["Tank overflow", rain.map((r) => r.overflow), "m³", "less overflow", -1],
    ["Gross area", options.map((o) => o.gfa), "m²", "more floor area", 1],
    [
      "Terrace potential",
      options.map(
        (o) => (o.floors[0]?.size || 0) - (o.floors.at(-1)?.size || 0),
      ),
      "m²",
      "more exposed slab",
      1,
    ],
    [
      "Usable estimate",
      d.plans.map((p) => p.available),
      "m²",
      "more remaining area",
      1,
    ],
    [
      "Wind profile",
      options.map(
        (o, i) => weather(o, d.plans[i], +$("bearing").value).profile,
      ),
      "m²",
      "less projected area",
      -1,
    ],
  ];
  const dialog = document.querySelector("dialog");
  const date = $("day").selectedOptions[0].text;
  const cards = options
    .map(
      (o, i) => `<section class="concept">
 <div class="portrait">${images[i] ? '<img alt="' + names[i] + ' 3D massing" src="' + images[i] + '">' : ""}
 <strong>${["A", "B", "R"][i]}</strong><span>${o.floors.length} floors</span></div>
 <div class="caption"><b>${names[i]}</b><span>${fmt(o.height)} m</span></div>
 <div class="shadePlot" aria-label="Street shade by hour">${hours.map((h, j) => `<div style="--sh:${timeline[j][i]}%"><b>${timeline[j][i]}%</b><i></i>${h}:00</div>`).join("")}</div>
 ${i < 2 ? '<button id="open' + i + '">Explore ' + names[i] + " ↗</button>" : '<div class="refNote">Same plate on every floor</div>'}
 </section>`,
    )
    .join("");
  const rows = measures.map(([label, values, unit]) => [
    label,
    ...values.map((v) => fmt(v) + " " + (unit === "pp" ? "%" : unit)),
  ]);
  rows.push(["Roof rain", ...rain.map((r) => fmt(r.volume) + " m³")]);
  rows.push(
    [
      "Pool",
      ...d.plans.map((p) =>
        p.swim ? p.swim.length + " × " + p.swim.width + " m" : "—",
      ),
    ],
    ["Parking allowance", ...d.plans.map((p) => p.cars + " cars")],
  );
  options[0].checks.forEach(([label], j) =>
    rows.push([
      label,
      ...options.map(
        (o) =>
          (o.checks[j][1] == null ? "— " : o.checks[j][1] ? "✓ " : "✕ ") +
          o.checks[j][2],
      ),
    ]),
  );
  document.querySelector("article").innerHTML = `<div class="review">
 <small>Silom &nbsp; / &nbsp; ${$("use").value} &nbsp; / &nbsp; ${fmt(d.site)} m²</small>
 <h2>Design review</h2>
 <div id="difference"></div>
 <div id="priorities">${measures.map(([label], i) => '<button data-priority="' + i + '">' + label + "</button>").join("")}</div>
 <div id="advice" aria-live="polite"></div>
 <div class="twins">${cards}</div>
 <p>Same scale · Street shade on ${date}, Bangkok time. Lunch shade averages the four samples from 11:00 to 14:00. Only the proposed building casts shade in this estimate.</p>
 <table><tr><th>Measure</th><th>A · Terraced</th><th>B · Slender</th><th>R · Reference</th></tr>${rows.map((row) => "<tr>" + row.map((cell) => "<td>" + cell + "</td>").join("") + "</tr>").join("")}</table>
 <p>R repeats A’s starting footprint until another full floor would exceed the same site, height or area limits. It is a generated baseline, not a surveyed building. Terrace potential measures exposed floor slabs below the roof before access, railings or planting.</p>
 <p>${$("width").value} m road · ${d.extra} m extra walking space · ${$("rain").value} mm rain · ${$("tank").value} m³ tank. Concept study only. Confirm access, station distance and zoning on site.</p>
 <button id="printReview" class="primary">Print / Save PDF</button></div>`;
  function priority(index) {
    const [, values, unit, goal, dir] = measures[index];
    const best = Math.max(...values.map((v) => dir * v));
    const blocked = options.some((o) => o.checks.some((c) => !c[1]));
    const winners = names.filter(
      (_, i) => Math.abs(values[i] * dir - best) < 0.05,
    );
    const deltas = names.slice(0, 2).map((name, i) => {
      const diff = values[i] - values[2];
      const sign = diff > 0 ? "+" : "−";
      return (
        name +
        " " +
        (Math.abs(diff) < 0.05
          ? "equal"
          : sign + fmt(Math.abs(diff)) + " " + unit)
      );
    });
    $("advice").textContent = blocked
      ? "Check unavailable or failed designs before comparing."
      : (winners.length === 3
          ? "All three match"
          : winners.join(" + ") +
            " lead" +
            (winners.length === 1 ? "s" : "") +
            " for " +
            goal) +
        " · vs reference: " +
        deltas.join(" / ");
    const ref = options[2];
    const change = (v, unit) =>
      Math.abs(v) < 0.05
        ? "same " + unit
        : fmt(Math.abs(v)) + " " + unit + (v > 0 ? " more" : " less");
    $("difference").innerHTML = blocked
      ? ""
      : "<div><b>A · Stepped terraces</b>" +
        fmt(measures[6][1][0]) +
        " m² of exposed slabs below the roof. " +
        (Math.abs(options[0].gfa - ref.gfa) < 0.05
          ? "Same gross floor area"
          : change(options[0].gfa - ref.gfa, "m²") + " floor area") +
        " vs R.</div><div><b>B · Slender form</b>" +
        (Math.abs(options[1].space - ref.space) < 0.05
          ? "Same open land"
          : change(options[1].space - ref.space, "m²") + " open land") +
        " vs R. " +
        (Math.abs(options[1].height - ref.height) < 0.05
          ? "Same height"
          : fmt(Math.abs(options[1].height - ref.height)) +
            " m " +
            (options[1].height > ref.height ? "taller" : "shorter")) +
        ".</div>";
    document
      .querySelectorAll("[data-priority]")
      .forEach((b, j) => b.setAttribute("aria-pressed", String(index === j)));
    document
      .querySelectorAll(".concept")
      .forEach((b, j) =>
        b.classList.toggle(
          "winner",
          !blocked && winners.length < 3 && winners.includes(names[j]),
        ),
      );
  }
  document
    .querySelectorAll("[data-priority]")
    .forEach((b, i) => (b.onclick = () => priority(i)));
  options.slice(0, 2).forEach(
    (_, i) =>
      ($("open" + i).onclick = () => {
        dialog.close();
        select(i);
      }),
  );
  $("printReview").onclick = () => window.print();
  priority(0);
  dialog.showModal();
  dialog.scrollTop = 0;
}
