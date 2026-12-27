// The drawing in the "Visuals" section: a block figure with the effects of four modules.
// World units are blocks, y points up, angles are radians. Everything is a function of time, so a frame can be drawn for any moment.
(() => {
  const canvas = document.querySelector("[data-stage]");
  if (!canvas) return;
  const context = canvas.getContext("2d");
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const RUN_RADIUS = 1;
  const RUN_SPEED = 1.05;
  const JUMP_PERIOD = 2.2;
  const JUMP_TIME = 0.72;
  const JUMP_HEIGHT = 1.1;
  const CIRCLE_TIME = 1.3;
  const TRAIL_TIME = 1.1;
  const HEIGHT = 2;
  const effects = {};
  const camera = { yaw: 0.6, pitch: 0.3, spin: 0 };
  let [width, height] = [0, 0];
  let colors = {};
  let time = 1.15;

  function readColors() {
    const style = getComputedStyle(root);
    for (const key of ["accent", "deep", "text"]) colors[key] = style.getPropertyValue(`--${key}`).trim().split(/\s+/).map(Number);
  }

  const paint = ([red, green, blue], alpha = 1, light = 1) => `rgb(${red * light} ${green * light} ${blue * light} / ${alpha})`;

  function pose(moment) {
    const angle = moment * RUN_SPEED;
    const part = ((moment % JUMP_PERIOD) + JUMP_PERIOD) % JUMP_PERIOD / JUMP_TIME;
    return { x: Math.cos(angle) * RUN_RADIUS, y: part < 1 ? 4 * JUMP_HEIGHT * part * (1 - part) : 0, z: Math.sin(angle) * RUN_RADIUS, heading: -angle };
  }

  function project(x, y, z) {
    const [sinYaw, cosYaw, sinPitch, cosPitch] = [Math.sin(camera.yaw), Math.cos(camera.yaw), Math.sin(camera.pitch), Math.cos(camera.pitch)];
    const right = x * cosYaw - z * sinYaw;
    const away = x * sinYaw + z * cosYaw;
    const up = y - 1.25;
    const depth = away * cosPitch - up * sinPitch + 7.5;
    const scale = (Math.min(height * 1.8, width * 1.65)) / depth;
    return { x: width / 2 + right * scale, y: height * 0.5 - (up * cosPitch + away * sinPitch) * scale, depth };
  }

  function polygon(points, fill) {
    context.beginPath();
    points.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }

  const FACES = [
    [[0, 1, 3, 2], [-1, 0, 0]], [[4, 6, 7, 5], [1, 0, 0]], [[0, 4, 5, 1], [0, -1, 0]],
    [[2, 3, 7, 6], [0, 1, 0]], [[0, 2, 6, 4], [0, 0, -1]], [[1, 5, 7, 3], [0, 0, 1]],
  ];

  /** Faces of a box that turns by `swing` around its top edge, in the space of the figure. */
  function box(place, [x, y, z], [sx, sy, sz], color, swing = 0) {
    const [sinSwing, cosSwing, sinTurn, cosTurn] = [Math.sin(swing), Math.cos(swing), Math.sin(place.heading), Math.cos(place.heading)];
    const turn = (px, py, pz) => [px * cosTurn + pz * sinTurn, py, -px * sinTurn + pz * cosTurn];
    const corners = [];
    for (const ix of [-0.5, 0.5]) for (const iy of [-1, 0]) for (const iz of [-0.5, 0.5]) {
      const [py, pz] = [iy * sy * cosSwing - iz * sz * sinSwing, iy * sy * sinSwing + iz * sz * cosSwing];
      const [wx, wy, wz] = turn(x + ix * sx, y + py, z + pz);
      corners.push(project(place.x + wx, place.y + wy, place.z + wz));
    }
    return FACES.map(([indexes, [nx, ny, nz]]) => {
      const points = indexes.map((index) => corners[index]);
      const [a, b, c] = points;
      const [, up, forward] = [nx, ny * cosSwing - nz * sinSwing, ny * sinSwing + nz * cosSwing];
      const [lx, ly, lz] = turn(nx, up, forward);
      return { points, front: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), depth: points.reduce((sum, point) => sum + point.depth, 0) / 4,
        fill: paint(color, 1, 0.62 + 0.38 * Math.max(0, lx * -0.45 + ly * 0.8 + lz * -0.4)) };
    });
  }

  function drawFigure(place) {
    const swing = Math.sin(time * 8.5) * 0.75;
    const skin = colors.accent;
    const shirt = colors.deep;
    const dark = colors.deep.map((part) => part * 0.62);
    const faces = [
      ...box(place, [-0.13, 0.75, 0], [0.25, 0.75, 0.25], dark, swing), ...box(place, [0.13, 0.75, 0], [0.25, 0.75, 0.25], dark, -swing),
      ...box(place, [0, 1.5, 0], [0.5, 0.75, 0.25], shirt),
      ...box(place, [-0.375, 1.5, 0], [0.24, 0.75, 0.25], skin, -swing), ...box(place, [0.375, 1.5, 0], [0.24, 0.75, 0.25], skin, swing),
      ...box(place, [0, 2, 0], [0.5, 0.5, 0.5], skin),
      ...[-0.12, 0.12].flatMap((x) => box(place, [x, 1.79, 0.252], [0.11, 0.07, 0.01], dark)),
    ];
    faces.filter((face) => face.front > 0).sort((a, b) => b.depth - a.depth).forEach((face) => polygon(face.points, face.fill));
  }

  function ring(place, y, radius, segments = 48) {
    return Array.from({ length: segments + 1 }, (_, index) => {
      const angle = (index / segments) * Math.PI * 2;
      return project(place.x + Math.cos(angle) * radius, y, place.z + Math.sin(angle) * radius);
    });
  }

  function drawGround() {
    for (let x = -4; x <= 4; x += 0.5) for (let z = -4; z <= 4; z += 0.5) {
      const far = Math.hypot(x, z);
      if (far > 4) continue;
      const point = project(x, 0, z);
      context.fillStyle = paint(colors.text, 0.6 * (1 - far / 4));
      context.fillRect(point.x - 1, point.y - 1, 2, 2);
    }
    const place = pose(time);
    polygon(ring({ x: place.x, z: place.z }, 0, 0.42 - place.y * 0.12, 24), "rgb(0 0 0 / .35)");
  }

  const DRAW = {
    circle(amount) {
      const latest = Math.floor(time / JUMP_PERIOD) * JUMP_PERIOD;
      const age = (time - latest) / CIRCLE_TIME;
      if (age > 1) return;
      const place = pose(latest);
      const reach = 1 - (1 - age) ** 3;
      const [outer, inner] = [ring(place, 0.01, 0.25 + reach * 1.25), ring(place, 0.01, 0.1 + reach * 1.05)];
      for (let i = 0; i < outer.length - 1; i++) polygon([outer[i], outer[i + 1], inner[i + 1], inner[i]], paint(colors.accent, (1 - age) * 0.85 * amount));
    },
    trail(amount) {
      const count = 34;
      const edges = Array.from({ length: count + 1 }, (_, index) => {
        const place = pose(time - (index / count) * TRAIL_TIME);
        return [project(place.x, place.y + 0.1, place.z), project(place.x, place.y + 1.75, place.z)];
      });
      for (let i = 0; i < count; i++) polygon([edges[i][0], edges[i][1], edges[i + 1][1], edges[i + 1][0]], paint(colors.accent, (1 - i / count) ** 1.4 * 0.62 * amount));
    },
    target(amount, place, front) {
      const wave = time * 2.3;
      const level = place.y + HEIGHT / 2 + Math.sin(wave) * HEIGHT * 0.46;
      const tail = Math.cos(wave) * 0.5;
      const [line, edge, middle] = [ring(place, level, 0.68), ring(place, level - tail, 0.68), project(place.x, level, place.z).depth];
      for (let i = 0; i < line.length - 1; i++) {
        if (line[i].depth < middle !== front) continue;
        const fade = context.createLinearGradient(line[i].x, line[i].y, edge[i].x, edge[i].y);
        fade.addColorStop(0, paint(colors.accent, 0.62 * amount));
        fade.addColorStop(1, paint(colors.accent, 0));
        polygon([line[i], line[i + 1], edge[i + 1], edge[i]], fade);
        context.beginPath();
        context.moveTo(line[i].x, line[i].y);
        context.lineTo(line[i + 1].x, line[i + 1].y);
        context.strokeStyle = paint([255, 255, 255], amount);
        context.lineWidth = 2.5;
        context.stroke();
      }
    },
    hat(amount, place) {
      const rim = ring(place, place.y + 2, 0.62, 30);
      const top = project(place.x, place.y + 2.34, place.z);
      const sides = rim.slice(0, -1).map((point, index) => ({ points: [point, rim[index + 1], top], depth: point.depth, index }));
      sides.sort((a, b) => b.depth - a.depth);
      for (const { points, index } of sides) {
        polygon(points, paint(colors.accent, 0.5 * amount, 0.72 + 0.28 * Math.sin((index / 30) * Math.PI * 2 + 2)));
      }
      context.beginPath();
      rim.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
      context.strokeStyle = paint([255, 255, 255], 0.75 * amount);
      context.lineWidth = 1.5;
      context.stroke();
    },
  };

  function draw() {
    context.clearRect(0, 0, width, height);
    const place = pose(time);
    const shown = (name) => effects[name].amount > 0.01;
    drawGround();
    if (shown("circle")) DRAW.circle(effects.circle.amount);
    if (shown("trail")) DRAW.trail(effects.trail.amount);
    if (shown("target")) DRAW.target(effects.target.amount, place, false);
    drawFigure(place);
    if (shown("hat")) DRAW.hat(effects.hat.amount, place);
    if (shown("target")) DRAW.target(effects.target.amount, place, true);
  }

  let frame = 0;
  let last = 0;
  let visible = false;
  let grabbed = null;
  function tick(now) {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!calm.matches) time += seconds;
    if (!grabbed) {
      camera.yaw += (camera.spin + (calm.matches ? 0 : 0.12)) * seconds;
      camera.spin *= Math.exp(-2.6 * seconds);
    }
    for (const effect of Object.values(effects)) effect.amount += (Number(effect.on) - effect.amount) * (calm.matches ? 1 : 1 - Math.exp(-11 * seconds));
    draw();
    frame = visible && (!calm.matches || grabbed || Math.abs(camera.spin) > 0.01) ? requestAnimationFrame(tick) : 0;
  }
  function run() {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  document.querySelectorAll("[data-effect]").forEach((button) => {
    const effect = { on: button.getAttribute("aria-pressed") === "true", amount: 0 };
    effect.amount = Number(effect.on);
    effects[button.dataset.effect] = effect;
    button.addEventListener("click", () => {
      effect.on = !effect.on;
      button.setAttribute("aria-pressed", String(effect.on));
      run();
    });
  });

  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    grabbed = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    camera.spin = 0;
    run();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!grabbed) return;
    const [moved, seconds] = [(event.clientX - grabbed.x) * -0.008, Math.max(event.timeStamp - grabbed.at, 1) / 1000];
    camera.yaw += moved;
    camera.pitch = Math.min(0.95, Math.max(0.05, camera.pitch + (event.clientY - grabbed.y) * 0.004));
    camera.spin = camera.spin * 0.6 + Math.max(-9, Math.min(9, moved / seconds)) * 0.4;
    grabbed = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  });
  const release = (event) => {
    if (!grabbed) return;
    if (event.timeStamp - grabbed.at > 80) camera.spin = 0; // Held still before letting go.
    grabbed = null;
    run();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  new ResizeObserver(() => {
    const density = Math.min(devicePixelRatio, 2);
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    [canvas.width, canvas.height] = [width * density, height * density];
    context.setTransform(density, 0, 0, density, 0, 0);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  new MutationObserver(() => { readColors(); draw(); }).observe(root, { attributes: true, attributeFilter: ["style"] });
  readColors();
})();
