// Liquid glass: bends the page behind an element near its edges, the way a thick piece of glass does.
// Only Chromium runs SVG filters inside backdrop-filter. Other browsers accept the syntax but draw nothing,
// so support is decided by the engine and everyone else keeps the plain blur from site.css.
(() => {
  const SVG = "http://www.w3.org/2000/svg";
  const chromium = navigator.userAgentData?.brands.some(({ brand }) => brand === "Chromium") ?? false;
  const opaque = matchMedia("(prefers-reduced-transparency: reduce)").matches;
  const plain = new URLSearchParams(location.search).has("plain-glass");
  if (chromium && !opaque && !plain) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    document.body.append(svg);
    const filters = new Map();

    /** Red moves the backdrop along x, green along y; 128 leaves it in place. */
    function displacementMap(width, height, radius, bezel) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      const image = context.createImageData(width, height);
      const [halfWidth, halfHeight] = [width / 2, height / 2];
      for (let y = 0, i = 0; y < height; y++) {
        for (let x = 0; x < width; x++, i += 4) {
          const [px, py] = [x + 0.5 - halfWidth, y + 0.5 - halfHeight];
          const [qx, qy] = [Math.abs(px) - halfWidth + radius, Math.abs(py) - halfHeight + radius];
          const corner = qx > 0 && qy > 0;
          const depth = radius - (corner ? Math.hypot(qx, qy) : Math.max(qx, qy));
          let [dx, dy] = [0, 0];
          if (depth < bezel) {
            const edge = 1 - Math.max(depth, 0) / bezel;
            const bend = 1 - Math.sqrt(1 - edge * edge);
            const [nx, ny] = corner ? [qx / Math.hypot(qx, qy), qy / Math.hypot(qx, qy)] : qx > qy ? [1, 0] : [0, 1];
            [dx, dy] = [-Math.sign(px) * nx * bend, -Math.sign(py) * ny * bend];
          }
          image.data[i] = 128 + dx * 127;
          image.data[i + 1] = 128 + dy * 127;
          image.data[i + 2] = 128;
          image.data[i + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
      return canvas.toDataURL();
    }

    function element(name, attributes, parent) {
      const node = document.createElementNS(SVG, name);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      parent.append(node);
      return node;
    }

    function filterFor(width, height, radius) {
      const id = `glass-${width}-${height}-${radius}`;
      if (!filters.has(id)) {
        const bezel = Math.min(26, height / 2, width / 2);
        const area = { x: 0, y: 0, width, height };
        const filter = element("filter", { id, ...area, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, svg);
        element("feImage", { ...area, href: displacementMap(width, height, radius, bezel), preserveAspectRatio: "none", result: "map" }, filter);
        element("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: bezel * 3.2, xChannelSelector: "R", yChannelSelector: "G" }, filter);
        filters.set(id, filter);
      }
      return id;
    }

    function refract(target) {
      const [width, height] = [target.offsetWidth, target.offsetHeight];
      if (!width || !height) return;
      const radius = Math.round(Math.min(Number.parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0, width / 2, height / 2));
      const id = filterFor(width, height, radius);
      target.dataset.filter = id;
      target.style.backdropFilter = `url(#${id}) blur(var(--glass-blur)) saturate(1.6)`;
    }

    const pending = new Set();
    let timer = 0;
    const observer = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        if (target.dataset.filter) pending.add(target);
        else refract(target);
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        pending.forEach(refract);
        pending.clear();
        const used = new Set(Array.from(document.querySelectorAll("[data-filter]"), (node) => node.dataset.filter));
        for (const [id, filter] of filters) {
          if (used.has(id)) continue;
          filter.remove();
          filters.delete(id);
        }
      }, 120);
    });
    document.querySelectorAll("[data-refract]").forEach((node) => observer.observe(node));
    // The menu columns are created later by clickgui.js.
    document.addEventListener("fang:glass", ({ detail }) => detail.forEach((node) => observer.observe(node)));
  }

  // The highlight follows the pointer across the glass it is over.
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", (event) => {
      const glass = event.target.closest?.(".glass");
      const shine = glass?.querySelector(":scope > .shine");
      if (!shine) return;
      const box = glass.getBoundingClientRect();
      shine.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px) translate(-50%, -50%)`;
    }, { passive: true });
  }
})();
