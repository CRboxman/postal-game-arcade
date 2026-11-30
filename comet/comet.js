"use strict";

(() => {
  const get = id => document.getElementById(id);
  const { W, H, center, railAt, railCenterAt, trayTop, guide } = ParcelMaps;
  const engine = ParcelPhysics;
  const model = MarbleCampaign;
  const canvas = get("field");
  const ctx = canvas.getContext("2d");
  const texture = new Image();
  const sound = makeFactorySound();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tables = [
    { level: model.levels[2], layout: { 1: "split" } },
    { level: model.levels[7], layout: { 6: "spring", 8: "switcher" } },
    { level: model.levels[11], layout: { 19: "points" } }
  ];
  const parts = {
    points: { stamp: "+4", fill: "#fac15b", shade: "#ba713e" },
    spring: { stamp: "↟", fill: "#d5a9f2", shade: "#8d5fa2" },
    split: { stamp: "••", fill: "#92dec6", shade: "#4b9e96" },
    switcher: { stamp: "⇆", fill: "#ff966a", shade: "#a65152" }
  };
  const fixed = { bumper: ["✹", "#f0ab5f"], vane: ["➜", "#a9df9e"], brake: ["≋", "#94cbe7"], stamp: ["✦", "#f6d06b"] };
  const colors = ["#ffe17f", "#9ceac1", "#f9948e", "#b5a0f4"];
  const ink = "#211620";
  const rounds = 3;
  const partButtons = [];
  const tableButtons = [...document.querySelectorAll("[data-table]")];
  const aimButtons = [...document.querySelectorAll("[data-aim]")];
  let table = 0;
  let run;
  let records = {};
  try { records = JSON.parse(localStorage.getItem("comet:comet-records")) || {}; } catch {}

  function begin(index) {
    table = index;
    const current = tables[table];
    run = { map: model.boardFor(current.level), layout: { ...current.layout }, selected: "points",
      aim: 0, turn: 0, sum: 0, used: false, finished: false, flight: null };
    render();
  }

  function render() {
    const { flight, used, finished, selected } = run;
    for (const [i, button] of tableButtons.entries()) {
      button.disabled = !!flight;
      button.setAttribute("aria-pressed", table === i);
    }
    for (const button of aimButtons) {
      button.disabled = !!flight || finished;
      button.setAttribute("aria-pressed", Number(button.dataset.aim) === run.aim);
    }
    for (const button of partButtons) {
      button.disabled = !!flight || finished || used;
      button.setAttribute("aria-pressed", selected === button.dataset.part);
    }
    get("score").textContent = run.sum;
    get("round").textContent = Math.min(run.turn + 1, rounds) + "/" + rounds;
    get("record").textContent = records[table] || 0;
    get("burst").hidden = true;
    get("volume").setAttribute("aria-pressed", sound.enabled);
    const note = finished ? "三投结束 · 本局 " + run.sum + " 分"
      : flight ? "弹珠滚动中"
        : used ? "机关已装上。准备发射。" : "选机关再点亮钉，或点已装机关挪动。";
    get("note").textContent = note + (run.map.updates && !flight && !finished ? " 障碍 +1。" : "");
    pace();
    get("nodes").replaceChildren();
    if (!flight && !used && !finished) {
      const slots = new Set([...Object.keys(run.layout).map(Number), ...tables[table].level.slots]);
      for (const i of slots) {
        const slot = run.map.slots[i];
        const installed = run.layout[i];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "node";
        button.dataset.slot = i;
        button.style.left = slot.x / W * 100 + "%";
        button.style.top = slot.y / H * 100 + "%";
        button.textContent = installed ? "" : "+";
        button.setAttribute("aria-label", installed ? "移动" + engine.parts[installed].name : "钉位 " + i);
        button.setAttribute("aria-pressed", selected === i);
        if (installed) button.dataset.installed = "";
        button.addEventListener("click", () => place(i));
        get("nodes").append(button);
      }
    }
    resize();
  }

  function place(index) {
    if (run.flight || run.used || run.finished) return;
    if (run.layout[index]) {
      run.selected = index;
    } else {
      if (typeof run.selected === "number") {
        run.layout[index] = run.layout[run.selected];
        delete run.layout[run.selected];
      } else {
        run.layout[index] = run.selected;
      }
      run.used = true;
      sound.unlock();
      sound.play("place");
    }
    render();
  }

  function pace() {
    get("launch-label").textContent = run.finished ? "再玩一局" : run.flight ? run.flight.fast ? "恢复原速 · 1×" : "快放 · 2×" : "放 3 颗弹珠";
  }

  function fire() {
    if (run.finished) return begin(table);
    if (run.flight) {
      run.flight.fast = !run.flight.fast;
      pace();
      return;
    }
    sound.unlock();
    const level = tables[table].level;
    const sim = engine.create({ ...model.options(level, run.map, run.layout, run.aim), count: 3,
      seed: engine.shotSeed(level.seed, run.turn) });
    const flight = { sim, prev: null, pending: 0, read: 0, effects: [], callout: 0, finished: 0, fast: false };
    run.flight = flight;
    render();
    function frame(now) {
      if (run.flight !== flight) return;
      flight.pending += Math.min(.04, (now - (flight.prev ?? now)) / 1000) * (flight.fast ? 2 : 1) * 1.2;
      flight.prev = now;
      while (flight.pending >= engine.step && !sim.done) {
        engine.update(sim);
        flight.pending -= engine.step;
      }
      for (; flight.read < sim.events.length; flight.read++) {
        const e = sim.events[flight.read];
        const cue = { launch: "launch", peg: "peg", drain: "drain", crate: "crate", spring: "spring", split: "split" }[e.kind];
        if (cue && !(flight.fast && cue === "peg")) sound.play(cue);
        if (e.chain >= 2 || e.kind === "crate") {
          get("burst").textContent = e.chain >= 2 ? "连锁 ×" + e.chain : "木箱碎了！";
          flight.callout = now + 740;
        }
        if (e.kind !== "peg" && (e.points || e.slot !== null)) flight.effects.push({ ...e, at: now });
      }
      get("score").textContent = run.sum + sim.score;
      get("burst").hidden = flight.callout <= now;
      flight.effects = flight.effects.filter(effect => now - effect.at < 620);
      paint(now);
      if (sim.done) {
        flight.finished ||= now;
        if (now - flight.finished > (motion.matches ? 130 : 410)) {
          run.sum += sim.score;
          run.turn++;
          run.finished = run.turn === rounds;
          run.flight = null;
          run.used = false;
          run.selected = "points";
          if (run.finished && run.sum > (records[table] || 0)) {
            records[table] = run.sum;
            try { localStorage.setItem("comet:comet-records", JSON.stringify(records)); } catch {}
          }
          if (!run.finished) run.map = model.boardFor(level, run.turn);
          render();
          return;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function disc(x, y, r, fill, edge, width = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
  }

  function box(x, y, w, h, radius, fill, edge, width = 2.4) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
  }

  function label(text, x, y, size, color = "#fff0c4", stroke = null) {
    ctx.font = "950 " + size + "px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.strokeText(text, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function line(points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function mount(slot, type, kick) {
    const { x, y } = slot;
    const part = parts[type];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.06 + kick * .15);
    ctx.scale(1 + kick * .18, 1 - kick * .1);
    box(-18, -15, 36, 34, 9, part.shade, ink, 3);
    box(-18, -18, 34, 32, 9, part.fill, ink, 3);
    line([[-10, -11], [-3, -12]], "#fff0c980", 3);
    label(part.stamp, 0, 0, 18, ink);
    ctx.restore();
  }

  function paint(now = performance.now()) {
    if (!run || !canvas.width || !canvas.height) return;
    const { map, layout, flight } = run;
    const sim = flight?.sim;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.fillStyle = "#352334";
    ctx.fillRect(0, 0, W, H);
    if (texture.complete && texture.naturalWidth) ctx.drawImage(texture, 0, 0, W, H);
    const left = map.rails.map(([y]) => [railAt(y, map.rails), y]);
    const right = map.rails.map(([y]) => [2 * railCenterAt(y, map.rails) - railAt(y, map.rails), y]);
    ctx.beginPath();
    ctx.moveTo(...left[0]);
    for (const point of [...left.slice(1), ...[...right].reverse()]) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = "#402a3780";
    ctx.fill();
    for (const rail of [left, right]) {
      line(rail, ink, 15);
      line(rail, "#d29552", 10);
      line(rail.map(([x, y]) => [x - 2, y - 1]), "#ffd985", 2);
    }
    const installed = new Set(Object.keys(layout).map(slot => map.slots[slot].node));
    for (const [i, p] of map.pins.entries()) {
      if (installed.has(i) || sim?.brokenCrates.has(i)) continue;
      if (!flight && map.updates?.includes(i)) disc(p.x, p.y, p.r + 8, "#b67a4e", "#ffc874");
      const { x, y, r, type } = p;
      if (type === "peg") {
        disc(x, y + 1, r + 2, "#281b28", "#a96b55");
        disc(x - 1.2, y - 1.8, 1.7, "#e6a976");
      } else if (type === "crate") {
        box(x - r, y - r, r * 2, r * 2, 4, "#bc794f", ink, 3);
        line([[x - 13, y - 13], [x + 13, y + 13]], "#f4bb70", 5);
        line([[x - 13, y + 13], [x + 13, y - 13]], "#f4bb70", 5);
      } else {
        const [mark, color] = fixed[type];
        disc(x, y + 2, r + 2, "#432b3d", ink);
        disc(x, y, r, color, ink);
        label(mark, x, y, 15, ink);
      }
    }
    const mouths = map.launchers ?? [{ x: center, y: 27, vx: 0, vy: 90, kind: "chute" }];
    mouths.forEach(mouth => {
      ctx.save();
      ctx.translate(mouth.x, mouth.y);
      const speed = engine.launchVelocity(mouth, run.aim);
      ctx.rotate(Math.atan2(speed.vy, speed.vx));
      box(-34, -13, 36, 26, 7, "#e47b51", ink, 3);
      box(-12, -15, 13, 30, 6, "#ffcf70", ink, 2.5);
      line([[-27, -6], [-17, -6]], "#ffe0a2", 2.5);
      ctx.restore();
    });
    if (!map.launchers) disc(guide.x, guide.y, guide.r, "#fedb77", ink);
    const best = Math.max(...map.bins.map(bin => bin.points));
    for (const bin of map.bins) {
      const gold = bin.points === best;
      box(bin.x + 2, trayTop, bin.width - 4, H - trayTop + 6, 8, gold ? "#ebaf5a" : "#415f57", ink, 3);
      line([[bin.x + 7, trayTop + 7], [bin.x + bin.width - 7, trayTop + 7]], gold ? "#ffd78a" : "#739887", 2);
      label("+" + bin.points, bin.x + bin.width / 2, trayTop + 27, 22, gold ? ink : "#f9eaca");
    }
    for (const [i, type] of Object.entries(layout)) {
      const impact = flight?.effects.findLast(effect => effect.slot === Number(i));
      mount(map.slots[i], type, impact ? Math.max(0, 1 - (now - impact.at) / 230) : 0);
    }
    for (const ball of sim?.balls ?? []) {
      const tint = colors[(ball.id - 1) % colors.length];
      if (!motion.matches) for (const [i, point] of ball.trail.entries()) {
        ctx.globalAlpha = (i + 1) / 12;
        disc(point[0], point[1], Math.max(2, (i + 1) * .82), tint);
      }
      ctx.globalAlpha = 1;
      if (ball.relief) disc(ball.x, ball.y, ball.radius + 3, "#f3c378", ink);
      disc(ball.x, ball.y, ball.radius, tint, ink, 2.6);
      disc(ball.x - 2.4, ball.y - 3.2, 2.1, "#fff9da");
    }
    for (const effect of flight?.effects ?? []) {
      const t = (now - effect.at) / 620;
      ctx.globalAlpha = 1 - t;
      const x = Math.max(25, Math.min(W - 25, effect.x));
      const y = Math.max(19, effect.y - 20 - t * 24);
      if (!motion.matches) for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3 + effect.tick * .1;
        const sx = x + Math.cos(angle) * (14 + t * 29);
        const sy = effect.y + Math.sin(angle) * (12 + t * 27);
        if (effect.kind === "crate") {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle + t * 4);
          box(-4, -2, 8, 5, 1.1, i % 2 ? "#e9b87a" : "#aa6346", ink, 1.2);
          ctx.restore();
        } else label(i % 2 ? "·" : "✦", sx, sy, 13 - t * 6, colors[i % colors.length]);
      }
      if (effect.points) label("+" + effect.points, x, y, 22, "#fff1c7", ink);
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(2.5, devicePixelRatio || 1);
    const w = Math.round(rect.width * ratio);
    const h = Math.round(rect.height * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    paint();
  }

  for (const [name, part] of Object.entries(parts)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.part = name;
    button.textContent = part.stamp;
    button.setAttribute("aria-label", engine.parts[name].name);
    button.addEventListener("click", () => { run.selected = name; render(); });
    get("parts").append(button);
    partButtons.push(button);
  }
  tableButtons.forEach((button, i) => button.addEventListener("click", () => { if (!run.flight && table !== i) begin(i); }));
  aimButtons.forEach(button => button.addEventListener("click", () => { run.aim = Number(button.dataset.aim); render(); }));
  get("launch").addEventListener("click", fire);
  get("volume").addEventListener("click", () => { sound.toggle(); get("volume").setAttribute("aria-pressed", sound.enabled); });
  texture.onload = () => paint();
  texture.src = "comet-liner.webp";
  new ResizeObserver(resize).observe(canvas);
  begin(0);
})();
