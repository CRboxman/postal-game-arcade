"use strict";

(() => {
  const model = ParcelChapters;
  const physics = ParcelPhysics;
  const maps = ParcelMaps;
  const key = "marble-playground-chapter-runs-v1";
  const element = name => document.getElementById("run-" + name);
  const shell = document.getElementById("chapter-run");
  const home = document.getElementById("dispatch");
  const canvas = element("canvas");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = makeCampaignStage(shell, element("atmosphere"), motion);
  const sound = makeFactorySound();
  const soundCues = { peg: "peg", crate: "crate", switcher: "link", spring: "spring", score: "place", drain: "drain", coil: "spring" };
  const descriptions = {
    points: "撞中 +4", spring: "向上弹一次", switcher: "交替拨向两侧", coil: "接刚撞机关的球", amplify: "碰钉、计分翻倍", ball: "只加在这一投"
  };
  let library = load();
  let run = null;
  let map = null;
  let pending = null;
  let suggestions = [];
  let flight = null;
  let showTrail = true;
  let saving = true;
  const draw = makeFactoryBoard(canvas, () => paint());

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data?.runs && data.records) return data;
    } catch {}
    return { runs: {}, records: {} };
  }

  function save(next) {
    if (run === next) return;
    run = next;
    if (saving) library = load();
    library.runs[run.id] = run;
    if (run.phase === "result") {
      const record = library.records[run.id] ?? { best: 0, medal: false };
      library.records[run.id] = { best: Math.max(record.best, model.score(run)), medal: record.medal || model.award(run) };
    }
    try { localStorage.setItem(key, JSON.stringify(library)); }
    catch { saving = false; }
  }

  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, click, className = "soft-button") {
    const node = make("button", text, className);
    node.type = "button";
    node.addEventListener("click", click);
    return node;
  }

  function syncSound() {
    element("audio").setAttribute("aria-pressed", String(sound.enabled));
  }

  function title(text) {
    element("title").textContent = text;
    element("title").focus({ preventScroll: true });
  }

  function list() {
    run = null;
    map = null;
    flight = null;
    pending = null;
    suggestions = [];
    shell.hidden = false;
    home.hidden = true;
    element("play").hidden = true;
    element("result").hidden = true;
    element("chapters").hidden = false;
    element("back").setAttribute("aria-label", "返回首页");
    stage.theme("mint");
    title("自由选章");
    const cards = Object.entries(model.chapters).map(([id, chapter]) => {
      const stats = library.records[id];
      const current = library.runs[id];
      const saved = current?.phase === "result" ? "查看上局" : current ? `继续 · 第 ${current.round} 投` : "开始一局";
      const article = make("article", "", "run-chapter");
      article.dataset.theme = chapter.theme;
      const icon = make("span", chapter.icon, "run-chapter-icon");
      icon.setAttribute("aria-hidden", "true");
      const summary = make("div", "", "run-chapter-copy");
      summary.append(make("h2", chapter.title), make("p", chapter.description));
      if (stats?.best) summary.append(make("small", `最高 ${stats.best} 分${stats.medal ? " · 已获勋章" : ""}`));
      const open = button(saved, () => openRun(id), "soft-button run-chapter-open");
      open.dataset.chapter = id;
      open.setAttribute("aria-label", chapter.title + " · " + saved);
      article.append(icon, summary, open);
      return article;
    });
    element("chapters").replaceChildren(...cards);
    window.scrollTo(0, 0);
  }

  function randomSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }

  function openRun(id, seed) {
    if (seed !== undefined || !library.runs[id]) save(model.start(id, seed ?? randomSeed()));
    else run = library.runs[id];
    map = model.board(id, run.revealed);
    flight = null;
    pending = null;
    showTrail = true;
    element("chapters").hidden = true;
    element("back").setAttribute("aria-label", "返回章节");
    stage.theme(model.chapters[id].theme);
    title(model.chapters[id].title);
    render();
    window.scrollTo(0, 0);
  }

  function boardPosition(index) {
    const { x, row } = map.slots[index];
    const offset = x - maps.center;
    const side = offset < 0 ? "左" : "右";
    const column = Math.ceil(Math.abs(offset) / map.pitch);
    return `第 ${row + 1} 排 · ${offset === 0 ? "正中" : side + " " + column}`;
  }

  function size() {
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function paint(now = performance.now()) {
    if (!run || element("play").hidden) return;
    const sim = flight?.sim;
    const last = run.shots.at(-1);
    const previous = map.slots[run.revealed.previous];
    draw({
      map, simTick: sim?.tick ?? 0, launchAim: flight?.shot?.aim ?? run.aim, showAim: true,
      pinKicks: flight?.pins, launcherKicks: flight?.mouths,
      brokenCrates: sim?.brokenCrates ?? (run.phase === "review" ? new Set(last.broken) : null),
      layout: flight?.shot?.layout ?? model.layoutFor(run), suggested: suggestions[0]?.index, selected: pending,
      balls: sim?.balls ?? [], held: {}, reserve: {}, effects: flight?.effects ?? [], active: [], idle: !flight, paths: [],
      routePreview: !flight && run.phase === "review" && showTrail ? last.routes : null,
      refreshedPins: !flight && run.phase !== "review" ? map.updates : null,
      previousPin: !flight && run.phase !== "review" ? previous : null,
      stageWave: flight ? stage.frame(now) : null, now, animate: !motion.matches, shake: !motion.matches && !!flight
    });
  }

  function renderScore(live = 0) {
    const previous = flight?.replay ? run.shots.slice(0, flight.shot.round - 1) : run.shots;
    const score = previous.reduce((total, shot) => total + shot.score, live);
    const target = model.chapters[run.id].goal;
    const meter = element("meter");
    element("score").textContent = score;
    element("target").textContent = target;
    meter.setAttribute("aria-valuenow", Math.min(score, target));
    meter.setAttribute("aria-valuemax", target);
    meter.style.setProperty("--run-progress", Math.min(score / target, 1));
    const milestone = !flight && run.phase === "review" && (run.round === 2 || run.round === 4);
    element("pace").textContent = score >= target ? "已达标" : milestone ? `还差 ${target - score} 分` : "";
  }

  function selectCard(type) {
    if (type === model.ballCard) return confirm(type);
    pending = pending === type ? null : type;
    suggestions = pending ? model.recommendations(run, map, pending) : [];
    render();
    element("cards").querySelector(`[data-part="${type}"]`)?.focus({ preventScroll: true });
  }

  function confirm(type, index) {
    const next = model.choose(run, type, index);
    if (next === run) return;
    sound.unlock();
    sound.play("place");
    save(next);
    pending = null;
    suggestions = [];
    render();
    window.scrollTo(0, 0);
    element("primary").focus({ preventScroll: true });
  }

  function renderDraft() {
    const draft = element("draft");
    draft.hidden = !!flight || run.phase !== "draft";
    draft.toggleAttribute("data-placement", !!pending);
    if (draft.hidden) {
      element("sockets").replaceChildren();
      return;
    }
    const cards = element("cards");
    cards.replaceChildren(...model.cards(run).map(type => {
      const part = physics.parts[type];
      const card = button("", () => selectCard(type), "soft-button run-card");
      card.dataset.part = type;
      card.setAttribute("aria-pressed", String(pending === type));
      if (part) {
        const img = make("img");
        img.src = `parts/${type}.webp`;
        img.alt = "";
        card.append(img);
      } else {
        const ball = make("span", "＋", "run-ball-art");
        ball.setAttribute("aria-hidden", "true");
        card.append(ball);
      }
      card.append(make("strong", part?.name ?? "加一球"), make("small", descriptions[type]));
      return card;
    }));
    const refresh = element("refresh");
    refresh.textContent = `换牌 · ${run.refreshes}/${model.freeRefreshes}`;
    refresh.disabled = !model.canRefresh(run);
    refresh.title = run.refreshes === 0 ? "本局换牌已用完" : refresh.disabled ? "已没有新的牌组" : "换一组候选";

    const positions = element("positions");
    positions.hidden = !pending;
    const choiceButtons = suggestions.map(({ index, expected }, i) => {
      const position = boardPosition(index);
      const old = run.layout[index];
      const action = old ? `换下${physics.parts[old].name}` : expected ? "有机会撞到" : "空安装位";
      const target = button("", () => confirm(pending, index), "soft-button run-position");
      target.dataset.index = index;
      const heading = make("strong");
      heading.append(make("span", i === 0 ? "A" : "B", "run-position-key"), position);
      target.append(heading, make("small", action));
      return target;
    });
    positions.replaceChildren(...choiceButtons);
    element("sockets").replaceChildren(...(pending ? model.legalSlots(map, run.layout, pending) : []).map(index => {
      const { x, y } = map.slots[index];
      const suggestion = suggestions.findIndex(candidate => candidate.index === index);
      const old = run.layout[index];
      const label = old ? `换下${physics.parts[old].name}` : `安装${physics.parts[pending].name}`;
      const target = button(suggestion === 0 ? "A" : suggestion === 1 ? "B" : "", () => confirm(pending, index), "run-socket");
      target.style.left = `${x / maps.W * 100}%`;
      target.style.top = `${y / maps.H * 100}%`;
      target.dataset.index = index;
      if (suggestion >= 0) target.dataset.suggested = "";
      if (old) target.dataset.replace = "";
      const slot = map.slots[index];
      const column = map.pins.filter(pin => pin.row === slot.row && pin.x <= x).length;
      target.setAttribute("aria-label", `第 ${slot.row + 1} 排第 ${column} 位 · ${label}`);
      return target;
    }));
  }

  function note() {
    if (!saving) return "浏览器未能保存。本次打开期间仍可继续玩。";
    if (flight?.replay) return "正在重放原来的球路。";
    if (flight) return "弹珠正在滚动";
    if (run.phase === "review") return run.round === 2 || run.round === 4 ? model.score(run) >= model.chapters[run.id].goal ? "已达标，余下几投可以冲纪录。" : "看完球路再准备下一投。" : "";
    if (run.phase === "ready") {
      if (run.pick.type === model.ballCard) return "这一投多发一颗，机关保持原位。";
      const name = physics.parts[run.pick.type].name;
      const old = run.layout[run.pick.index];
      return old ? `${name}已换下${physics.parts[old].name}。` : `${name}已装好。`;
    }
    if (pending) return Object.keys(run.layout).length >= model.capacity ? "机关已满，点一个现有机关替换。" : "点亮起的钉位安装，也可从 A、B 里选。";
    return run.round === 1 ? `建筑留到局末，两件机关接力 +${map.relayBonus}。` : "";
  }

  function shotText(shot) {
    const hits = shot.hits.map(index => physics.parts[shot.layout[index]].name);
    const event = [shot.crates ? `碎箱 ${shot.crates}` : "", shot.gold ? `进金箱 ${shot.gold}` : "",
      shot.relays ? `接力 ${shot.relays} 次` : "", `碰到 ${shot.distinct} 处`].filter(Boolean);
    return { event: event.join(" · "), devices: hits.length ? `触发 ${[...new Set(hits)].join("、")}` : "这投未触发建筑" };
  }

  function renderReceipt() {
    const receipt = element("receipt");
    receipt.hidden = !!flight || run.phase !== "review";
    if (receipt.hidden) return;
    const shot = run.shots.at(-1);
    const summary = shotText(shot);
    const head = make("div", "", "run-section-head");
    const trail = button(showTrail ? "隐藏球路" : "显示球路", () => {
      showTrail = !showTrail;
      renderReceipt();
      paint();
      receipt.querySelector("button")?.focus({ preventScroll: true });
    }, "text-button");
    trail.setAttribute("aria-pressed", String(showTrail));
    head.append(make("h2", `本投 +${shot.score}`), trail);
    receipt.replaceChildren(head, make("p", summary.event), make("p", summary.devices));
  }

  function renderResult() {
    const chapter = model.chapters[run.id];
    const score = model.score(run);
    const passed = score >= chapter.goal;
    const medal = model.award(run);
    const result = element("result");
    const icon = make("div", passed ? "★" : chapter.icon, "run-result-icon");
    icon.setAttribute("aria-hidden", "true");
    const heading = make("h2", passed ? "这一章过关了！" : "六投打完了");
    heading.tabIndex = -1;
    const scoreLine = make("p", "", "run-result-score");
    scoreLine.append(make("b", String(score)), ` / ${chapter.goal} 分`);
    const medalLine = make("p", `${medal ? "勋章到手" : "勋章目标"} · ${chapter.medal}`, "run-medal");
    medalLine.dataset.earned = String(medal);
    const table = make("ol", "", "run-shot-list");
    table.setAttribute("aria-label", "逐投复盘");
    run.shots.forEach(shot => {
      const line = make("li");
      const summary = shotText(shot);
      const details = make("div");
      details.append(make("strong", `第 ${shot.round} 投 · +${shot.score}`), make("small", `${summary.event} · ${summary.devices}`));
      const replay = button("重放", () => startFlight(true, shot), "text-button");
      replay.setAttribute("aria-label", `重放第 ${shot.round} 投`);
      line.append(details, replay);
      table.append(line);
    });
    const actions = make("div", "", "run-result-actions");
    actions.append(button("同种子再玩", () => openRun(run.id, run.seed), "play-button"),
      button("换个新盘", () => openRun(run.id, randomSeed())), button("返回章节", list));
    result.replaceChildren(icon, heading, scoreLine, make("p", passed ? `最高 ${library.records[run.id].best} 分` : `离目标还差 ${chapter.goal - score} 分`), medalLine, table, actions);
  }

  function render() {
    const isResult = run.phase === "result" && !flight;
    element("play").hidden = isResult;
    element("result").hidden = !isResult;
    if (isResult) return renderResult();
    const round = flight?.shot?.round ?? run.round;
    const chapter = model.chapters[run.id];
    const review = !flight && run.phase === "review";
    const ready = !flight && run.phase === "ready";
    element("round").textContent = `第 ${round} / ${model.rounds} 投`;
    renderScore();
    const revealed = flight?.shot?.revealed ?? run.revealed;
    const scene = run.id === "ring" ? `${model.sectors[revealed.sector].label} · 选一条出球线` : run.id === "obstacles"
      ? revealed.previous ? "木箱已换位 · 虚线是原位置" : "先看木箱，再挑摆法" : "碎箱会打开后发球的路线";
    element("scene").textContent = scene;
    element("aim").hidden = !!flight || review;
    for (const aim of element("aim").querySelectorAll("button")) {
      const index = Number(aim.dataset.runAim);
      aim.textContent = chapter.aims[index + 1];
      aim.setAttribute("aria-pressed", String(index === run.aim));
    }
    renderDraft();
    const primary = element("primary");
    primary.disabled = !flight && !review && !ready;
    primary.textContent = flight?.replay ? "返回回执" : flight ? (flight.fast ? "恢复正常速度" : "2 倍速")
      : review ? "准备下一投" : run.pick?.type === model.ballCard ? "放 3 颗" : "放 2 颗";
    const secondary = element("secondary");
    secondary.hidden = !(ready || review || (!flight && pending));
    secondary.textContent = review ? "重放这投" : "撤销";
    element("note").textContent = note();
    element("note").hidden = !element("note").textContent;
    element("burst").hidden = true;
    renderReceipt();
    size();
    paint();
  }

  function animate(now, current) {
    if (flight !== current) return;
    const sim = current.sim;
    current.time += Math.min(.045, (now - (current.prev ?? now)) / 1000) * (current.fast ? 2.7 : 1.35);
    current.prev = now;
    while (current.time >= physics.step && !sim.done) {
      physics.update(sim);
      current.time -= physics.step;
      if (sim.tick % 9 === 0) {
        for (const ball of sim.balls) {
          if (!current.paths.has(ball.id)) current.paths.set(ball.id, []);
          current.paths.get(ball.id).push([Math.round(ball.x * 10) / 10, Math.round(ball.y * 10) / 10]);
        }
      }
    }
    for (; current.seen < sim.events.length; current.seen++) impact(current, sim.events[current.seen], now);
    current.effects = current.effects.filter(effect => now - effect.start < effect.duration);
    const burst = element("burst");
    burst.hidden = !current.burst || current.burst.until <= now;
    if (!burst.hidden) burst.textContent = current.burst.text;
    if (current.score !== sim.score) {
      current.score = sim.score;
      renderScore(sim.score);
    }
    paint(now);
    if (sim.done) current.ended ??= now;
    if (current.ended != null && now - current.ended > (motion.matches ? 130 : 530)) {
      finishFlight();
    } else requestAnimationFrame(time => animate(time, current));
  }

  function impact(current, event, now) {
    if (event.pin != null && event.kind !== "cratePass" && !motion.matches) current.pins.set(event.pin, { ...event, start: now });
    if (event.mouth != null && !motion.matches) current.mouths.set(event.mouth, { start: now });
    const previous = current.links.get(event.ballId);
    const link = event.chain >= 2 && previous && previous.slot !== event.slot && event.tick - previous.tick <= 144 ? previous : null;
    if (event.slot != null) current.links.set(event.ballId, event);
    const gold = event.kind === "drain" && event.points === current.gold;
    const cue = gold ? "gold" : event.kind === "launch" ? current.sim.map.launchers[event.mouth].kind === "cannon" ? "cannon" : "launch"
      : link ? "link" : soundCues[event.kind];
    if (cue && (!current.fast || cue !== "peg")) sound.play(cue);
    stage.strike(event, now, gold, link);
    const callout = event.kind === "crate" ? ["木箱碎了！", 2] : event.kind === "cratePass" ? ["穿过碎箱空位", 3]
      : gold ? ["进金箱！", 3] : event.kind === "relay" ? ["机关接力 +" + event.points, 2] : null;
    if (callout && (!current.burst || current.burst.until <= now || callout[1] >= current.burst.priority)) {
      current.burst = { text: callout[0], priority: callout[1], until: now + 780 };
    }
    if (["launch", "cratePass", "nudge", "recovery"].includes(event.kind)) return;
    if (event.kind === "peg" && (!event.points || now - current.lastPeg < 68)) return;
    if (event.kind === "peg") current.lastPeg = now;
    if (!motion.matches || gold) current.effects.push({ ...event, link, peg: event.kind === "peg", start: now,
      duration: event.kind === "crate" ? 720 : gold || link ? 590 : event.kind === "peg" ? 205 : 380 });
  }

  function startFlight(replay = false, shot = run.shots.at(-1)) {
    sound.unlock();
    stage.reset();
    const options = replay ? model.replayOptions(run, shot) : model.options(run, map);
    map = options.map;
    flight = { sim: physics.create(options), replay, shot: replay ? shot : null, seen: 0, time: 0,
      pins: new Map(), mouths: new Map(), paths: new Map(), links: new Map(), effects: [], lastPeg: -Infinity,
      gold: Math.max(...map.bins.map(bin => bin.points)) };
    const current = flight;
    render();
    window.scrollTo(0, 0);
    requestAnimationFrame(time => animate(time, current));
  }

  function finishFlight() {
    const current = flight;
    flight = null;
    stage.reset();
    if (!current.replay) save(model.settle(run, current.sim, current.paths));
    map = model.board(run.id, run.revealed);
    render();
    if (run.phase === "result") {
      element("result").querySelector("h2").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  element("entry").addEventListener("click", () => {
    if (saving) library = load();
    sound.sync();
    syncSound();
    list();
  });
  element("back").addEventListener("click", () => {
    if (run) return list();
    shell.hidden = true;
    stage.theme(null);
    home.hidden = false;
    element("entry").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  element("audio").addEventListener("click", () => { sound.toggle(); syncSound(); });
  element("refresh").addEventListener("click", () => {
    pending = null;
    suggestions = [];
    save(model.refresh(run));
    render();
  });
  element("aim").addEventListener("click", event => {
    const aim = event.target.closest("[data-run-aim]");
    if (!aim || flight || !["draft", "ready"].includes(run.phase)) return;
    save({ ...run, aim: Number(aim.dataset.runAim) });
    if (pending) suggestions = model.recommendations(run, map, pending);
    render();
  });
  element("secondary").addEventListener("click", () => {
    if (run.phase === "review") return startFlight(true);
    pending = null;
    suggestions = [];
    save(model.undo(run));
    render();
    element("cards").querySelector("button")?.focus({ preventScroll: true });
  });
  element("primary").addEventListener("click", () => {
    if (flight?.replay) return finishFlight();
    if (flight) { flight.fast = !flight.fast; return render(); }
    if (run.phase === "review") {
      save(model.advance(run));
      map = model.board(run.id, run.revealed);
      render();
      window.scrollTo(0, 0);
      element("cards").querySelector("button")?.focus({ preventScroll: true });
      return;
    }
    if (run.phase === "ready") startFlight();
  });
  new ResizeObserver(() => { if (run && !element("play").hidden) { size(); paint(); } }).observe(canvas);
  addEventListener("storage", event => {
    if (event.key !== key) return;
    const latest = load();
    if (run && JSON.stringify(latest.runs[run.id]) === JSON.stringify(run)) {
      library = latest;
      return;
    }
    library = latest;
    if (run && library.runs[run.id]) openRun(run.id);
    else if (!shell.hidden) list();
  });
})();
