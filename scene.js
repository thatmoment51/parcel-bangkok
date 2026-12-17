import * as T from "three";
import { palette } from "./interior.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pairs, dist, overlap, inset } from "./engine";
export const finishes = {
  Terracotta: {
    glass: "#287b88",
    upper: "#42969c",
    trim: "#fff1d6",
    fin: "#efa469",
    accent: "#c95331",
  },
  Sage: {
    glass: "#316255",
    upper: "#58927e",
    trim: "#f6efce",
    fin: "#dbc083",
    accent: "#91bd60",
  },
  "Blue glass": {
    glass: "#275784",
    upper: "#358cc1",
    trim: "#ecf8ff",
    fin: "#afd2ea",
    accent: "#29c5ce",
  },
  Original: {
    glass: "#347575",
    upper: "#347575",
    trim: "#fffdf5",
    fin: "#c2d5ce",
    accent: "#fffdf5",
  },
};
export function viewer(host, data) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3000);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  host.append(renderer.domElement);
  scene.background = new T.Color(0xeaece9);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.43;
  controls.minZoom = 0.2;
  controls.maxZoom = 7;
  controls.mouseButtons.RIGHT = T.MOUSE.PAN;
  scene.add(new T.HemisphereLight(0xffffff, 0xd6d1ca, 1.9));
  const sun = new T.DirectionalLight(0xfff6e7, 2.35);
  sun.position.set(120, 240, 85);
  scene.add(sun);
  scene.add(sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -180,
    right: 180,
    top: 180,
    bottom: -180,
    near: 1,
    far: 700,
  });
  sun.shadow.normalBias = 0.16;
  sun.shadow.bias = -0.0001;
  let size = 200,
    frame,
    group,
    context,
    cache;
  function paint() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    const unit = size / Math.min(w, h) / 2;
    Object.assign(camera, {
      left: -w * unit,
      right: w * unit,
      top: h * unit,
      bottom: -h * unit,
    });
    camera.updateProjectionMatrix();
    paint();
  }
  new ResizeObserver(resize).observe(host);
  controls.addEventListener("change", paint);
  const batches = new Map();
  function add(g, c) {
    if (g.index) g = g.toNonIndexed();
    if (!batches.has(c)) batches.set(c, []);
    batches.get(c).push(g);
  }
  function flush(ctx = false) {
    const group = new T.Group();
    for (const [color, list] of batches) {
      const geo = mergeGeometries(list),
        mat = new T.MeshStandardMaterial({ color, roughness: 0.85 });
      if (color === "#00aa93" || color === "#e36748")
        Object.assign(mat, {
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          side: T.DoubleSide,
        });
      const mesh = new T.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = !ctx && !mat.transparent;
      group.add(mesh);
    }
    batches.clear();
    scene.add(group);
    return group;
  }
  function clear(g) {
    if (g) {
      scene.remove(g);
      g.children.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
    }
  }
  function solid(p, y, h, color) {
    if (p.length < 3) return;
    const shape = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z)));
    add(
      new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false })
        .rotateX(-Math.PI / 2)
        .translate(0, y, 0),
      color,
    );
  }
  function beam([x, z], [u, v], w, y, h, c) {
    add(
      new T.BoxGeometry(Math.hypot(u - x, v - z) + 0.05, h, w)
        .rotateY(-Math.atan2(v - z, u - x))
        .translate((u + x) / 2, y + h / 2, (v + z) / 2),
      c,
    );
  }
  const ground = new T.Mesh(
    new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0xe1e2da }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  for (const [k, n, h, p] of data)
    if (k !== "building")
      for (let i = 1; i < p.length; i++) {
        const w = k === "primary" ? 11 : k === "secondary" ? 8 : 4;
        beam(p[i - 1], p[i], w + 0.8, 0.01, 0.035, "#faf9f6");
        beam(p[i - 1], p[i], w, 0.05, 0.035, "#babfba");
        if (w > 5) beam(p[i - 1], p[i], 0.13, 0.09, 0.02, "#ffffff");
      }
  flush(true);
  function draw(plot, d, opt, vol, fit) {
    const [x, z] = plot.reduce(
      ([a, b], [u, v]) => [a + u / plot.length, b + v / plot.length],
      [0, 0],
    );
    if (cache !== JSON.stringify(plot)) {
      cache = JSON.stringify(plot);
      clear(context);
      for (const [k, n, h, p] of data) {
        if (k !== "building" || p.length < 3) continue;
        if (overlap(plot, p).length) continue;
        const elevation = h || 9 + (Math.abs(Math.round(p[0][0])) % 5) * 3;
        solid(p, 0.1, elevation, "#e9ebe7");
      }
      context = flush(true);
    }
    clear(group);
    sun.target.position.set(x, 0, z);
    const direction = d.showLight
      ? new T.Vector3(...d.light.sun).multiplyScalar(300)
      : new T.Vector3(120, 240, 85);
    sun.position.copy(sun.target.position).add(direction);
    solid(plot, 0.11, 0.13, "#b9cfaf");
    if (d.extra) {
      const strip = [
        d.point(0, 0),
        d.point(d.front, 0),
        d.point(d.front, d.extra),
        d.point(0, d.extra),
      ];
      for (const p of overlap(plot, strip)) solid(p, 0.245, 0.04, "#f7dda8");
    }
    if (d.showLight) {
      const bands = d.light.results[opt].bands;
      bands.forEach((shade, i) =>
        beam(
          d.point((i * d.front) / bands.length, -1),
          d.point(((i + 1) * d.front) / bands.length, -1),
          1.4,
          0.26,
          0.14,
          shade ? "#0463ba" : "#ffb400",
        ),
      );
    }
    pairs(plot).forEach(([a, b]) => beam(a, b, 0.42, 0.25, 0.14, "#f17434"));
    beam(d.point(0, 0), d.point(d.front, 0), 1, 0.38, 0.14, "#f17434");
    const option = d.options[opt];
    const section = d.section;
    context.visible = !section;
    if (vol) {
      d.envelope.forEach((parts, i) =>
        parts.forEach((p) => {
          const excess = d.excess?.[i];
          solid(
            p,
            0.25 + i * d.step,
            d.step - 0.06,
            excess ? "#e36748" : "#00aa93",
          );
          if (i % 3 === 0 || i === d.envelope.length - 1)
            pairs(p).forEach(([a, b]) =>
              beam(
                a,
                b,
                0.13,
                0.23 + (i + 1) * d.step,
                0.11,
                excess ? "#a83d25" : "#007565",
              ),
            );
        }),
      );
    } else {
      const floors = option.floors;
      const finish =
        d.finish === "Original" && opt
          ? {
              ...finishes.Original,
              glass: "#405d70",
              upper: "#405d70",
              fin: "#ddbb8d",
            }
          : finishes[d.finish];
      floors.forEach(({ p }, i) => {
        const y = 0.25 + i * d.step;
        if (section && i > section.index) return;
        if (section && i === section.index) {
          solid(p, y, 0.18, "#d8d9d2");
          for (const c of section.cells) {
            solid(c.points, y + 0.18, 0.075, palette[c.kind]);
            if (c.kind !== "hall") {
              for (const [a, b] of pairs(c.points)) {
                const door = c.entry || c.gap;
                if (
                  door &&
                  door.every(
                    (v) =>
                      Math.abs(dist(a, v) + dist(v, b) - dist(a, b)) < 0.02,
                  )
                ) {
                  const [u, v] = [...door].sort(
                    (x, z) => dist(a, x) - dist(a, z),
                  );
                  beam(a, u, 0.13, y + 0.26, 0.8, "#fbf8ef");
                  beam(v, b, 0.13, y + 0.26, 0.8, "#fbf8ef");
                } else beam(a, b, 0.13, y + 0.26, 0.8, "#fbf8ef");
              }
            }
          }
          for (const [a, b] of pairs(p))
            beam(a, b, 0.24, y + 0.24, 0.85, "#305951");
          return;
        }
        const glass = inset(p, 0.48)[0] || p;
        const accent =
          i === 0 || (i + 1) % (opt ? 6 : 4) === 0 || i === floors.length - 1;
        solid(
          glass,
          y,
          d.step - 0.24,
          Math.floor(i / (opt ? 6 : 4)) % 2 ? finish.upper : finish.glass,
        );
        solid(p, y + d.step - 0.24, 0.2, "#fff9e9");
        const band = accent && d.finish !== "Original" ? 0.72 : 0.43;
        solid(
          p,
          y + d.step - band,
          band - 0.11,
          accent ? finish.accent : finish.trim,
        );
        for (const [a, b] of pairs(glass)) {
          const count = Math.ceil(dist(a, b) / (opt ? 2 : 3.6));
          for (let j = 0; j < count; j++) {
            const x = a[0] + ((b[0] - a[0]) * j) / count,
              z = a[1] + ((b[1] - a[1]) * j) / count;
            add(
              new T.BoxGeometry(
                opt ? 0.31 : 0.24,
                d.step - 0.4,
                0.32,
              ).translate(x, y + (d.step - 0.4) / 2, z),
              d.finish !== "Original" && j % 4 === 0
                ? finish.accent
                : finish.fin,
            );
          }
        }
        if (!floors[i + 1] || floors[i + 1].size < floors[i].size * 0.93) {
          const roof = inset(p, 0.6)[0] || [];
          solid(roof, y + d.step - 0.04, 0.02, "#8eaf71");
          if (!floors[i + 1]) {
            const pool = d.plans[opt].swim;
            if (pool) {
              solid(pool.deck, y + d.step - 0.02, 0.009, "#edc18b");
              solid(pool.water, y + d.step - 0.011, 0.007, "#05bcd5");
              for (const [a, b] of pool.lanes)
                beam(a, b, 0.12, y + d.step - 0.004, 0.004, "#c2f8ff");
            }
            for (const panel of d.panels)
              solid(panel, y + d.step - 0.02, 0.02, "#1b4056");
          } else {
            const next = floors[i + 1].p;
            const keepOut = inset(next, -0.65)[0] || next;
            for (const ring of inset(p, 0.83))
              for (const [a, b] of pairs(ring)) {
                const n = Math.floor(dist(a, b) / 2.6);
                for (let j = 0; j < n; j++) {
                  const t = (j + 0.5) / n,
                    cx = a[0] + (b[0] - a[0]) * t,
                    cz = a[1] + (b[1] - a[1]) * t;
                  if (
                    overlap(keepOut, [
                      [cx - 0.1, cz - 0.1],
                      [cx + 0.1, cz - 0.1],
                      [cx + 0.1, cz + 0.1],
                      [cx - 0.1, cz + 0.1],
                    ]).length
                  )
                    continue;
                  add(
                    new T.IcosahedronGeometry(0.6, 0)
                      .scale(1, 1.35, 1)
                      .translate(cx, y + d.step + 0.46, cz),
                    j % 2 ? "#4e8155" : "#799a52",
                  );
                }
              }
          }
        }
      });
    }
    group = flush();
    if (fit) {
      const h = vol ? d.envelope.length * d.step : option.height;
      const r = Math.max(...plot.map((a) => dist(a, [x, z])));
      size = Math.max(45, 2.95 * r, 1.2 * h + 1.15 * r);
      controls.target.set(x, h * 0.41, z);
      camera.position.set(x + 490, h * 0.41 + 390, z + 350);
      if (section) {
        const [u, v] = section.center;
        size = Math.max(
          12,
          2.45 * Math.max(...section.plate.map((q) => dist(q, [u, v]))),
        );
        controls.target.set(u, section.index * d.step, v);
        camera.position.set(u + 140, section.index * d.step + 630, v + 245);
      }
      camera.zoom = 1;
      controls.update();
      resize();
    }
    paint();
  }
  return {
    draw,
    portraits(plot, d, choice, volume, panels) {
      const oldSize = renderer.getSize(new T.Vector2());
      const ratio = renderer.getPixelRatio();
      const [x, z] = plot.reduce(
        ([a, b], [u, v]) => [a + u / plot.length, b + v / plot.length],
        [0, 0],
      );
      const height = Math.max(...d.options.map((o) => o.height));
      const radius = Math.max(...plot.map((p) => dist(p, [x, z])));
      const span = Math.max(12, 1.15 * height + 1.32 * radius, 1.7 * radius);
      const cam = new T.OrthographicCamera(
        -span * 0.8,
        span * 0.8,
        span * 0.5,
        -span * 0.5,
        0.1,
        3800,
      );
      cam.position.set(x + 1225, height * 0.43 + 975, z + 875);
      cam.lookAt(x, height * 0.43, z);
      const hidden = scene.children.filter(
        (o) => o.visible && (o.isMesh || o.isGroup) && o !== group,
      );
      const background = scene.background;
      try {
        renderer.setPixelRatio(1);
        renderer.setSize(768, 480, false);
        return d.options.map((_, i) => {
          draw(
            plot,
            { ...d, section: null, showLight: false, panels: panels[i] },
            i,
            false,
            false,
          );
          hidden.forEach((o) => (o.visible = false));
          scene.background = new T.Color(i ? "#e6eef4" : "#e5f0e8");
          renderer.render(scene, cam);
          return renderer.domElement.toDataURL("image/png");
        });
      } finally {
        scene.background = background;
        hidden.forEach((o) => (o.visible = true));
        renderer.setPixelRatio(ratio);
        renderer.setSize(oldSize.x, oldSize.y, false);
        draw(plot, d, choice, volume, false);
      }
    },
    north() {
      camera.position.copy(controls.target).add(new T.Vector3(0, 430, 500));
      controls.update();
    },
    zoom(f) {
      camera.zoom = T.MathUtils.clamp(camera.zoom * f, 0.2, 7);
      camera.updateProjectionMatrix();
      paint();
    },
  };
}
