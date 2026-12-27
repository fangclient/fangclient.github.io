(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- Links that are not known yet stay hidden ----------
  document.querySelectorAll("[data-link]").forEach((node) => {
    const url = window.FANG_LINKS[node.dataset.link];
    if (url) node.href = url;
    node.hidden = !url;
  });
  document.querySelectorAll("[data-needs]").forEach((node) => { node.hidden = !window.FANG_LINKS[node.dataset.needs]; });
  document.querySelectorAll("[data-version]").forEach((node) => { node.textContent = window.FANG_DATA.version; });

  // ---------- Sections appear once ----------
  const reveals = document.querySelectorAll("[data-reveal]");
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      target.classList.add("seen");
      // Afterwards the element gets its own transitions back.
      setTimeout(() => target.classList.add("done"), 1300);
    }
  }, { rootMargin: "0px 0px -9% 0px" });
  reveals.forEach((node) => seen.observe(node));

  // ---------- Springs: critically damped, retargeted from the current value and speed ----------
  function spring(value, response, render) {
    const state = { value, target: value, speed: 0, response, render };
    state.step = (seconds) => {
      const omega = (2 * Math.PI) / state.response;
      const offset = state.value - state.target;
      const pull = (state.speed + omega * offset) * seconds;
      const decay = Math.exp(-omega * seconds);
      state.value = state.target + (offset + pull) * decay;
      state.speed = (state.speed - omega * pull) * decay;
      if (Math.abs(state.value - state.target) < 0.005 && Math.abs(state.speed) < 0.05) {
        state.value = state.target;
        state.speed = 0;
        return false;
      }
      return true;
    };
    return state;
  }

  function animate(springs, render) {
    let frame = 0;
    let last = 0;
    const tick = (time) => {
      const seconds = Math.min((time - last) / 1000, 0.032);
      last = time;
      const moving = springs.map((item) => item.step(seconds)).some(Boolean);
      render();
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    return () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
  }

  // ---------- The drop in the navigation: its leading edge is faster, so it stretches like liquid ----------
  const nav = document.querySelector(".nav");
  const drop = nav.querySelector(".drop");
  const current = nav.querySelector("[aria-current]");
  const left = spring(0, 0.4);
  const right = spring(0, 0.4);
  const drawDrop = () => {
    drop.style.transform = `translateX(${left.value}px)`;
    drop.style.width = `${Math.max(0, right.value - left.value)}px`;
  };
  const runDrop = animate([left, right], drawDrop);
  function moveDrop(link, jump) {
    if (!link) { drop.style.opacity = 0; return; }
    const [from, to] = [link.offsetLeft, link.offsetLeft + link.offsetWidth];
    const hidden = drop.style.opacity !== "1";
    const forward = from > left.target;
    [left.response, right.response] = forward ? [0.52, 0.27] : [0.27, 0.52];
    [left.target, right.target] = [from, to];
    if (jump || hidden || calm.matches) {
      [left.value, right.value, left.speed, right.speed] = [from, to, 0, 0];
      drawDrop();
    } else runDrop();
    drop.style.opacity = 1;
  }
  moveDrop(current, true);
  document.fonts.ready.then(() => moveDrop(current, true));
  addEventListener("resize", () => moveDrop(current, true));
  nav.addEventListener("pointerover", (event) => {
    const link = event.target.closest("a");
    if (link && event.pointerType === "mouse") moveDrop(link);
  });
  nav.addEventListener("pointerleave", () => moveDrop(current));
  nav.addEventListener("focusin", (event) => moveDrop(event.target.closest("a")));
  nav.addEventListener("focusout", () => moveDrop(current));

  // ---------- The menu leans towards the pointer ----------
  const columns = document.querySelector("[data-gui]");
  if (columns && mouse.matches && !calm.matches) {
    const leanX = spring(0, 0.7);
    const leanY = spring(0, 0.7);
    const run = animate([leanX, leanY], () => {
      columns.style.transform = leanX.value || leanY.value ? `rotateX(${leanX.value}deg) rotateY(${leanY.value}deg)` : "";
    });
    const wide = matchMedia("(min-width: 1101px)");
    const hero = columns.closest(".hero");
    hero.addEventListener("pointermove", (event) => {
      if (!wide.matches) return;
      const box = columns.getBoundingClientRect();
      // Over the menu itself it lies flat: text and switches must not move under the pointer.
      const inside = event.clientY > box.top - 10;
      leanX.target = inside ? 0 : (event.clientY / innerHeight - 0.5) * -5;
      leanY.target = inside ? 0 : (event.clientX / innerWidth - 0.5) * 7;
      run();
    }, { passive: true });
    const rest = () => { leanX.target = leanY.target = 0; run(); };
    hero.addEventListener("pointerleave", rest);
    addEventListener("scroll", rest, { passive: true });
  }

  // ---------- Loader console ----------
  const steps = document.querySelectorAll("[data-step]");
  const answer = document.querySelector("[data-answer]");
  steps.forEach((step) => step.addEventListener("click", () => {
    steps.forEach((other) => other.setAttribute("aria-pressed", String(other === step)));
    document.querySelectorAll("[data-row]").forEach((row) => row.classList.toggle("lit", row.dataset.row === step.dataset.step));
    answer.textContent = step.dataset.says;
  }));
  document.querySelector('[data-step][aria-pressed="true"]')?.click();
})();
