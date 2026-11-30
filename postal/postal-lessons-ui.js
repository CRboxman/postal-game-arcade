"use strict";

(() => {
  const model = PostalLessons;
  const physics = ParcelPhysics;
  const by = name => document.getElementById("workshop-" + name);
  const shell = document.getElementById("workshop");
  const homepage = document.getElementById("dispatch");
  const canvas = by("canvas");
  const postalStage = PostalDispatch.surface(shell, canvas);
  const guide = by("guide");
  const picker = by("picker-dialog");
  const resultDialog = by("result-dialog");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const sound = makeFactorySound();
  const visited = new Set();
  const soundCues = {
    launch: "launch", peg: "peg", crate: "crate", spawn: "spawn", split: "split",
    load: "place", burst: "rush", cannonLoad: "place", cannonFire: "cannon", relay: "link", score: "place"
  };
  let lesson;
  let run;
  let map;
  let selected = null;
  let changes = [];
  let phase = "place";
  let flight = null;
  let frame = 0;
  let newlyIssued = new Set();
  let review = null;
  let debugPlay = false;
  let resultKind = "";
  let reward = 0;
  let postage = 0;
  let life;
  const lifeKey = "parcel-postal-life";
  const mainlineKey = "parcel-postal-mainline";
  let routeView = 0;
  const routeLabels = ["关键球路", "全部球路", "球路已隐藏"];

  const draw = makeFactoryBoard(canvas, () => paint(), { postal: true });
  const photo = type => "parts/" + type + ".webp";
  const memoryKey = id => "parcel-postal-guide:" + id;

  function loadLife() {
    try { return JSON.parse(localStorage.getItem(lifeKey)); }
    catch { return null; }
  }
  life = loadLife();
  function renderLife(now = Date.now()) {
    const state = model.recoverLife(life, now);
    const seconds = Math.max(0, Math.ceil((state.nextAt - now) / 1000));
    const timer = state.count === model.lifeMax ? "Max" : String(Math.floor(seconds / 60)).padStart(2, "0")
      + ":" + String(seconds % 60).padStart(2, "0");
    const text = by("life-timer");
    if (text.textContent !== timer || Number(by("life-count").textContent) !== state.count) {
      by("life-count").textContent = state.count;
      text.textContent = timer;
      by("lives").setAttribute("aria-label", "体力 " + state.count + "，" + (timer === "Max" ? "已满" : "下次恢复 " + timer));
    }
    return state.count;
  }
  function recordLoss() {
    if (debugPlay || phase !== "result" || model.passed(run)) return;
    life = model.spendLife(loadLife() ?? life, Date.now());
    try { localStorage.setItem(lifeKey, JSON.stringify(life)); } catch {}
    renderLife();
  }
  function seen(id) {
    try { return visited.has(id) || localStorage.getItem(memoryKey(id)) === "seen"; }
    catch { return visited.has(id); }
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function ballArrow(context, start, control1, control2, end) {
    context.beginPath();
    context.moveTo(...start);
    context.bezierCurveTo(...control1, ...control2, ...end);
    context.setLineDash([9, 7]);
    context.stroke();
    context.setLineDash([]);
    const angle = Math.atan2(end[1] - control2[1], end[0] - control2[0]);
    context.beginPath();
    context.moveTo(end[0] + Math.cos(angle + 2.5) * 12, end[1] + Math.sin(angle + 2.5) * 12);
    context.lineTo(...end);
    context.lineTo(end[0] + Math.cos(angle - 2.5) * 12, end[1] + Math.sin(angle - 2.5) * 12);
    context.stroke();
  }

  function diagramRoutes() {
    const target = by("guide-route");
    const bounds = target.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const bin = by("demo-bin");
    const binMouth = [bin.offsetLeft + bin.offsetWidth / 2, bin.offsetTop + bin.offsetHeight * .20];
    for (const [surface, branches] of [[target, false], [by("guide-branch"), true]]) {
      const { width, height } = bounds;
      const scale = Math.min(devicePixelRatio || 1, 2);
      surface.width = Math.round(width * scale);
      surface.height = Math.round(height * scale);
      const context = surface.getContext("2d");
      context.scale(scale, scale);
      context.strokeStyle = "#ffe9a8";
      context.lineWidth = Math.max(3, width / 64);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.shadowColor = "#34233d";
      context.shadowBlur = 3;
      const p = (x, y) => [width * x, height * y];
      if (guide.dataset.lesson === "first") {
        if (!branches) ballArrow(context, p(.49, .22), p(.53, .34), p(.47, .47), binMouth);
      } else if (guide.dataset.lesson === "aim") {
        if (!branches) ballArrow(context, p(.45, .15), p(.37, .23), p(.39, .30), p(.49, .40));
        else ballArrow(context, p(.57, .54), p(.71, .59), p(.68, .66), binMouth);
      } else if (guide.dataset.lesson === "split") {
        if (!branches) ballArrow(context, p(.5, .12), p(.51, .18), p(.5, .22), p(.5, .34));
        else {
          ballArrow(context, p(.43, .68), p(.39, .73), p(.31, .77), p(.28, .87));
          ballArrow(context, p(.57, .68), p(.61, .73), p(.69, .77), p(.72, .87));
        }
      } else if (guide.dataset.lesson === "sort") {
        if (!branches) ballArrow(context, p(.39, .14), p(.4, .20), p(.38, .23), p(.37, .28));
        else {
          ballArrow(context, p(.29, .61), p(.25, .72), p(.20, .75), p(.17, .83));
          ballArrow(context, p(.46, .58), p(.59, .61), p(.66, .63), p(.76, .69));
        }
      } else if (!branches) {
        if (guide.dataset.lesson === "spawn") ballArrow(context, p(.22, .09), p(.20, .115), p(.18, .141), p(.18, .16));
        ballArrow(context, p(.39, .23), p(.62, .11), p(.74, .23), p(.74, .46));
      } else {
        ballArrow(context, p(.65, .76), p(.65, .84), p(.58, .85), p(.58, .91));
        ballArrow(context, p(.81, .76), p(.81, .84), p(.86, .85), p(.86, .91));
      }
    }
  }

  function knot() {
    const el = make("i", "workshop-knot");
    el.setAttribute("aria-hidden", "true");
    return el;
  }

  function stamp(card, inGuide = false) {
    const part = physics.parts[card.type];
    const button = make(inGuide ? "div" : "button", "workshop-stamp");
    const img = make("img");
    img.src = photo(card.type);
    img.alt = "";
    button.append(img, make("span", "", part.name));
    button.style.setProperty("--index", card.index);
    if (inGuide) {
      button.classList.add("workshop-reveal");
      button.style.setProperty("--beat", (1580 + card.index * 110) + "ms");
      return button;
    }
    button.type = "button";
    button.dataset.card = card.index;
    button.disabled = phase !== "place";
    button.title = part.detail;
    button.draggable = !button.disabled;
    button.setAttribute("aria-pressed", String(selected === card.index));
    if (Object.hasOwn(run.placements, card.index)) button.dataset.placed = "";
    if (newlyIssued.has(card.index)) button.dataset.new = "";
    button.addEventListener("click", () => {
      newlyIssued.clear();
      selected = selected === card.index ? null : card.index;
      sound.play("place");
      render();
    });
    button.addEventListener("dragstart", event => {
      selected = card.index;
      event.dataTransfer.setData("text/plain", String(card.index));
      event.dataTransfer.effectAllowed = "move";
      paint();
    });
    return button;
  }

  function showGuide() {
    if (guide.open || phase === "flight") return;
    guide.dataset.lesson = run.id;
    by("guide-title").textContent = lesson.title + "！";
    by("guide-caption").textContent = lesson.caption;
    const cards = lesson.cards.slice(0, 2);
    const source = by("demo-source"), target = by("demo-target");
    const showsBin = run.id === "first" || run.id === "aim";
    source.hidden = !cards[0];
    if (cards[0]) source.src = photo(cards[0].type);
    target.hidden = !cards[1];
    if (cards[1]) target.src = photo(cards[1].type);
    by("demo-bin").hidden = !showsBin;
    if (showsBin) by("demo-value").textContent = "+" + Math.max(...map.bins.map(bin => bin.points));
    const deck = by("guide-stock");
    deck.hidden = !cards.length;
    deck.replaceChildren(...(cards.length ? [knot(), ...cards.map((card, index) => stamp({ ...card, index }, true))] : []));
    guide.showModal();
    guide.scrollTop = 0;
    diagramRoutes();
  }

  function finishGuide() {
    if (!guide.open || !run) return;
    guide.close();
    if (!debugPlay) {
      visited.add(run.id);
      try { localStorage.setItem(memoryKey(run.id), "seen"); } catch {}
    }
    newlyIssued = new Set(model.available(run).map(card => card.index));
    render();
    (by("stock").querySelector("button") ?? by("launch")).focus({ preventScroll: true });
  }

  by("try").addEventListener("click", finishGuide);
  guide.addEventListener("cancel", event => {
    event.preventDefault();
    finishGuide();
  });
  by("help").addEventListener("click", showGuide);

  function suggestedSlot() {
    if (phase !== "place" || selected === null) return -1;
    const slot = lesson.cards[selected].hint;
    return Object.values(run.placements).includes(slot) ? -1 : slot;
  }

  function paint(now = performance.now()) {
    if (!run || shell.hidden) return;
    const sim = flight?.sim;
    const hint = suggestedSlot();
    draw({
      map, simTick: sim?.tick ?? 0, launchAim: 0, layout: model.layout(run),
      suggested: hint, selected: hint >= 0 ? lesson.cards[selected].type : null, moving: run.placements[selected],
      pinKicks: flight?.pins, launcherKicks: flight?.mouths, brokenCrates: sim?.brokenCrates,
      balls: sim?.balls ?? [], ballPostage: flight?.postage.hits, ballAccents: flight?.accents, chambers: sim?.chambers, held: {}, reserve: {}, effects: flight?.effects ?? [],
      active: [], idle: !sim,
      paths: !sim && routeView === 1 ? (review?.paths ?? []) : [],
      routePreview: !sim && routeView === 0 ? review?.keyPaths : null,
      now, animate: !motion.matches, shake: !motion.matches && !!sim
    });
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    paint();
  }

  function put(index, slot) {
    if (phase !== "place" || index == null) return;
    const before = { ...run.placements };
    if (!model.place(run, map, index, slot) || before[index] === slot) return;
    newlyIssued.clear();
    changes.push(before);
    selected = null;
    sound.unlock();
    sound.play("place");
    render();
  }

  const sockets = by("sockets");
  function renderSockets() {
    const placed = new Map(Object.entries(run.placements).map(([card, slot]) => [slot, Number(card)]));
    const live = phase === "place";
    sockets.hidden = !live;
    if (!live) return;
    const hint = suggestedSlot();
    const nodes = map.slots.slice(1).flatMap((position, i) => {
      const slot = i + 1;
      if (lesson.mounts && !lesson.mounts.includes(slot)) return [];
      const index = placed.get(slot);
      const button = make("button", "workshop-socket");
      button.type = "button";
      button.dataset.slot = slot;
      button.style.setProperty("--x", (position.x / physics.W * 100) + "%");
      button.style.setProperty("--y", (position.y / (map.height ?? physics.H) * 100) + "%");
      const area = position.x < ParcelMaps.center - 20 ? "左" : position.x > ParcelMaps.center + 20 ? "右" : "中";
      button.setAttribute("aria-label", "第 " + (position.row + 1) + " 排 · " + area + " · " +
        (index === undefined ? "摆放位 " + slot : physics.parts[lesson.cards[index].type].name));
      button.setAttribute("aria-pressed", String(index !== undefined && selected === index));
      if (index !== undefined) button.dataset.placed = "";
      if (slot === hint) {
        button.dataset.hint = "";
        button.setAttribute("aria-label", button.getAttribute("aria-label") + " · 建议位置");
      }
      button.addEventListener("click", () => {
        if (index === undefined) put(selected, slot);
        else {
          newlyIssued.clear();
          selected = selected === index ? null : index;
          render();
        }
      });
      button.addEventListener("dragover", event => { if (index === undefined) event.preventDefault(); });
      button.addEventListener("drop", event => {
        event.preventDefault();
        const card = event.dataTransfer.getData("text/plain");
        if (card && /^\d+$/.test(card)) put(Number(card), slot);
      });
      return [button];
    });
    sockets.replaceChildren(...nodes);
  }

  function score(live = 0) {
    const value = model.total(run) + live;
    by("score").textContent = value;
    postalStage.score(value, lesson.goal);
  }

  function renderReview() {
    const visible = Boolean(review) && phase !== "flight";
    const route = by("route");
    route.hidden = !visible;
    route.dataset.view = routeView === 2 ? "off" : "";
    route.textContent = routeLabels[routeView];
    route.setAttribute("aria-label", routeLabels[routeView] + "，切换至" + routeLabels[(routeView + 1) % routeLabels.length]);
    const receipt = by("receipt");
    receipt.hidden = !visible || phase === "place";
    if (!receipt.hidden) {
      receipt.textContent = "场地 +" + review.terrain + "　机关 +" + review.parts + "　落箱 +" + review.delivery
        + " · 金箱 " + review.gold + "/" + review.arrived;
    }
  }

  function cardList(cards) {
    const counts = new Map();
    for (const { type } of cards) counts.set(type, (counts.get(type) ?? 0) + 1);
    return [...counts].map(([type, count]) => count + " 张" + physics.parts[type].name).join("、");
  }

  function render() {
    const focused = document.activeElement;
    const cardFocus = focused?.dataset.card;
    const slotFocus = focused?.dataset.slot;
    const stock = model.available(run);
    by("title").textContent = (model.order.indexOf(run.id) + 1) + " · " + lesson.title;
    by("goal").textContent = lesson.goal;
    by("wave").textContent = run.mode === "all" ? "一次发齐 · 6 球" : lesson.balls.length === 1
      ? model.ballCount(run) + " 球" : "第 " + (run.wave + 1) + " / " + lesson.balls.length + " 波 · " + model.ballCount(run) + " 球";
    if (flight?.rescue) by("wave").textContent = "补投 · " + flight.launchCount + " 球";
    postalStage.pending(flight?.sim.queue.length ?? (phase === "place" ? model.ballCount(run) : 0), by("wave").textContent);
    by("modes").hidden = !debugPlay || run.id !== "cross" || run.shots.length !== 0 || phase !== "place";
    for (const button of by("modes").querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.workshopMode === run.mode));
    }
    by("help").disabled = phase === "flight";
    by("picker").disabled = phase === "flight";
    by("undo").hidden = !changes.length || phase !== "place";
    by("retry").hidden = phase !== "result";
    by("stock").hidden = phase !== "place" || !stock.length;
    by("stock").replaceChildren(...(by("stock").hidden ? [] : [knot(), ...stock.map(card => stamp(card))]));
    const ready = model.canLaunch(run);
    const primary = by("launch");
    primary.disabled = phase === "flight" || phase === "place" && !ready;
    const passed = phase === "result" && model.passed(run);
    primary.textContent = phase === "flight" ? "投递中…" : phase === "between" ? "领取第 2 波机关" : phase === "result"
      ? "查看结算" : "投放 " + model.ballCount(run) + " 颗";
    const card = selected === null ? null : lesson.cards[selected];
    const freshCards = stock.filter(item => item.wave === run.wave && !Object.hasOwn(run.placements, item.index));
    const nextCards = lesson.cards.filter(item => item.wave === run.wave + 1);
    const note = phase === "result"
      ? (passed ? "投递成功！" : "还差 " + (lesson.goal - model.total(run)) + " 分。") + " " + review.summary
      : phase === "between" ? review.summary + " 本波 +" + review.score + "，下一波新增 " + cardList(nextCards) + "。"
      : phase === "flight" ? "观察弹珠怎样接上机关。"
      : card ? (suggestedSlot() >= 0 ? "金圈是建议位，也可试别的空位。" : "点空位摆放，或换一张机关。")
      : run.wave > 0 && freshCards.length ? "新到 " + cardList(freshCards) + "。沿上一波球路摆放，旧机关也能挪。"
      : ready ? review && stock.length ? "球路来自上一投。摆法确认后再投放。" : lesson.tip && !stock.length
        ? lesson.tip : "摆放完成。点机关或邮票可移位。"
      : lesson.tip ?? "点一张机关邮票，再点棋盘空位。";
    by("status").textContent = note;
    renderReview();
    renderSockets();
    score(flight?.sim.score ?? 0);
    resize();
    if (cardFocus !== undefined) by("stock").querySelector('[data-card="' + cardFocus + '"]')?.focus({ preventScroll: true });
    if (slotFocus !== undefined) sockets.querySelector('[data-slot="' + slotFocus + '"]')?.focus({ preventScroll: true });
  }

  function open(id, mode, debug = false) {
    cancelAnimationFrame(frame);
    flight = null;
    if (resultDialog.open) resultDialog.close();
    if (picker.open) picker.close();
    if (guide.open) guide.close();
    if (!debug && !renderLife()) {
      leave();
      const hint = by("entry-hint");
      hint.hidden = false;
      hint.textContent = "体力用完了。下次恢复 " + by("life-timer").textContent + "。";
      return;
    }
    run = model.start(id, mode);
    debugPlay = debug;
    postage = 0;
    postalStage.reset();
    map = model.board(id);
    lesson = model.levels[id];
    reward = 0;
    phase = "place";
    selected = null;
    changes = [];
    review = null;
    routeView = 0;
    newlyIssued = new Set(model.available(run).map(card => card.index));
    by("combo").hidden = true;
    by("entry-hint").hidden = true;
    shell.dataset.pocket = String(Boolean(map.height) && id !== "spawn");
    shell.style.setProperty("--board-height", String(map.height ?? physics.H));
    homepage.hidden = true;
    shell.hidden = false;
    window.scrollTo(0, 0);
    sound.sync();
    if (lesson.cards.some(card => !Object.hasOwn(physics.parts, card.type))) {
      by("title").textContent = lesson.title;
      by("status").textContent = "游戏资源需要刷新。刷新后再进关。";
      by("launch").textContent = "资源待刷新";
      by("launch").disabled = true;
      by("stock").hidden = true;
      by("help").disabled = true;
      resize();
      return;
    }
    render();
    by("title").focus({ preventScroll: true });
    if (debug || !seen(id)) showGuide();
  }

  function leave() {
    cancelAnimationFrame(frame);
    flight = null;
    if (guide.open) guide.close();
    if (resultDialog.open) resultDialog.close();
    if (picker.open) picker.close();
    run = null;
    shell.hidden = true;
    homepage.hidden = false;
    by("start").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function changeMode(mode) {
    if (!debugPlay || phase !== "place" || run.shots.length || mode === run.mode) return;
    const placements = run.placements;
    run = model.start("cross", mode);
    const stock = model.available(run);
    const keep = new Set(stock.map(card => card.index));
    run.placements = Object.fromEntries(Object.entries(placements).filter(([card]) => keep.has(Number(card))));
    selected = null;
    changes = [];
    newlyIssued = new Set(stock.filter(card => !Object.hasOwn(placements, card.index)).map(card => card.index));
    render();
  }

  function showPicker(debug) {
    if (phase === "flight" && run || picker.open) return;
    const { game, progress } = profile();
    by("picker-title").textContent = debug ? "调试选关" : "投递路线";
    by("route-summary").hidden = debug;
    by("route-summary").textContent = "已投递 " + progress.complete + " / " + model.order.length;
    by("level-list").replaceChildren(...model.order.map((id, index) => {
      const entry = make("button", "secondary");
      entry.type = "button";
      entry.dataset.level = id;
      entry.append(make("span", "", (index + 1) + "　" + model.levels[id].title));
      if (!debug) {
        const cleared = game.postalClears?.[id] === true;
        const best = game.postalBest?.[id];
        entry.disabled = index > progress.last;
        if (id === progress.next && !cleared) entry.setAttribute("aria-current", "step");
        entry.append(make("small", "", entry.disabled ? "待解锁" : cleared
          ? Number.isSafeInteger(best) ? "最高 " + best + " 分" : "已投递" : "可投递"));
      }
      entry.addEventListener("click", () => {
        picker.close();
        if (run) collectWorkshopMail(() => open(id, undefined, debug));
        else open(id, undefined, debug);
      });
      return entry;
    }));
    picker.showModal();
    picker.scrollTop = 0;
  }

  function nextId(id) { return model.order[model.order.indexOf(id) + 1]; }

  function awardVictory() {
    if (debugPlay) return;
    const wasNext = profile().progress.next === run.id;
    const detail = { id: run.id, score: model.total(run), reward: 0 };
    window.dispatchEvent(new CustomEvent("postal-first-clear", { detail }));
    reward = detail.reward;
    const next = nextId(run.id);
    if (wasNext && next) {
      try { localStorage.setItem(mainlineKey, next); } catch {}
    }
    renderHomeLevel();
  }

  function showResult(kind = model.passed(run) ? "win" : "fail") {
    resultKind = kind;
    resultDialog.dataset.result = kind;
    const win = kind === "win";
    const rescue = kind === "rescue";
    by("result-icon").src = "postal/outcome-" + kind + ".webp";
    by("result-title").textContent = win ? "投递成功！" : rescue ? "再投一次？" : "投递未完成";
    const score = model.total(run);
    by("result-score").textContent = win ? score + " / " + lesson.goal + " 分" : "还差 " + (lesson.goal - score) + " 分";
    by("result-note").textContent = win ? review.summary + (reward ? " 首通奖励 +" + reward + " 金币。" : "")
      : rescue ? "保留摆法和已得分，补投 2 颗弹珠。每局一次。"
      : review.summary + (run.wave > 0 ? " 调整摆法可重投本波，前一波得分保留。" : "");
    by("result-main").textContent = win ? nextId(run.id) ? "下一关" : debugPlay ? "返回主页" : "查看投递路线"
      : rescue ? "补投 2 颗" : model.canRescue(run, map) ? "看看加投" : "调整摆法";
    by("result-secondary").textContent = rescue ? "返回结算" : win ? "看球路" : "调整摆法";
    by("result-secondary").hidden = !win && !rescue && !model.canRescue(run, map);
    by("result-dismiss").textContent = win ? "返回主页" : "结束本局";
    by("result-dismiss").hidden = win && !nextId(run.id);
    if (!resultDialog.open) resultDialog.showModal();
  }

  function retryResult() {
    if (!model.retryWave(run)) return;
    resultDialog.close();
    phase = "place";
    render();
  }

  function collectWorkshopMail(done) {
    cancelAnimationFrame(frame);
    const stamps = postage + (flight?.postage.total ?? 0);
    flight = null;
    postage = 0;
    if (resultDialog.open) resultDialog.close();
    postalStage.openMail(stamps, "workshop:" + run.id, !debugPlay, () => {
      postalStage.reset();
      done();
    });
  }

  function exitWorkshop() {
    recordLoss();
    collectWorkshopMail(leave);
  }

  by("picker").addEventListener("click", () => showPicker(true));
  by("picker-close").addEventListener("click", () => picker.close());
  by("result-main").addEventListener("click", () => {
    if (resultKind === "win") {
      const next = nextId(run.id);
      if (next) open(next, undefined, debugPlay);
      else {
        leave();
        if (!debugPlay) showPicker(false);
      }
    } else if (resultKind === "rescue") launch(true);
    else if (model.canRescue(run, map)) showResult("rescue");
    else retryResult();
  });
  by("result-secondary").addEventListener("click", () => {
    if (resultKind === "rescue") showResult("fail");
    else if (resultKind === "win") resultDialog.close();
    else retryResult();
  });
  by("result-dismiss").addEventListener("click", exitWorkshop);

  function collect(now, current) {
    const { sim } = current;
    for (const item of sim.events.slice(current.seen)) {
      const stamps = PostalDispatch.record(current.postage, item);
      if (item.kind === "drain") postalStage.drop(item, stamps, physics.W);
      if (item.pin != null) current.pins.set(item.pin, { ...item, start: now });
      if (item.mouth != null) current.mouths.set(item.mouth, { ...item, start: now });
      if (item.peg || item.kind === "peg") {
        sound.play("peg");
        continue;
      }
      const cue = item.kind === "drain" ? item.points >= 12 ? "gold" : "drain" : soundCues[item.kind];
      if (cue) sound.play(cue);
      if (item.kind === "split" && item.childIds) {
        current.accents.set(item.childIds[0], "left");
        current.accents.set(item.childIds[1], "right");
        const banner = by("combo");
        banner.hidden = false;
        banner.textContent = "一球变两球！";
        current.bannerUntil = now + 640;
      }
      const before = current.links.get(item.ballId);
      const link = before && item.slot != null && before.slot !== item.slot && item.tick - before.tick <= 144 ? before : null;
      if (item.slot != null && item.ballId != null) current.links.set(item.ballId, item);
      if (item.kind !== "landing" && item.kind !== "launch" && item.kind !== "hopperRelease") {
        current.effects.push({ ...item, link, peg: false, start: now, duration: item.points > 0 ? 660 : 430 });
      }
    }
    current.seen = sim.events.length;
    current.effects = current.effects.filter(item => now - item.start < item.duration).slice(-24);
    if (now > current.bannerUntil) by("combo").hidden = true;
  }

  function animate(now, current) {
    if (flight !== current) return;
    const { sim } = current;
    current.remaining += Math.min(.05, (now - (current.previous ?? now)) / 1000) * (motion.matches ? 1.65 : 1.35);
    current.previous = now;
    while (!sim.done && current.remaining >= physics.step) {
      physics.update(sim);
      current.remaining -= physics.step;
      if (sim.tick % 9 === 0) for (const ball of sim.balls) {
        if (!current.paths.has(ball.id)) current.paths.set(ball.id, []);
        current.paths.get(ball.id).push([sim.tick, Math.round(ball.x), Math.round(ball.y)]);
      }
    }
    collect(now, current);
    postalStage.pending(sim.queue.length, by("wave").textContent);
    score(sim.score);
    paint(now);
    if (sim.done) {
      current.endedAt ??= now;
      if (now - current.endedAt >= (motion.matches ? 90 : 570)) {
        review = model.reviewShot(run.id, sim, current.paths);
        if (current.rescue) run.bonusScore += review.score;
        else run.shots.push({ score: review.score });
        routeView = 0;
        postage += current.postage.total;
        flight = null;
        by("combo").hidden = true;
        phase = model.finalWave(run) ? "result" : "between";
        if (phase === "result") {
          if (model.passed(run)) awardVictory();
          collectWorkshopMail(() => {
            render();
            showResult();
          });
        } else {
          render();
          by("launch").focus({ preventScroll: true });
        }
        return;
      }
    }
    frame = requestAnimationFrame(time => animate(time, current));
  }

  function launch(rescue = false) {
    if (rescue ? phase !== "result" || !model.canRescue(run, map) : phase !== "place" || !model.canLaunch(run)) return;
    if (rescue) {
      run.rescued = true;
      resultDialog.close();
    }
    phase = "flight";
    selected = null;
    changes = [];
    newlyIssued.clear();
    sound.unlock();
    const options = model.shotOptions(run, map, rescue);
    flight = {
      sim: physics.create(options), launchCount: options.count, paths: new Map(), links: new Map(),
      postage: PostalDispatch.ledger(),
      pins: new Map(), mouths: new Map(), accents: new Map(), effects: [], seen: 0, remaining: 0, bannerUntil: 0, rescue
    };
    const current = flight;
    render();
    frame = requestAnimationFrame(time => animate(time, current));
  }

  by("launch").addEventListener("click", () => {
    if (phase === "place") launch();
    else if (phase === "between") {
      run.wave++;
      selected = null;
      changes = [];
      newlyIssued = new Set(model.available(run).filter(card => card.wave === run.wave).map(card => card.index));
      phase = "place";
      render();
    } else if (phase === "result") showResult();
  });
  by("undo").addEventListener("click", () => {
    if (phase !== "place" || !changes.length) return;
    run.placements = changes.pop();
    selected = null;
    render();
  });
  by("retry").addEventListener("click", () => {
    recordLoss();
    open(run.id, run.mode, debugPlay);
  });
  by("route").addEventListener("click", () => {
    routeView = (routeView + 1) % routeLabels.length;
    renderReview();
    paint();
  });
  by("home").addEventListener("click", exitWorkshop);
  for (const button of by("modes").querySelectorAll("button")) {
    button.addEventListener("click", () => changeMode(button.dataset.workshopMode));
  }

  function profile() {
    let saved;
    try { saved = localStorage.getItem(mainlineKey); } catch {}
    const game = MarbleCampaign.load(localStorage);
    return { game, progress: model.progress(game.postalClears, saved) };
  }

  function renderHomeLevel() {
    const { progress } = profile();
    const done = progress.complete === model.order.length;
    by("start-label").textContent = done ? "查看投递路线" : progress.last > 0 ? "继续投递" : "开始投递";
    by("home-level").textContent = done ? model.order.length + " 关已全部投递"
      : "第 " + (progress.last + 1) + " 关 · " + model.levels[progress.next].title;
  }
  renderHomeLevel();
  renderLife();
  setInterval(() => { if (!homepage.hidden) renderLife(); }, 1000);
  window.addEventListener("storage", event => {
    if (event.key === lifeKey) {
      life = loadLife();
      renderLife();
    }
  });
  by("start").addEventListener("click", () => {
    const { progress } = profile();
    if (progress.complete === model.order.length) showPicker(false);
    else open(progress.next);
  });
  by("cross-entry").addEventListener("click", () => showPicker(true));
  by("map-entry").addEventListener("click", () => showPicker(false));
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(diagramRoutes).observe(by("guide-route"));
  const params = new URLSearchParams(location.search);
  const direct = params.get("lesson") ?? model.order[Number(params.get("level")) - 1];
  if (model.order.includes(direct) && !params.has("board") && !params.has("playtest")) open(direct, params.get("mode"), true);
})();
