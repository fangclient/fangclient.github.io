// The built-in client themes recolor the whole site. The choice is kept in localStorage and applied in <head>.
(() => {
  const { themes } = window.FANG_DATA;
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const holder = document.querySelector("[data-themes]");
  const rgb = (color) => color.slice(0, 3).join(" ");

  function luminance([red, green, blue]) {
    const [r, g, b] = [red, green, blue].map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function apply(theme) {
    for (const key of ["accent", "deep", "title", "text", "fill", "outline", "ground"]) root.style.setProperty(`--${key}`, rgb(theme[key]));
    root.style.setProperty("--ink", luminance(theme.accent) > 0.18 ? "#0b0b12" : "#fff");
    try {
      localStorage.setItem("fang-theme", JSON.stringify({ name: theme.name, css: root.style.cssText }));
    } catch {} // Storage can be off; the theme then lasts until the page is closed.
    mark(theme.name);
  }

  function mark(name) {
    holder?.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.name === name)));
  }

  function choose(theme, button, event) {
    if (!document.startViewTransition || calm.matches) return apply(theme);
    const box = button.getBoundingClientRect();
    // A keyboard click has no coordinates.
    const [x, y] = event.detail ? [event.clientX, event.clientY] : [box.left + box.width / 2, box.top + box.height / 2];
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const spread = { "--x": `${x}px`, "--y": `${y}px`, "--reach": `${reach}px` };
    root.classList.add("theming");
    const transition = document.startViewTransition(() => {
      apply(theme);
      for (const [key, value] of Object.entries(spread)) root.style.setProperty(key, value);
    });
    choose.current = transition;
    transition.finished.finally(() => {
      if (choose.current === transition) root.classList.remove("theming");
    });
    transition.ready.catch(() => {}); // A newer choice skips this one.
  }

  if (!holder) return;
  holder.replaceChildren(...themes.map((theme, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme";
    button.dataset.name = theme.name;
    button.innerHTML = `<svg viewBox="270 190 480 650" aria-hidden="true"><defs><linearGradient id="theme-${index}" x1="0" y1="0" x2="0" y2="1">`
      + `<stop stop-color="rgb(${rgb(theme.deep)})"/><stop offset=".85" stop-color="rgb(${rgb(theme.accent)})"/></linearGradient></defs>`
      + `<use href="#fang" fill="url(#theme-${index})"/></svg><span></span>`;
    button.querySelector("span").textContent = theme.name;
    button.addEventListener("click", (event) => choose(theme, button, event));
    return button;
  }));
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("fang-theme")); } catch {}
  mark(themes.some(({ name }) => name === saved?.name) ? saved.name : themes[0].name);
})();
