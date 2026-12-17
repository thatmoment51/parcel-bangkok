import { exposure, rainfall } from "./sunlight";
import { weather } from "./facilities";
const fmt = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 1 });
const names = ["Terraced", "Slender"];
const $ = (id) => document.getElementById(id);
export function review(d, plot, world, choice, volume, select) {
  const options = d.options;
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
 <strong>${i ? "B" : "A"}</strong><span>${o.floors.length} floors</span></div>
 <div class="caption"><b>${names[i]}</b><span>${fmt(o.height)} m</span></div>
 <div class="shadePlot" aria-label="Street shade by hour">${hours.map((h, j) => `<div style="--sh:${timeline[j][i]}%"><b>${timeline[j][i]}%</b><i></i>${h}:00</div>`).join("")}</div>
 <button id="open${i}">Explore ${names[i]} ↗</button>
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
 <div id="priorities">${measures.map(([label], i) => '<button data-priority="' + i + '">' + label + "</button>").join("")}</div>
 <div id="advice" aria-live="polite"></div>
 <div class="twins">${cards}</div>
 <p>Same scale · Street shade on ${date}, Bangkok time. Lunch shade averages the four samples from 11:00 to 14:00. Only the proposed building casts shade in this estimate.</p>
 <table><tr><th>Site measures</th><th>A · Terraced</th><th>B · Slender</th></tr>${rows.map((row) => "<tr>" + row.map((cell) => "<td>" + cell + "</td>").join("") + "</tr>").join("")}</table>
 <p>${$("width").value} m road · ${d.extra} m extra walking space · ${$("rain").value} mm rain · ${$("tank").value} m³ tank. Concept study only. Confirm access, station distance and zoning on site.</p>
 <button id="printReview" class="primary">Print / Save PDF</button></div>`;
  function priority(index) {
    const [, values, unit, goal, dir] = measures[index];
    const diff = values[1] - values[0],
      i = diff * dir > 0 ? 1 : 0;
    const blocked = options.some((o) => !o.checks.every((c) => c[1]));
    const text = blocked
      ? "Review failed checks before choosing a design."
      : Math.abs(diff) < 0.05
        ? "Both designs are equal at the displayed precision. Try another priority."
        : names[i] +
          " · " +
          fmt(Math.abs(diff)) +
          " " +
          unit +
          " " +
          goal +
          ".";
    const alt = index === 1 ? 0 : 1;
    const [, both, u] = measures[alt];
    const delta = both[i] - both[1 - i];
    $("advice").textContent =
      text +
      (blocked || Math.abs(diff) < 0.05 || Math.abs(delta) < 0.05
        ? ""
        : " " +
          (alt === 1
            ? "It is " +
              fmt(Math.abs(delta)) +
              " " +
              u +
              (delta > 0 ? " taller." : " shorter.")
            : "It leaves " +
              fmt(Math.abs(delta)) +
              " m² " +
              (delta > 0 ? "more" : "less") +
              " open land."));
    document
      .querySelectorAll("[data-priority]")
      .forEach((b, j) => b.setAttribute("aria-pressed", String(index === j)));
    document
      .querySelectorAll(".concept")
      .forEach((b, j) =>
        b.classList.toggle(
          "winner",
          !blocked && Math.abs(diff) >= 0.05 && j === i,
        ),
      );
  }
  document
    .querySelectorAll("[data-priority]")
    .forEach((b, i) => (b.onclick = () => priority(i)));
  options.forEach(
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
