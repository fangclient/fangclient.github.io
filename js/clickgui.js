// A working copy of the client menu. Modules, descriptions and settings come from client-data.js.
(() => {
  const { modules } = window.FANG_DATA;
  const PANELS = [["Combat", "Combat"], ["Movement", "Movement"], ["Render", "Visuals"], ["Player", "Player"], ["Misc", "Misc"]];
  const TITLES = Object.fromEntries(PANELS);
  const ENABLED = new Set(["Attack Aura", "Auto Totem", "Auto Sprint", "No Slow", "Arrows", "Full Bright", "Hud", "Target ESP", "Auto Armor", "Inventory Move", "Discord RPC", "Better Chat"]);
  const OPENED = new Set(["Arrows", "Auto Sprint", "Auto Armor"]);
  const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/></svg>';

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (tag === "button") node.type = "button";
    return node;
  }

  const flip = (button) => button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));

  function createSetting(setting) {
    const node = create("div", "setting");
    if (setting.type === "toggle") {
      const button = create("button", "setting-toggle", setting.label);
      button.setAttribute("aria-pressed", String(setting.value));
      button.append(create("span", "switch"));
      button.addEventListener("click", () => flip(button));
      node.append(button);
      return node;
    }
    if (setting.type === "number") {
      const digits = Math.min(2, (String(setting.step).split(".")[1] ?? "").length);
      const line = create("label", "setting-line", setting.label);
      const value = create("span");
      const input = create("input");
      Object.assign(input, { type: "range", min: setting.min, max: setting.max, step: setting.step, value: setting.value });
      input.setAttribute("aria-label", setting.label);
      const show = () => {
        value.textContent = Number(input.value).toFixed(digits);
        input.style.setProperty("--part", `${((input.value - setting.min) / (setting.max - setting.min)) * 100}%`);
      };
      input.addEventListener("input", show);
      show();
      line.append(value);
      node.append(line, input);
      return node;
    }
    const options = create("div", "options");
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", setting.label);
    for (const option of setting.options) {
      const single = setting.type === "mode";
      const button = create("button", "option", single ? option : option.label);
      button.setAttribute("aria-pressed", String(single ? option === setting.value : option.value));
      button.addEventListener("click", () => {
        if (!single) return flip(button);
        for (const other of options.children) other.setAttribute("aria-pressed", String(other === button));
      });
      options.append(button);
    }
    node.append(create("div", "", setting.label), options);
    return node;
  }

  function createModule(module) {
    const node = create("div", "module");
    const head = create("div", "module-head");
    const name = create("button", "module-name", module.name);
    const setEnabled = (on) => {
      node.classList.toggle("on", on);
      name.setAttribute("aria-pressed", String(on));
    };
    setEnabled(ENABLED.has(module.name));
    name.addEventListener("click", () => setEnabled(!node.classList.contains("on")));
    head.append(name);
    node.append(head);
    if (module.settings.length) {
      const gear = create("button", "gear");
      gear.innerHTML = GEAR;
      gear.setAttribute("aria-label", `Настройки ${module.name}`);
      const settings = create("div", "settings");
      const inner = create("div", "settings-inner");
      settings.append(inner);
      const setOpen = (open) => {
        if (open && !inner.childElementCount) {
          inner.append(...module.settings.map(createSetting));
          void settings.offsetHeight; // The first opening needs a start height to animate from.
        }
        settings.classList.toggle("open", open);
        gear.setAttribute("aria-expanded", String(open));
      };
      setOpen(OPENED.has(module.name));
      gear.addEventListener("click", () => setOpen(!settings.classList.contains("open")));
      head.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        setOpen(!settings.classList.contains("open"));
      });
      head.append(gear);
      node.append(settings);
    }
    return node;
  }

  const normalize = (text) => text.toLowerCase().replaceAll(/\s/g, "");

  const gui = document.querySelector("[data-gui]");
  if (gui) {
    const about = document.querySelector("[data-gui-about]");
    const rows = new Map();
    const columns = PANELS.map(([category, title]) => {
      const column = create("section", "column glass");
      column.setAttribute("aria-label", title);
      const list = create("div", "list");
      const empty = create("p", "empty", "Ничего не найдено");
      empty.hidden = true;
      for (const module of modules.filter((item) => item.category === category)) {
        const row = createModule(module);
        const tell = () => { about.textContent = module.description; };
        row.addEventListener("pointerenter", tell);
        row.addEventListener("focusin", tell);
        rows.set(row, normalize(module.name));
        list.append(row);
      }
      list.append(empty);
      column.append(create("span", "shine"), create("h3", "", title), list);
      return column;
    });
    gui.replaceChildren(...columns);
    document.addEventListener("pointerdown", ({ target }) => gui.classList.toggle("active", gui.contains(target)));
    gui.addEventListener("focusin", () => gui.classList.add("active"));
    gui.addEventListener("pointerleave", ({ pointerType }) => { if (pointerType === "mouse") gui.classList.remove("active"); });
    document.dispatchEvent(new CustomEvent("fang:glass", { detail: columns }));
    document.querySelector("[data-gui-search]").addEventListener("input", ({ target }) => {
      const query = normalize(target.value);
      for (const [row, name] of rows) row.hidden = !name.includes(query);
      for (const column of columns) column.querySelector(".empty").hidden = Boolean(column.querySelector(".module:not([hidden])"));
      if (query) columns.find((column) => column.querySelector(".empty").hidden)?.scrollIntoView({ block: "nearest", inline: "start" });
    });
  }

  const tuner = document.querySelector("[data-tuner]");
  if (tuner) {
    const module = modules.find(({ name }) => name === tuner.dataset.tuner);
    const inner = create("div", "settings-inner");
    inner.tabIndex = 0;
    inner.setAttribute("role", "region");
    inner.setAttribute("aria-label", `Настройки ${module.name}`);
    inner.append(...module.settings.map(createSetting));
    tuner.append(create("h3", "", module.name), create("p", "", module.description), inner);
  }

  document.querySelectorAll("[data-about]").forEach((node) => {
    node.textContent = modules.find(({ name }) => name === node.dataset.about).description;
  });

  const names = document.querySelector("[data-names]");
  if (names) {
    const told = document.querySelector("[data-told]");
    const buttons = modules.filter(({ category }) => category === names.dataset.names).map((module) => {
      const button = create("button", "", module.name);
      const select = () => {
        for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
        told.textContent = module.description;
      };
      button.addEventListener("click", select);
      button.addEventListener("focus", select);
      button.addEventListener("pointerenter", ({ pointerType }) => { if (pointerType === "mouse") select(); });
      return button;
    });
    names.replaceChildren(...buttons);
    buttons.find((button) => button.textContent === "Elytra Booster").click();
  }

  const catalog = document.querySelector("[data-catalog]");
  if (catalog) {
    const SHOWN = 18;
    const search = document.querySelector("[data-catalog-search]");
    const filters = document.querySelector("[data-filters]");
    const more = document.querySelector("[data-more]");
    const count = document.querySelector("[data-count]");
    let category = "";
    let all = false;
    const show = () => {
      const query = normalize(search.value);
      const found = modules.filter((module) => (!category || module.category === category) && normalize(module.name + module.description).includes(query));
      const visible = all ? found : found.slice(0, SHOWN);
      catalog.replaceChildren(...visible.map((module) => {
        const item = create("li");
        item.append(create("h3", "", module.name), create("p", "", module.description));
        return item;
      }));
      count.textContent = found.length ? "" : "Такого модуля нет. Попробуй другое слово.";
      more.hidden = visible.length === found.length;
      more.textContent = `Показать все ${found.length}`;
    };
    filters.replaceChildren(...[["", "Все"], ...PANELS].map(([key, title]) => {
      const button = create("button", "", `${title} ${key ? modules.filter((module) => module.category === key).length : modules.length}`);
      button.setAttribute("aria-pressed", String(key === category));
      button.addEventListener("click", () => {
        category = key;
        for (const other of filters.children) other.setAttribute("aria-pressed", String(other === button));
        all = false;
        show();
      });
      return button;
    }));
    search.addEventListener("input", show);
    more.addEventListener("click", () => {
      const next = catalog.childElementCount;
      all = true;
      show();
      catalog.children[next].tabIndex = -1;
      catalog.children[next].focus({ preventScroll: true });
    });
    show();
  }
})();
