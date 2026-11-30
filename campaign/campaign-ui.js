"use strict";

(() => {
  const by = id => document.getElementById(id);
  const c = id => by("campaign-" + id);
  const model = MarbleCampaign;
  const physics = ParcelPhysics;
  const { W, H } = ParcelMaps;
  const game = model.load(localStorage);
  const sound = makeFactorySound();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const campaign = by("campaign");
  const stage = makeCampaignStage(campaign, c("atmosphere"), motion);
  const views = ["map", "play", "result", "store"];
  const boardCanvas = c("canvas");
  const storeCanvas = by("store-canvas");
  const board = makeFactoryBoard(boardCanvas, () => { if (page === "play" && run) paintRun(); });
  const storeBoard = makeFactoryBoard(storeCanvas, () => { if (page === "store") paintStore(); });
  const dialog = c("dialog");
  const directions = [...c("aim").querySelectorAll("button")];
  const icons = { chime: "♪", points: "+4", spring: "↟", split: "1→2", switcher: "⇆" };
  const directionName = { "-1": "向左", "0": "默认", "1": "向右" };
  const storeLevel = model.levels[5];
  const storeMap = model.boardFor(storeLevel);
  let page = "home";
  let run = null;
  let parked = null;
  let preview = null;
  let storeFlight = null;
  let dialogAction = null;

  function keep() {
    try { localStorage.setItem(model.saveKey, JSON.stringify(game)); } catch {}
    header();
  }

  function header() {
    const next = model.next(game);
    const chapter = model.chapterFor(next);
    c("coins").textContent = game.coins;
    c("audio").setAttribute("aria-pressed", sound.enabled);
    c("wallet").setAttribute("aria-label", "装饰币 " + game.coins);
    const cleared = model.levels.every(level => game.cleared[level.id]);
    c("start").querySelector("strong").textContent = cleared ? "重玩闯关" : game.cleared[1] ? "继续闯关" : "开始闯关";
    c("start-sub").textContent = cleared ? model.levels.length + " 关已全部完成" : chapter.title + " · 第 " + next.id + " 关";
    const completed = model.levels.filter(level => level.chapter === "night" && game.cleared[level.id]).length;
    c("night-sub").textContent = completed ? completed + " / 4 关完成" : "4 关 · 碰撞会打拍";
  }

  function show(next, title, focus = true) {
    if (page === "store" && next !== "store") storeFlight = null;
    page = next;
    const stageVisible = run && (next === "play" || next === "result");
    stage.theme(stageVisible ? model.chapterFor(run.level).color : "");
    by("dispatch").hidden = next !== "home";
    campaign.hidden = next === "home";
    for (const view of views) c(view).hidden = next !== view;
    c("heading").textContent = title ?? "弹珠乐园";
    header();
    window.scrollTo(0, 0);
    if (focus) (next === "home" ? c("start") : c("heading")).focus({ preventScroll: true });
  }

  function levelMap() {
    c("map").replaceChildren(...model.chapters.map(chapter => {
      const section = document.createElement("section");
      section.className = "chapter";
      section.dataset.theme = chapter.color;
      const title = document.createElement("h2");
      const icon = document.createElement("span");
      icon.textContent = chapter.icon;
      icon.setAttribute("aria-hidden", "true");
      title.append(icon, chapter.title);
      const list = document.createElement("div");
      list.className = "chapter-nodes";
      for (const level of model.levels.filter(level => (level.chapter ?? level.map) === chapter.id)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "soft-button level-node";
        button.disabled = !model.isOpen(game, level);
        const number = document.createElement("b");
        number.textContent = (game.medals[level.id] ? "✦ " : game.cleared[level.id] ? "✓ " : "") + level.id;
        const name = document.createElement("span");
        name.textContent = level.name;
        if (button.disabled) button.title = "完成上一关后开放";
        button.append(number, name);
        button.addEventListener("click", () => begin(level));
        list.append(button);
      }
      section.append(title, list);
      return section;
    }));
    show("map", "选关");
  }

  function begin(level) {
    parked = null;
    run = {
      level, layout: { ...level.layout }, aim: 0, throws: 0,
      last: null, flight: null, result: null, practice: false, hinted: false, showTrail: true
    };
    prepareTurn();
    show("play", "第 " + level.id + " 关 · " + level.name);
    renderTurn();
  }

  function prepareTurn() {
    if (!run.practice) {
      const next = model.boardFor(run.level, run.throws);
      if (run.map && run.map.key !== next.key) run.showTrail = false;
      run.map = next;
    }
    run.atStart = { ...run.layout };
    run.changed = false;
    run.selected = model.canInstall(run.level, run.layout) ? "new" : null;
    if (!run.practice && run.level.id === 1 && run.throws === 1) run.selected = run.level.tutorial.from;
  }

  function tutorialOpening() {
    return run.level.id === 1 && !run.practice && run.throws === 0;
  }

  function tutorialMove() {
    return run.level.id === 1 && !run.practice && !run.flight && run.throws === 1 && !run.changed;
  }

  function activeSlots() {
    if (run.flight || run.changed || tutorialOpening()) return [];
    if (tutorialMove()) return [run.level.tutorial.to, run.level.tutorial.from];
    const occupied = Object.keys(run.layout).map(Number);
    if (run.selected === null) return occupied;
    return [...new Set([...run.level.slots, ...occupied])];
  }

  function describeTurn() {
    if (run.flight) return run.flight.fast ? "快放中 · 点一下恢复原速" : "弹珠滚动中，可以两倍快放。";
    if (run.hinted) return run.level.hint;
    if (tutorialOpening()) return "机关摆好了。先放一投，看看能连几下。";
    if (tutorialMove()) return "点亮着的点位，把计分块往上挪。";
    if (run.changed) return "机关已摆好，可以放弹珠了。";
    if (run.practice && run.selected === null && run.level.slots.length) return "点一件机关，再点空位。用原来的弹珠重试。";
    if (run.selected === "new") return "点亮着的钉位，装上" + physics.parts[run.level.part].name + "。";
    if (run.selected !== null) return "点另一个钉位，挪动这件机关。";
    if (!run.practice && run.last?.result.tip) return run.last.result.tip;
    if (run.level.aim) return "选个发射方向，再放一投。";
    return "点机关后可以挪一件，也可以直接放弹珠。";
  }

  function showSockets() {
    c("sockets").replaceChildren(...activeSlots().map(index => {
      const slot = run.map.slots[index];
      const type = run.layout[index];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "campaign-socket";
      button.style.left = slot.x / W * 100 + "%";
      button.style.top = slot.y / H * 100 + "%";
      button.dataset.socket = index;
      button.setAttribute("aria-label", type ? "移动" + physics.parts[type].name : "点位 " + index + " · 第 " + (slot.row + 1) + " 排");
      if (type) button.dataset.occupied = "true";
      if (index === run.selected || tutorialMove() && index === run.level.tutorial.to) button.dataset.highlight = "true";
      button.textContent = type ? "" : "+";
      button.addEventListener("click", () => useSocket(index));
      return button;
    }));
  }

  function useSocket(index) {
    if (!activeSlots().includes(index)) return;
    run.hinted = false;
    if (run.layout[index]) {
      run.selected = run.selected === index && !tutorialMove() ? null : index;
      renderTurn();
      c("sockets").querySelector('[data-socket="' + index + '"]')?.focus();
      return;
    }
    if (run.selected === null) return;
    const type = run.selected === "new" ? run.level.part : run.layout[run.selected];
    if (run.selected !== "new") delete run.layout[run.selected];
    run.layout[index] = type;
    run.changed = true;
    run.selected = null;
    sound.unlock();
    sound.play("place");
    renderTurn();
    c("drop").focus({ preventScroll: true });
  }

  function showSteps(container, steps) {
    while (container.children.length > steps.length) container.lastElementChild.remove();
    for (const [index, step] of steps.entries()) {
      let item = container.children[index];
      if (!item) {
        item = document.createElement("li");
        const mark = document.createElement("span");
        mark.className = "goal-mark";
        mark.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        const status = document.createElement("span");
        status.className = "goal-status";
        item.append(mark, label, status);
        container.append(item);
      }
      const [mark, label, status] = item.children;
      if (label.textContent !== step.label) label.textContent = step.label;
      const done = String(step.done);
      if (item.dataset.done !== done) {
        item.dataset.done = done;
        mark.textContent = step.done ? "✓" : "○";
        status.textContent = step.done ? " 已达成" : " 待达成";
      }
    }
  }

  function renderPace() {
    const flight = run.flight;
    const button = c("drop");
    button.disabled = tutorialMove();
    if (flight) {
      button.textContent = flight.fast ? "恢复原速 · 1×" : "快放 · 2×";
    } else {
      button.textContent = run.practice ? "再放一投" : "放 " + run.level.count + " 颗弹珠";
    }
  }

  function timing() {
    const { level, flight } = run;
    const bar = c("timing");
    const hidden = level.goal !== "resonance" && level.goal !== "beatFinale";
    if (bar.hidden !== hidden) bar.hidden = hidden;
    if (hidden) return;
    const tick = flight?.sim.tick ?? 0;
    const left = Math.max(0, 1 - (tick - (flight?.lastChime ?? -Infinity)) / physics.encoreWindow);
    const echoed = tick - (flight?.lastEcho ?? -Infinity) < physics.encoreWindow;
    const text = echoed ? "已触发共鸣" : left ? "等另一颗球打拍" : "双球共鸣窗 0.9 秒";
    if (c("timing-note").textContent !== text) c("timing-note").textContent = text;
    const state = echoed ? "hit" : left ? "listening" : "idle";
    if (bar.dataset.state !== state) bar.dataset.state = state;
    const fill = echoed ? "1" : left.toFixed(3);
    if (bar.style.getPropertyValue("--time-left") !== fill) bar.style.setProperty("--time-left", fill);
  }

  function renderTurn() {
    const { level, flight, last, practice } = run;
    c("play").classList.toggle("in-flight", !!flight);
    c("machine").dataset.theme = model.chapterFor(level).color;
    c("goal").textContent = level.task;
    c("turn").textContent = practice ? "复投练习" : "第 " + Math.min(level.throws, run.throws + Number(!flight)) + " / " + level.throws + " 投";
    c("score").textContent = flight ? flight.sim.score + " 分" : last ? "上一投 " + last.result.score + " 分" : "勋章 " + level.medal + " 分";
    const progress = flight ? flight.progress : last?.result;
    const hasNewTerrain = !!run.map.updates?.length;
    c("terrain").hidden = !practice && !hasNewTerrain;
    c("terrain").textContent = practice ? "上投棋盘" : "障碍换位 · +1";
    c("steps").setAttribute("aria-label", !flight && last ? "上一投目标进度" : "本投目标进度");
    showSteps(c("steps"), (progress ?? model.judge(level)).steps);
    timing();
    c("aim").hidden = !level.aim;
    c("part").hidden = !level.part;
    if (level.part) {
      c("part").disabled = !!flight || run.changed || !model.canInstall(level, run.layout);
      c("part").setAttribute("aria-pressed", run.selected === "new");
      c("part").textContent = icons[level.part] + " " + physics.parts[level.part].name;
    }
    for (const button of directions) {
      button.setAttribute("aria-pressed", Number(button.dataset.direction) === run.aim);
      button.disabled = !!flight;
    }
    c("hint").disabled = !!flight;
    c("undo").hidden = !run.changed || !!flight;
    c("control").classList.toggle("hint-only", !level.aim && !level.part && c("undo").hidden);
    c("note").textContent = describeTurn();
    renderPace();
    c("review-actions").hidden = !last || !!flight;
    c("trail").setAttribute("aria-pressed", run.showTrail);
    c("trail").textContent = last && last.snapshot.map.key !== run.map.key ? "上投球路 · 参考" : "上投球路";
    c("practice").hidden = practice || level.id === 1;
    if (!c("practice").hidden) c("practice").textContent = practiceLabel(level, "上一投");
    showSockets();
    resize(boardCanvas);
    paintRun();
  }

  function tintedMap(map, skins) {
    if (skins.cannon !== "candy") return map;
    return {
      ...map, key: map.key + ":candy", backdropKey: (map.backdropKey ?? map.key) + ":candy",
      palette: { ...map.palette, launch: "#ed78bb", tray: "#7662c0", rail: "#81a8e5" }
    };
  }

  function resize(canvas) {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 3);
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      canvas.width = pixels[0];
      canvas.height = pixels[1];
    }
  }

  function paintField(paint, map, layout, aim, flight, skins, now, overlay = {}) {
    const sim = flight?.sim;
    paint({
      map: tintedMap(map, skins), simTick: sim?.tick ?? 0, launchAim: aim, showAim: true,
      pinKicks: flight?.pins, launcherKicks: flight?.mouths, brokenCrates: sim?.brokenCrates,
      layout, suggested: overlay.suggested, selected: overlay.selected, moving: overlay.moving,
      balls: sim?.balls ?? [], held: sim?.held ?? {}, reserve: sim?.reserve ?? {},
      effects: flight?.effects ?? [], active: [], idle: !flight, paths: [], routePreview: overlay.routes, refreshedPins: overlay.refreshedPins,
      placementLink: overlay.link, stageWave: overlay.wave, now, animate: !motion.matches, shake: !motion.matches && !!flight, skins
    });
  }

  function paintRun(now = performance.now()) {
    const overlay = {
      moving: typeof run.selected === "number" ? run.selected : null,
      routes: !run.flight && run.showTrail ? run.last?.routes : null,
      refreshedPins: !run.flight && !run.practice ? run.map.updates : null,
      wave: run.flight ? stage.frame(now) : null
    };
    if (tutorialMove()) {
      overlay.suggested = run.level.tutorial.to;
      overlay.selected = "points";
      overlay.link = [run.level.tutorial.to, run.level.tutorial.spring];
    }
    paintField(board, run.map, run.layout, run.aim, run.flight, game.equipped, now, overlay);
  }

  function animation(map, layout, aim, level, snapshot) {
    return { sim: physics.create(model.options(level, map, layout, aim)), snapshot, seen: 0,
      prev: null, pending: 0, ended: null, pins: new Map(), mouths: new Map(), links: new Map(), paths: new Map(),
      effects: [], callout: null, fast: false, progress: null, lastPeg: -Infinity };
  }

  function announce(flight, text, now, priority) {
    if (flight.callout?.until > now && flight.callout.priority > priority) return;
    flight.callout = { text, until: now + 740, priority };
  }

  function feedback(flight, event, now, audible) {
    const { map } = flight.sim;
    if (event.pin != null && event.kind !== "cratePass" && !motion.matches) flight.pins.set(event.pin, { ...event, start: now });
    if (event.mouth != null && !motion.matches) flight.mouths.set(event.mouth, { start: now });
    const previous = flight.links.get(event.ballId);
    const linked = event.chain >= 2 && previous && previous.slot !== event.slot && event.tick - previous.tick <= 144;
    if (event.slot !== null) flight.links.set(event.ballId, event);
    const gold = event.kind === "drain" && event.points === Math.max(...map.bins.map(bin => bin.points));
    if (event.kind === "chime") flight.lastChime = event.tick;
    if (event.kind === "encore") flight.lastEcho = event.tick;
    if (flight === run?.flight) stage.strike(event, now, gold, linked);
    const cue = gold ? "gold" : event.kind === "launch" && map.launchers?.[event.mouth]?.kind === "cannon" ? "cannon"
      : ({ launch: "launch", peg: "peg", spring: "spring", crate: "crate", drain: "drain", split: "split", chime: "chime", encore: "encore" })[event.kind] ?? (linked ? "link" : null);
    if (audible && cue && (cue !== "peg" || !flight.fast && now - flight.lastPeg > 75)) sound.play(cue);
    if (event.kind === "encore") announce(flight, "双球共鸣 +8", now, 3);
    else if (event.kind === "chime") announce(flight, "♪ 打响一拍", now, 1);
    else if (event.kind === "cratePass") announce(flight, "穿过碎箱空位", now, 3);
    else if (gold) announce(flight, "进金箱！", now, 2);
    else if (linked) announce(flight, "连锁 ×" + event.chain, now, 1);
    if (["launch", "cratePass", "nudge", "recovery"].includes(event.kind)) return;
    if (event.kind === "peg") {
      if (now - flight.lastPeg < 75) return;
      flight.lastPeg = now;
    }
    if (!motion.matches || gold) {
      flight.effects.push({ ...event, link: !motion.matches && linked ? previous : null, peg: event.kind === "peg", start: now,
        duration: event.kind === "crate" || event.kind === "encore" ? 720 : gold || linked ? 680 : event.kind === "peg" ? 230 : 415 });
    }
  }

  function advance(flight, now, audible) {
    const speed = flight.fast ? 2 : 1;
    flight.pending += Math.min(.04, (now - (flight.prev ?? now)) / 1000) * 1.27 * speed;
    flight.prev = now;
    while (flight.pending >= physics.step && !flight.sim.done) {
      physics.update(flight.sim);
      flight.pending -= physics.step;
      if (flight.sim.tick % 8 === 0) {
        for (const ball of flight.sim.balls) {
          if (!flight.paths.has(ball.id)) flight.paths.set(ball.id, []);
          flight.paths.get(ball.id).push([ball.x, ball.y]);
        }
      }
    }
    for (; flight.seen < flight.sim.events.length; flight.seen++) feedback(flight, flight.sim.events[flight.seen], now, audible);
    flight.effects = flight.effects.filter(effect => now - effect.start < effect.duration);
    if (flight.sim.done) flight.ended ??= now;
    return flight.ended != null && now - flight.ended > (motion.matches ? 180 : 580);
  }

  function goalEvent(event) {
    return event.slot !== null || ["launch", "drain", "crate", "cratePass", "encore"].includes(event.kind);
  }

  function drop() {
    if (page !== "play" || tutorialMove()) return;
    if (run.flight) {
      run.flight.fast = !run.flight.fast;
      renderPace();
      c("note").textContent = describeTurn();
      return;
    }
    sound.unlock();
    stage.reset();
    const snapshot = { map: run.map, layout: { ...run.layout }, aim: run.aim };
    run.flight = animation(run.map, run.layout, run.aim, run.level, snapshot);
    run.throws++;
    run.selected = null;
    run.hinted = false;
    renderTurn();
    const current = run;
    const flight = current.flight;
    function frame(now) {
      if (run !== current || page !== "play" || current.flight !== flight) return;
      const seen = flight.seen;
      const finished = advance(flight, now, true);
      if (flight.seen !== seen && flight.sim.events.slice(seen).some(goalEvent)) {
        const progress = model.judge(run.level, flight.sim);
        if (progress.clear && !flight.progress?.clear) announce(flight, "目标达成！", now, 4);
        flight.progress = progress;
        showSteps(c("steps"), progress.steps);
      }
      timing();
      const score = flight.sim.score + " 分";
      if (c("score").textContent !== score) c("score").textContent = score;
      c("burst").hidden = !flight.callout || flight.callout.until < now;
      if (!c("burst").hidden) c("burst").textContent = flight.callout.text;
      paintRun(now);
      if (finished) finish(flight);
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function shotRoutes(flight) {
    const starts = new Map();
    const landings = new Map();
    const goldValue = Math.max(...flight.sim.map.bins.map(bin => bin.points));
    for (const event of flight.sim.events) {
      if (event.kind === "launch") starts.set(event.ballId, event);
      if (event.kind === "drain") landings.set(event.ballId, event);
    }
    return [...flight.paths].map(([ballId, path]) => {
      const start = starts.get(ballId);
      const end = landings.get(ballId);
      return {
        points: [...(start ? [[start.x, start.y]] : []), ...path, ...(end ? [[end.x, end.y]] : [])],
        end: end ? { x: end.x, y: end.y, gold: end.points === goldValue } : null
      };
    });
  }

  function finish(flight) {
    const result = model.judge(run.level, flight.sim);
    run.flight = null;
    stage.reset();
    c("burst").hidden = true;
    run.last = { result, snapshot: flight.snapshot, routes: shotRoutes(flight) };
    if (run.practice || result.clear || run.throws === run.level.throws) {
      run.result = result;
      run.reward = run.practice ? { base: 0, medal: 0 } : model.settle(game, run.level, result);
      if (!run.practice && result.clear) {
        keep();
        sound.play("gold");
      }
      renderResult();
      return;
    }
    if (run.level.id === 1) run.firstTutorial = run.last;
    prepareTurn();
    renderTurn();
    c("note").textContent = result.tip;
    const target = c("sockets").querySelector('[data-highlight="true"]') ?? c("drop");
    target.focus({ preventScroll: true });
  }

  function practiceLabel(level, label) {
    return level.slots.length ? "挪一件，重试" + label : "重试" + label;
  }

  function practice() {
    if (!run.last || run.flight) return;
    const { level, last } = run;
    if (!run.practice) parked = { run, page };
    const baseline = run.practice ? run.baseline : last;
    run = {
      level, map: baseline.snapshot.map, layout: { ...baseline.snapshot.layout }, aim: baseline.snapshot.aim, throws: 0,
      practice: true, baseline, last: baseline, hinted: false, flight: null, result: null, showTrail: true
    };
    prepareTurn();
    show("play", "练习 · " + level.name);
    renderTurn();
  }

  function returnToRun() {
    const original = parked;
    parked = null;
    if (!original) return levelMap();
    run = original.run;
    if (original.page === "result") renderResult();
    else {
      show("play", "第 " + run.level.id + " 关 · " + run.level.name);
      renderTurn();
    }
  }

  function renderResult() {
    const { result, level, reward } = run;
    show("result", run.practice ? "练习结果" : result.clear ? "过关啦！" : "再试一局");
    c("result-icon").textContent = result.clear ? "★" : "↻";
    c("result-icon").dataset.clear = String(result.clear);
    c("result-goal").textContent = level.task;
    showSteps(c("result-steps"), result.steps);
    c("result-tip").hidden = !result.tip;
    c("result-tip").textContent = result.tip;
    const comparison = run.practice ? run.baseline : run.firstTutorial;
    const stats = comparison ? [[comparison.result.score, "原来"], [result.score, "这次"], [comparison.result.chain + " → " + result.chain, "连锁"]]
      : [[result.score, "得分"], [result.chain, "连锁"], [result.gold, "金箱"]];
    c("result-stats").replaceChildren(...stats.map(([value, label]) => {
      const item = document.createElement("div");
      const number = document.createElement("b");
      const name = document.createElement("span");
      number.textContent = value;
      name.textContent = label;
      item.append(number, name);
      return item;
    }));
    const bonus = run.adReward ? 20 : 0;
    c("rewards").hidden = !(reward.base || reward.medal || bonus);
    c("rewards").textContent = [
      reward.base && "首通 +" + reward.base, reward.medal && "勋章 +" + reward.medal, bonus && "广告模拟 +" + bonus
    ].filter(Boolean).join(" · ") + " 装饰币";
    c("medal-goal").hidden = run.practice || !!game.medals[level.id];
    c("medal-goal").textContent = "勋章目标 " + level.medal + " 分 · 首次达成得 10 币";
    c("continue").textContent = run.practice ? "返回闯关" : !result.clear ? "重开本关" : level.id < model.levels.length ? "下一关" : "回到选关";
    c("ad").hidden = run.practice || !reward.base || !model.canDouble(game, level);
    c("ad").textContent = "模拟广告 · 首通奖励 20 → 40";
    c("repeat").hidden = false;
    c("repeat").textContent = practiceLabel(level, "这一投");
  }

  function explain(title, detail, action, label) {
    dialogAction = action;
    dialog.returnValue = "";
    c("dialog-title").textContent = title;
    c("dialog-detail").textContent = detail;
    c("dialog-ok").textContent = label;
    dialog.showModal();
  }

  function goShop() {
    preview = null;
    show("store", "外观小铺");
    renderShop();
  }

  function previewSkins() {
    return preview ? { ...game.equipped, [preview.slot]: preview.id } : game.equipped;
  }

  function paintStore(now = performance.now()) {
    const flight = storeFlight;
    paintField(storeBoard, storeMap, {}, 1, flight, flight?.skins ?? previewSkins(), now);
  }

  function previewDrop() {
    sound.unlock();
    const flight = animation(storeMap, {}, 1, storeLevel);
    flight.skins = previewSkins();
    storeFlight = flight;
    function frame(now) {
      if (storeFlight !== flight || page !== "store") return;
      const finished = advance(flight, now, true);
      paintStore(now);
      if (!finished) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function renderShop() {
    by("store-preview-title").textContent = preview ? "试穿 · " + preview.name : "当前外观";
    by("store-items").replaceChildren(...model.cosmetics.map(item => {
      const owned = game.owned[item.id];
      const equipped = game.equipped[item.slot] === item.id;
      const row = document.createElement("article");
      row.className = "store-item";
      row.dataset.skin = item.id;
      row.classList.toggle("previewing", preview?.id === item.id);
      const icon = document.createElement("span");
      icon.className = "store-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = item.icon;
      const copy = document.createElement("div");
      const title = document.createElement("h2");
      title.textContent = item.name;
      const detail = document.createElement("p");
      detail.textContent = item.detail;
      copy.append(title, detail);
      const actions = document.createElement("div");
      actions.className = "store-actions";
      const look = document.createElement("button");
      look.type = "button";
      look.className = "text-button";
      look.textContent = "试穿";
      look.setAttribute("aria-label", "试穿" + item.name);
      look.addEventListener("click", () => {
        preview = item;
        renderShop();
        previewDrop();
        by("store-preview-drop").focus({ preventScroll: true });
        if (by("store-canvas").getBoundingClientRect().top < 0) by("store-canvas").scrollIntoView({ block: "center" });
      });
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "soft-button";
      buy.textContent = owned ? equipped ? "卸下" : "装备" : item.coins ? "● " + item.coins : "模拟 " + item.price;
      buy.setAttribute("aria-label", item.name + " · " + buy.textContent);
      buy.disabled = !owned && (item.coins ?? 0) > game.coins;
      buy.addEventListener("click", () => {
        if (owned) {
          model.equip(game, item);
          preview = null;
          storeFlight = null;
          keep();
          renderShop();
        } else if (item.coins) {
          explain("兑换" + item.name, "用 " + item.coins + " 枚装饰币兑换并装备。", () => acquire(item), "兑换");
        } else {
          explain("模拟购买 · " + item.name, "演示价格 " + item.price + "。这是试玩内的模拟流程，确认后可直接试用外观。", () => acquire(item), "完成模拟购买");
        }
      });
      actions.append(look, buy);
      row.append(icon, copy, actions);
      return row;
    }));
    resize(storeCanvas);
    paintStore();
  }

  function acquire(item) {
    if (!model.redeem(game, item)) return;
    preview = null;
    storeFlight = null;
    keep();
    renderShop();
    previewDrop();
  }

  c("start").addEventListener("click", () =>
    model.levels.every(level => game.cleared[level.id]) ? levelMap() : begin(model.next(game)));
  c("night").addEventListener("click", () => begin(model.nightNext(game)));
  c("audio").addEventListener("click", () => {
    sound.toggle();
    c("audio").setAttribute("aria-pressed", sound.enabled);
  });
  c("levels").addEventListener("click", levelMap);
  c("shop").addEventListener("click", goShop);
  c("back").addEventListener("click", () => {
    if (run?.practice && (page === "play" || page === "result")) return returnToRun();
    if (page === "play" || page === "result") {
      run = null;
      c("burst").hidden = true;
      levelMap();
    } else show("home");
  });
  c("part").addEventListener("click", () => {
    if (!run.flight && !run.changed && model.canInstall(run.level, run.layout)) {
      run.selected = run.selected === "new" ? null : "new";
      run.hinted = false;
      renderTurn();
    }
  });
  for (const button of directions) button.addEventListener("click", () => {
    if (run.flight) return;
    run.aim = Number(button.dataset.direction);
    run.hinted = false;
    renderTurn();
    c("note").textContent = directionName[run.aim] + "发射 · " + describeTurn();
  });
  c("hint").addEventListener("click", () => {
    run.hinted = !run.hinted;
    c("note").textContent = describeTurn();
  });
  c("undo").addEventListener("click", () => {
    run.layout = { ...run.atStart };
    prepareTurn();
    renderTurn();
  });
  c("drop").addEventListener("click", drop);
  c("trail").addEventListener("click", () => {
    run.showTrail = !run.showTrail;
    c("trail").setAttribute("aria-pressed", run.showTrail);
    paintRun();
  });
  c("practice").addEventListener("click", practice);
  c("repeat").addEventListener("click", practice);
  c("continue").addEventListener("click", () => {
    if (run.practice) return returnToRun();
    if (!run.result.clear) return begin(run.level);
    if (run.level.id < model.levels.length) return begin(model.levels[run.level.id]);
    run = null;
    levelMap();
  });
  c("ad").addEventListener("click", () => {
    const { level } = run;
    if (!model.canDouble(game, level)) return;
    explain("模拟激励广告", "基础 20 币已入账。完成演示再领 20 币，今天还可领取 " + model.adsLeft(game) + " 次。", () => {
      if (model.double(game, level)) {
        run.adReward = true;
        keep();
        renderResult();
      }
    }, "完成演示 · 领 20 币");
  });
  dialog.addEventListener("close", () => {
    const action = dialogAction;
    dialogAction = null;
    if (dialog.returnValue === "confirm") action?.();
  });
  by("store-preview-drop").addEventListener("click", previewDrop);
  new ResizeObserver(() => { if (page === "play") { resize(boardCanvas); paintRun(); } }).observe(boardCanvas);
  new ResizeObserver(() => { if (page === "store") { resize(storeCanvas); paintStore(); } }).observe(storeCanvas);
  header();
})();
