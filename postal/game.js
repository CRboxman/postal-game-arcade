"use strict";

const get = id => document.getElementById(id);
const canvas = get("factory");
const board = makeFactoryBoard(canvas, () => { if (state && !get("game").hidden && !flight) draw(); }, { postal: true });
const postalClassic = PostalDispatch.surface(get("game"), canvas);
const boardView = get("board-view");
const sound = makeFactorySound();
const tutorialSlots = { points: 7, spring: 8, destination: 4 };
const { W, H, step, starter, parts, shotSeed, create, update, scoreBreakdown, placementOutcome, samplePlacement } = ParcelPhysics;
const { throwsPerOrder, upgrades, kits, specialties, rankOpeningPairs, openingSlots, market, badgeProgress, afterThrow } = ParcelOrders;
const { templates, obstacles, resolve, waveBoard, trayTop } = ParcelMaps;
const chapters = ["duet", "sorting", "bypass", "returns", "swerve", "popper"];
const totalThrows = 3 * throwsPerOrder;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const saveKey = "parcel-works-arcade-v1";
let map = resolve();
let slots = map.slots;
let targets = map.targets;
const socketButtons = slots.map((_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "socket";
  button.dataset.slot = index;
  button.addEventListener("click", () => useSocket(index));
  get("sockets").append(button);
  return button;
});

let state;
let trial = null;
let selected = null;
let moving = null;
let flight = null;
let frame = 0;
let effects = [];
let cardSignature = "";
let placement = new Map();
let placementReady = false;
let placementCandidates = [];
let previewSlot = -1;
let placementVersion = 0;
let placementWorker = null;
const placementSamples = 10;
let reviewIndex = -1;
let openingPairs = [];
const cachedRuns = new Map();
let cardGesture = null;
let settingsPausedFlight = null;

function newState(seed, mapId, { tutorial = false, challenge = false } = {}) {
  return {
    seed, mapId, tutorial, challenge, stage: 0, terrainStartStage: 0, score: 0, totalShots: 0,
    layout: tutorial ? { [tutorialSlots.points]: "points", [tutorialSlots.spring]: "spring" } : {},
    held: {}, reserve: {}, active: [], phase: tutorial ? "ready" : "kit", kit: tutorial ? "rebound" : null,
    build: null, specialty: null, routeUnits: 0, routeBonus: false,
    rerolls: 1, last: null, history: [], peak: 0, highest: 0, chainPeak: 0, success: false
  };
}

function guiding() {
  return state.tutorial && state.totalShots < 2;
}

function teachingMove() {
  return guiding() && state.build?.kind === "tutorial" && state.phase === "build";
}

function stageThrows() {
  return state.history.filter(shot => shot.stage === state.stage + 1).length;
}

function extraAvailable() {
  return state.phase === "delivery" && stageThrows() < throwsPerOrder;
}

function canRetry(run) {
  return run?.phase === "result" && !run.success && !!run.last?.before;
}

function save() {
  if (trial) return;
  cachedRuns.set(state.mapId, state);
  try {
    localStorage.setItem(saveKey + ":" + state.mapId, JSON.stringify(state));
  } catch {
    // Restricted storage leaves the current play session intact.
  }
}

function restore(mapId) {
  try {
    if (state?.mapId === mapId) return state;
    if (cachedRuns.has(mapId)) return cachedRuns.get(mapId);
    const stored = JSON.parse(localStorage.getItem(saveKey + ":" + mapId));
    if (stored?.mapId === mapId && Number.isInteger(stored.stage) && templates[mapId].targets[stored.stage]
      && ["kit", "specialty", "ready", "build", "delivery", "result"].includes(stored.phase)
      && Number.isInteger(stored.score) && Number.isInteger(stored.totalShots) && stored.totalShots <= totalThrows
      && stored.layout && !stored.layout[starter] && Object.values(stored.layout).every(id => Object.hasOwn(parts, id))
      && Array.isArray(stored.active) && Array.isArray(stored.history)
      && (stored.phase !== "build" || (stored.build?.remaining > 0 && Array.isArray(stored.build.offers)))) return stored;
  } catch {
    // Treat invalid or unavailable storage as a new session.
  }
  return null;
}

function readRecords() {
  try {
    return JSON.parse(localStorage.getItem(saveKey + ":records")) ?? {};
  } catch {
    return {};
  }
}

let records = readRecords();
let selectedChapter = chapters.find(id => !records[id]?.cleared) ?? chapters[0];

function recordRun() {
  const old = records[state.mapId];
  records[state.mapId] = {
    best: Math.max(old?.best ?? 0, state.score),
    chain: Math.max(old?.chain ?? 0, state.chainPeak),
    cleared: state.success || Boolean(old?.cleared),
    challengeCleared: Boolean(old?.challengeCleared) || (state.challenge && state.success),
    badge: Boolean(old?.badge) || badgeProgress(map, state.history) >= map.badge.goal,
    routes: [...new Set([...(old?.routes ?? []),
      ...(state.specialty && (state.routeUnits ?? 0) >= specialties[state.specialty].goal ? [state.specialty] : [])])]
  };
  try {
    localStorage.setItem(saveKey + ":records", JSON.stringify(records));
  } catch {
    // Keep the result on this device for the open session.
  }
}

function openChapter(id) {
  const stored = restore(id);
  if (stored && stored.phase !== "result") return activate(stored, true);
  const seed = stored ? shotSeed(stored.seed, 19) : 17 + Object.keys(templates).indexOf(id) * 47;
  activate(newState(seed, id, { tutorial: !stored && id === "sorting" }), true);
}

function showDispatch(focus = false, selecting = false) {
  if (flight) return;
  if (state) save();
  placementVersion++;
  placementWorker?.terminate();
  placementWorker = null;
  get("game").hidden = true;
  get("result").hidden = true;
  get("dispatch").hidden = selecting;
  get("chapter-select").hidden = !selecting;
  window.scrollTo(0, 0);
  if (!selecting) {
    get("home-level").textContent = "Level " + (chapters.indexOf(selectedChapter) + 1);
    if (focus) get("campaign-sample").focus({ preventScroll: true });
    return;
  }
  const completed = chapters.filter(id => records[id]?.cleared).length;
  setProgress("chapters-progress", completed, chapters.length);
  const cards = chapters.map((id, index) => {
    const item = templates[id];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "route-card";
    card.dataset.map = id;
    card.title = item.detail;
    const number = document.createElement("strong");
    number.textContent = "第 " + (index + 1) + " 章";
    const preview = document.createElement("span");
    preview.className = "postal-route-art";
    preview.setAttribute("aria-hidden", "true");
    const icon = new Image();
    icon.src = "postal/chapter-" + id + ".webp";
    icon.alt = "";
    preview.append(icon);
    const name = document.createElement("span");
    name.className = "postal-route-name";
    name.textContent = item.title;
    card.append(number, preview, name);
    if (records[id]?.cleared) card.setAttribute("aria-label", number.textContent + " " + item.title + "，已通关");
    card.addEventListener("click", () => selectChapter(id));
    return card;
  });
  get("route-cards").replaceChildren(...cards);
  selectChapter(selectedChapter);
  if (focus) get("routes-title").focus({ preventScroll: true });
}

function selectChapter(id) {
  selectedChapter = id;
  for (const card of get("route-cards").children) {
    card.setAttribute("aria-pressed", String(card.dataset.map === id));
  }
  const stored = restore(id);
  const resume = stored && stored.phase !== "result";
  get("chapter-start").textContent = resume ? "继续投递" : "开始投递";
  get("selected-last-result").hidden = !canRetry(stored);
  get("selected-challenge").hidden = !records[id]?.cleared || Boolean(resume);
}

function setProgress(id, value, total) {
  const meter = get(id);
  meter.setAttribute("aria-valuemax", total);
  meter.setAttribute("aria-valuenow", value);
  meter.firstElementChild.style.width = 100 * value / total + "%";
}

function terrainWave() {
  return state.stage - (state.terrainStartStage ?? state.stage);
}

function refreshMap() {
  map = waveBoard(state.mapId, state.seed, trial ? trial.shot.terrainWave ?? 0 : terrainWave());
  slots = map.slots;
  targets = map.targets;
  get("game").dataset.map = map.id;
  get("board-view").setAttribute("aria-label", map.title + "棋盘，可上下滚动");
  socketButtons.forEach((button, index) => {
    const { x, y } = slots[index];
    button.style.setProperty("--x", (x / W * 100) + "%");
    button.style.setProperty("--y", (y / H * 100) + "%");
  });
  const names = [...new Set(map.pins.map(pin => pin.type))].filter(type => type !== "peg");
  get("terrain-key").replaceChildren(...names.map(type => {
    const item = obstacles[type];
    const span = document.createElement("span");
    const badge = document.createElement("b");
    badge.style.setProperty("--terrain", item.color);
    badge.textContent = item.icon;
    badge.setAttribute("aria-hidden", "true");
    span.title = item.detail;
    span.append(badge, item.name);
    return span;
  }));
}

function activate(next, focus = false) {
  cancelAnimationFrame(frame);
  frame = 0;
  flight = null;
  effects = [];
  moving = null;
  reviewIndex = -1;
  get("dispatch").hidden = true;
  get("chapter-select").hidden = true;
  get("game").hidden = false;
  get("result").hidden = true;
  state = next;
  postalClassic.reset(trial ? 0 : state.postage ?? 0);
  selectedChapter = next.mapId;
  state.terrainStartStage ??= state.stage;
  refreshMap();
  window.scrollTo(0, 0);
  openingPairs = state.build?.kind === "kit" ? rankOpeningPairs(kits[state.kit], state.seed, map) : [];
  selected = autoSelect();
  if (teachingMove()) moving = tutorialSlots.points;
  refreshPlacement();
  get("instructions").close();
  save();
  render();
  draw();
  if (state.phase === "result") showResult();
  else if (focus) {
    const nextAction = get("primary").hidden
      ? get("cards").firstElementChild ?? socketButtons.find(button => !button.disabled) : get("primary");
    nextAction?.focus({ preventScroll: true });
  }
}

function focusPrimary() {
  get("primary").focus({ preventScroll: true });
}

function availableCards() {
  const build = state.build;
  return build ? build.offers.filter(id => !build.picked.includes(id)) : [];
}

function autoSelect() {
  return state.phase === "build" && state.build.kind === "kit" ? availableCards()[0] ?? null : null;
}

function suggestedSocket() {
  if (teachingMove()) return tutorialSlots.destination;
  if (!selected || moving !== null) return -1;
  if (state.phase === "build" && state.build.kind === "kit") return openingSlots(kits[state.kit], selected, state.layout, openingPairs)[0] ?? -1;
  return previewSlot;
}

function dropOptions() {
  return {
    map, count: map.launches[state.stage], layout: state.layout, held: state.held, reserve: state.reserve, active: state.specialty ? [...state.active, state.specialty] : state.active,
    aim: shotAim(), seed: trial?.shot.before.seed ?? shotSeed(state.seed, guiding() ? 0 : state.totalShots)
  };
}

function shotAim() {
  return trial?.shot.aim ?? 0;
}

function refreshPlacement() {
  const version = ++placementVersion;
  placementWorker?.terminate();
  placementWorker = null;
  placement = new Map();
  placementReady = false;
  placementCandidates = [];
  previewSlot = -1;
  if (state.phase !== "build" || state.build.kind === "kit" || !selected || moving !== null) return;
  const options = dropOptions();
  const part = selected;

  function finish(results) {
    if (placementVersion !== version) return;
    placement = new Map(results.map(result => [result.index, result]));
    const byHit = results.filter(result => result.hits > 0)
      .sort((a, b) => b.hits - a.hits || b.score - a.score);
    const [first, ...others] = byHit;
    const alternative = others.sort((a, b) => b.relays - a.relays || b.hits - a.hits || b.score - a.score)[0];
    placementCandidates = [first, alternative].filter(Boolean);
    placementReady = true;
    previewSlot = first?.index ?? -1;
    render();
    draw();
  }

  // A local file preview can play even when its browser restricts Workers.
  function estimateInFrames() {
    const empty = slots.flatMap((_, index) => options.layout[index] || index === starter ? [] : [index]);
    const results = [];
    function nextSlot() {
      if (placementVersion !== version) return;
      results.push(...samplePlacement(options, part, placementSamples, empty.splice(0, 1)));
      if (empty.length) requestAnimationFrame(nextSlot);
      else finish(results);
    }
    requestAnimationFrame(nextSlot);
  }

  if (location.protocol !== "file:" && typeof Worker === "function") {
    try {
      const worker = new Worker("placement-worker.js");
      placementWorker = worker;
      worker.onmessage = ({ data }) => {
        worker.terminate();
        if (placementWorker === worker) placementWorker = null;
        finish(data);
      };
      worker.onerror = event => {
        event.preventDefault();
        if (placementVersion !== version) return;
        worker.terminate();
        placementWorker = null;
        estimateInFrames();
      };
      worker.postMessage({ options, part, samples: placementSamples });
      return;
    } catch {
      placementWorker?.terminate();
      placementWorker = null;
    }
  }
  estimateInFrames();
}

function renderPlacementOptions(show) {
  const section = get("placement-options");
  section.hidden = !show || !placementReady;
  if (section.hidden) return;
  const caption = get("placement-caption");
  caption.textContent = placementCandidates.length
    ? "试算 " + placementSamples + " 次。同球接力指同一颗球连续触发两件机关。"
    : "这件机关在当前布局的试算中没有触发。可试试别的位置。";
  get("placement-choices").replaceChildren(...placementCandidates.map((entry, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "placement-choice";
    button.setAttribute("aria-pressed", String(entry.index === previewSlot));
    const name = document.createElement("strong");
    const info = document.createElement("span");
    const pair = document.createElement("small");
    const counts = Math.round(entry.hits * placementSamples);
    name.textContent = (i === 0 ? "易触发" : entry.relays ? "接力备选" : "备选") + " · " + titleForSlot(entry.index);
    info.textContent = "触发 " + counts + "/" + placementSamples + " · 同球接力 " + entry.relays + "/" + placementSamples;
    pair.textContent = entry.partner ? pairName(selected, entry.partner, state.layout) + " · " + entry.partner.count + " 次" : "";
    pair.hidden = !entry.partner;
    button.append(name, info, pair);
    button.addEventListener("click", () => {
      previewSlot = entry.index;
      render();
      draw();
      get("round-info").close();
      socketButtons[entry.index].focus({ preventScroll: true });
    });
    return button;
  }));
}

function pairName(type, partner, layout) {
  const names = [parts[type].name, parts[layout[partner.slot]].name];
  return (partner.before ? names.reverse() : names).join(" → ");
}

function currentForecast() {
  const forecast = state.build?.forecast;
  return forecast?.aim === shotAim() ? forecast : null;
}

function renderPlacementResult(shot) {
  const result = get("placement-result");
  const plan = get("placement-plan");
  const outcome = shot?.placement;
  result.hidden = !outcome;
  if (outcome) {
    const { forecast, hits, actualLink } = outcome;
    const observed = actualLink ? pairName(forecast.type, actualLink, shot.layout) : "没有接上同球接力";
    result.textContent = parts[forecast.type].name + " · 投前 " + forecast.hits + "/" + placementSamples + " 次触发"
      + "、" + forecast.relays + "/" + placementSamples + " 次接力。本投触发 " + hits + " 次，" + observed + "。";
  }
  const next = !flight && currentForecast();
  plan.hidden = !next;
  if (next) plan.textContent = "本投观察 " + parts[next.type].name + " · 试算触发 " + next.hits + "/" + placementSamples
    + "，同球接力 " + next.relays + "/" + placementSamples;
}

function titleForSlot(index) {
  if (index === starter) return "备用位置";
  const { row, column } = slots[index];
  return "第 " + (row + 1) + " 排从左第 " + (column + 1) + " 位";
}

function selectedShot() {
  return state.history[reviewIndex] ?? state.last;
}

function note() {
  if (flight) return "";
  if (trial) {
    if (state.phase === "trial-result") return "试投结果仅供比较，原目标和纪录照旧。";
    if (moving === -1) return "选一件机关，再点新的空位。";
    if (moving !== null) return "点空位放下机关，储球会一起移动。";
    return state.build?.moved ? "保持原投的出球条件和布障。" : "挪一件机关，按原条件重投。";
  }
  if (state.phase === "delivery") return extraAvailable() ? "已经达标，可以结算，也可以加投冲纪录。" : "加投结束，可以结算。";
  if (guiding() && state.phase !== "result") {
    if (!state.totalShots) return "看计分块和弹力垫怎样接力。";
    return teachingMove() ? "把计分块往上挪到亮格，接住弹回来的球。" : "发球条件一样，看看移位后能接几次。";
  }
  if (state.phase === "kit") return "选一套起手机关，再把两件机关摆到亮起的节点。";
  if (state.phase === "specialty") return state.mapId === "duet"
    ? "固定三种玩法，选一种。下一组补给随玩法确定。" : "选个玩法，接下来会出现搭配它的机关。";
  if (state.phase === "result") {
    const shot = selectedShot();
    const devices = shot.chainRoute.map(({ slot }) => parts[shot.layout[slot]].name);
    return devices.length > 1 ? describeChain(shot)
      : "入箱 " + shot.drains.length + " 颗 · 接力 " + shot.chain + " 步";
  }
  if (moving === -1) return "点要挪动的机关。";
  if (moving !== null) return "点空位放下机关，储球会一起移动。";
  if (state.phase === "build") {
    if (state.build.kind === "kit" && selected) return "点亮格放下" + parts[selected].name + "。";
    if (selected) return "给" + parts[selected].name + "选一个空位。";
    if (state.build.kind === "award") return "玩法达标，本轮多一次摆放。";
    if (state.mapId === "duet") return state.build.fixedOffers
      ? "这组补给由玩法决定。选牌，再把机关摆上棋盘。"
      : "这组补给随本局和进度变化。同盘重开可以复盘。";
    const near = state.last?.near;
    if (state.last?.stage <= state.stage) return "上一轮过关了，带着机关和分数继续。";
    if (near != null && state.last.layout[near] === state.layout[near]) return "上投擦过" + parts[state.layout[near]].name + "。";
    return "选好补给，把机关摆上棋盘。";
  }
  return "摆好了就放球。";
}

function canMove() {
  return state.phase === "build" && state.build.kind === "trial" && !state.build.moved;
}

function canDropBall() {
  return !flight && (state.phase === "ready" || extraAvailable());
}

function render() {
  const choosingKit = state.phase === "kit";
  const choosingRoute = state.phase === "specialty";
  const building = state.phase === "build";
  const opening = building && state.build.kind === "kit";
  const end = state.phase === "result";
  const trialDone = state.phase === "trial-result";
  const delivery = state.phase === "delivery";
  const tutorialMove = teachingMove();
  get("game").classList.toggle("in-trial", Boolean(trial));
  boardView.setAttribute("aria-label", map.title + "全盘");
  get("game").classList.toggle("is-flying", Boolean(flight));
  const shot = end ? selectedShot() : state.last;
  const showChances = building && !opening && moving === null && !!selected;
  const openingPositions = opening && selected ? openingSlots(kits[state.kit], selected, state.layout, openingPairs) : [];
  const shownStage = (end && shot?.stage) || state.stage + 1;
  const chapterNumber = chapters.indexOf(state.mapId) + 1;
  get("chapter-battle").textContent = "关卡 " + chapterNumber + "-" + shownStage;
  get("wave-note").hidden = !map.moved?.length || stageThrows() > 0 || !!flight || !!trial || end;
  get("placement-key").hidden = !showChances;
  get("placement-pending").hidden = placementReady;
  get("placement-levels").hidden = !placementReady;
  renderPlacementOptions(showChances);
  get("review-steps").hidden = !end || state.history.length < 2;
  get("review-prev").disabled = reviewIndex <= 0;
  get("review-next").disabled = reviewIndex >= state.history.length - 1;
  get("review-position").textContent = shot?.number ? "第 " + shot.number + " 投" : "";
  get("shots").hidden = end || !!trial;
  get("live-shot").hidden = !flight;
  get("view-details").disabled = !!flight;
  if (!flight || flight.sim.tick === 0) get("assist-pill").hidden = true;
  get("undo").hidden = !!flight || !state.build?.undo.length;
  get("undo").textContent = "撤回";
  const spent = stageThrows() + Number(Boolean(flight));
  const shotLabel = "投数 " + Math.min(throwsPerOrder, spent + Number(!delivery && !flight)) + " / " + throwsPerOrder;
  postalClassic.pending(flight?.sim.queue.length ?? (end || trialDone || delivery && !extraAvailable() ? 0 : map.launches[state.stage]), shotLabel);
  get("hint-message").textContent = note();
  get("last-score").hidden = !shot || !!flight;
  const lineBonus = end && shot?.routeScore ? " · 玩法 +" + shot.routeScore : "";
  get("last-score").textContent = shot ? (end ? "本投 +" : "上投 +") + shot.score + lineBonus : "";
  get("chain").hidden = true;
  get("primary").hidden = !(flight || trialDone || end || delivery || canDropBall());
  get("skip-guide").hidden = Boolean(flight) || !guiding() || state.totalShots > 0;
  get("extra-throw").hidden = Boolean(flight) || !extraAvailable();
  renderReceipt(flight ? null : shot, end);
  renderPlacementResult(flight ? null : shot);
  get("primary").textContent = flight ? (flight.fast ? "加速中" : "加速")
    : trial ? (trialDone ? "换个位置再试" : "按原条件试投")
    : end ? "返回结算" : delivery ? "查看结算" : "投放 " + map.launches[state.stage] + " 颗";
  get("primary").disabled = !!flight && (flight.fast || flight.paused);
  get("pause").hidden = !flight;
  get("pause").textContent = flight?.paused ? "继续" : "暂停";
  get("maps").textContent = trial ? "返回结算" : "返回选章";
  get("maps").setAttribute("aria-label", trial ? "返回原结算" : "存档并回到章节");
  get("reroll").hidden = !!trial || !building || opening || moving !== null || !state.rerolls || state.build.undo.length > 0 || state.stage === 0;
  get("reroll").textContent = "换牌";
  get("move").hidden = !canMove();
  get("move").textContent = moving !== null ? "取消挪动" : "挪一件";
  get("help").disabled = !!flight;
  renderCards(choosingKit, choosingRoute, building);
  get("card-tray").hidden = get("cards").hidden && (Boolean(flight) || state.phase === "ready");
  const suggested = suggestedSocket();
  const brightSockets = new Set(placementReady ? [...placement.values()]
    .sort((a, b) => b.hits - a.hits || b.score - a.score)
    .slice(0, 6).map(item => item.index) : [7, 9, 13, 16, 20, 23]);
  if (suggested >= 0) brightSockets.add(suggested);
  socketButtons.forEach((button, i) => {
    const piece = state.layout[i];
    const availability = tutorialMove ? i === tutorialSlots.destination
      : building && i !== starter && (moving === -1 ? Boolean(piece)
        : !piece && (moving !== null || (selected && (!opening || openingPositions.includes(i)))));
    button.disabled = !availability;
    button.classList.toggle("available", !!availability && moving !== -1);
    button.classList.toggle("featured-socket", !!availability && (opening || brightSockets.has(i)));
    button.classList.toggle("opening-choice", !!availability && opening);
    button.classList.toggle("suggested", !!availability && suggested === i);
    button.classList.toggle("tutorial-target", tutorialMove && Boolean(availability));
    const estimate = showChances && placementReady ? placement.get(i) : null;
    const level = estimate ? estimate.hits >= .6 ? "high" : estimate.hits >= .25 ? "medium" : "low" : "";
    button.dataset.chance = level;
    button.title = estimate ? "试算触发 " + Math.round(placementSamples * estimate.hits) + "/" + placementSamples
      + "，同球接力 " + estimate.relays + "/" + placementSamples : "";
    button.classList.toggle("scrap", !!availability && moving === -1);
    button.classList.toggle("near-miss", building && moving === null && !opening && Boolean(piece) &&
      state.last?.near === i && state.last.layout[i] === piece);
    button.setAttribute("aria-label", titleForSlot(i) + (piece ? "，" + parts[piece].name : "，空位")
      + (tutorialMove && availability ? "，把计分块放到这里" : estimate ? "，" + button.title : availability && opening ? "，推荐位置" : ""));
  });
  updateScore();
  updateBadge(end && shot ? state.history.slice(0, shot.number) : state.history);
}

function updateBadge(history = state.history) {
  const live = flight?.deliveries;
  const badge = badgeProgress(map, live?.length ? [...history, { drains: live }] : history);
  get("badge-detail").textContent = (state.challenge ? "进阶 · " : "") + map.badge.detail;
  get("badge-value").textContent = badge + " / " + map.badge.goal;
  get("badge-value").classList.toggle("earned", badge === map.badge.goal);
}

function describeChain(shot) {
  return shot.chainRoute.slice(0, 4).map(({ slot }) => parts[shot.layout[slot]].name).join(" → ")
    + (shot.chainRoute.length > 4 ? "…" : "");
}

function describeShot(shot) {
  if (state.tutorial && shot.number === 2) {
    const first = state.history[0];
    return "移位前 " + first.chain + " 段接力、+" + first.score + "，移位后 " + shot.chain + " 段接力、+" + shot.score + "。";
  }
  const chain = shot.chain >= 2 ? describeChain(shot) + " · " + shot.chain + " 段接力" : "";
  const quiet = shot.near ?? Object.keys(shot.layout).find(slot => !shot.hits[slot]);
  if (quiet == null) return chain;
  const action = parts[shot.layout[quiet]].name + "这投没触发，可试着靠近球路。";
  return chain ? chain + "。 " + action : action;
}

function renderReceipt(shot, reviewing) {
  const receipt = get("shot-receipt");
  const split = shot?.breakdown;
  const takeaway = get("shot-takeaway");
  takeaway.textContent = trial ? (state.phase === "trial-result" ? trialComparison(shot) : "")
    : shot && (!reviewing || (state.tutorial && shot.number === 2)) ? describeShot(shot) : "";
  takeaway.hidden = !takeaway.textContent;
  receipt.hidden = !split;
  if (!split) return;
  get("receipt-title").textContent = (trial ? (state.phase === "trial-result" ? "本次试投" : "原末投") : "第 " + shot.number + " 投")
    + "得分";
  get("receipt-values").replaceChildren(...[
    ["钉板与障碍", split.terrain], ["机关与增益", split.devices],
    ["落箱奖励", split.delivery], ["玩法", split.route]
  ].map(([label, points]) => {
    const item = document.createElement("div");
    const term = document.createElement("dt");
    const value = document.createElement("dd");
    term.textContent = label;
    value.textContent = "+" + points;
    item.append(term, value);
    return item;
  }));
}

function renderDockPrompt() {
  let title = "准备好了";
  let help = "点右下角投放";
  const phase = state.phase;
  if (flight) {
    title = flight.paused ? "已暂停" : "弹珠滚动中";
    help = "";
  } else if (phase === "kit") {
    title = "选择 1 套起手机关";
    help = "摆好套件里的 2 件机关后即可投放";
  } else if (phase === "specialty") {
    title = "三选一 · 选一种玩法";
    help = "选好玩法后，再挑机关 · 长按看效果";
  } else if (phase === "build") {
    const { kind, remaining, picked, offers } = state.build;
    if (kind === "tutorial" || kind === "trial") {
      title = "先挪动 1 件机关";
      help = note();
    } else if (kind === "kit") {
      title = "还需摆放 " + remaining + " 件起手机关";
      help = selected ? "把「" + parts[selected].name + "」摆到亮起的节点" : "可点牌或拖到棋盘节点";
    } else {
      const count = picked.length + remaining;
      const quota = offers.length === 3 && count <= 3 ? "三选" + ["", "一", "二", "三"][count] : "选 " + count + " 张";
      title = quota + " · 还差 " + remaining + " 张";
      help = selected ? "把「" + parts[selected].name + "」摆到亮起的节点" : "选够并摆好后即可投放 · 长按看效果";
    }
  } else if (phase === "result") {
    title = "逐投回看";
    help = "在底部切换投次";
  } else if (phase === "trial-result") {
    title = "练习已完成";
    help = "查看详情，对比调整前后";
  } else if (phase === "delivery") {
    title = "已达成关卡目标";
    help = extraAvailable() ? "查看结算，或再投一次冲纪录" : "";
  }
  const guide = get("dock-guide");
  const prompt = get("card-prompt");
  if (prompt.textContent !== title) {
    prompt.textContent = title;
    guide.dataset.turn = guide.dataset.turn === "left" ? "right" : "left";
  }
  const instructions = get("card-controls");
  if (instructions.textContent !== help) instructions.textContent = help;
  instructions.hidden = !help;
}

function renderCards(choosingKit, choosingRoute, building) {
  const container = get("cards");
  const options = choosingKit ? Object.keys(kits) : choosingRoute ? Object.keys(specialties) : building ? availableCards() : [];
  const signature = (choosingKit ? "k" : choosingRoute ? "r" : "p") + options.join(",");
  container.hidden = !options.length;
  renderDockPrompt();
  container.classList.toggle("one", options.length === 1);
  container.classList.toggle("two", options.length === 2);
  container.classList.toggle("kits", choosingKit);
  container.classList.toggle("specialties", choosingRoute);
  container.setAttribute("aria-label", choosingKit ? "起手组合" : choosingRoute ? "选择玩法" : "可选机关与增益");
  if (signature !== cardSignature) {
    clearCardInput();
    cardSignature = signature;
    container.replaceChildren(...options.map(id => {
      const item = choosingKit ? kits[id] : choosingRoute ? specialties[id] : upgrades[id] ?? parts[id];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card";
      button.dataset.card = id;
      button.setAttribute("aria-label", item.name + "，" + item.detail);
      button.classList.toggle("boon-card", Object.hasOwn(upgrades, id));
      const chips = document.createElement("span");
      chips.className = "card-icons";
      chips.setAttribute("aria-hidden", "true");
      const icons = choosingKit ? item.parts : [id];
      for (const type of icons) {
        const info = parts[type] ?? item;
        const icon = document.createElement("span");
        icon.className = "part";
        icon.style.setProperty("--part-color", info.color);
        icon.textContent = info.icon;
        if (parts[type]) {
          const image = new Image();
          image.alt = "";
          image.addEventListener("load", () => {
            icon.classList.add("part-illustrated");
            icon.replaceChildren(image);
          });
          image.src = "parts/" + type + ".webp";
        }
        chips.append(icon);
      }
      const name = document.createElement("span");
      name.textContent = item.name;
      button.append(chips, name);
      const use = choosingKit ? () => selectKit(id) : choosingRoute ? () => selectSpecialty(id) : () => selectPart(id);
      bindCardInput(button, id, item, chips, building && Object.hasOwn(parts, id), use);
      return button;
    }));
  }
  for (const card of container.children) {
    if (parts[card.dataset.card]) card.setAttribute("aria-pressed", String(card.dataset.card === selected && moving === null));
  }
}

function showSkillTip(item, chips, button) {
  get("skill-title").textContent = item.name;
  get("skill-description").textContent = item.detail;
  get("skill-icon").replaceChildren(chips.cloneNode(true));
  const tip = get("skill-tip");
  tip.hidden = false;
  const card = button.getBoundingClientRect();
  const margin = tip.offsetWidth / 2 + 10;
  const top = card.top - tip.offsetHeight - 9;
  tip.style.left = Math.max(margin, Math.min(card.left + card.width / 2, innerWidth - margin)) + "px";
  tip.style.top = Math.max(8, top) + "px";
}

function slotUnderPointer(x, y) {
  return document.elementFromPoint(x, y)?.closest("#sockets .socket:not(:disabled)") ?? null;
}

function trackCardDrag(gesture) {
  if (cardGesture !== gesture) return;
  const { x, y } = gesture;
  const nextTarget = slotUnderPointer(x, y);
  if (gesture.target !== nextTarget) {
    gesture.target?.classList.remove("drop-target");
    nextTarget?.classList.add("drop-target");
    gesture.target = nextTarget;
    get("skill-drag").classList.toggle("snapped", Boolean(nextTarget));
    draw();
  }
  gesture.frame = requestAnimationFrame(() => trackCardDrag(gesture));
}

function clearCardInput() {
  const gesture = cardGesture;
  if (!gesture) return;
  cardGesture = null;
  clearTimeout(gesture.timer);
  cancelAnimationFrame(gesture.frame);
  gesture.target?.classList.remove("drop-target");
  if (gesture.button.hasPointerCapture(gesture.pointerId)) gesture.button.releasePointerCapture(gesture.pointerId);
  get("skill-tip").hidden = true;
  get("skill-drag").hidden = true;
  get("skill-drag").classList.remove("snapped");
  if (gesture.target && state && !get("game").hidden) draw();
}

function bindCardInput(button, id, item, chips, draggable, use) {
  button.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || cardGesture) return;
    const gesture = { button, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, status: "press", timer: 0, frame: 0 };
    cardGesture = gesture;
    button.setPointerCapture(event.pointerId);
    gesture.timer = setTimeout(() => {
      if (cardGesture !== gesture) return;
      gesture.status = "hold";
      showSkillTip(item, chips, button);
    }, 390);
  });
  button.addEventListener("pointermove", event => {
    const gesture = cardGesture;
    if (gesture?.pointerId !== event.pointerId || gesture.button !== button) return;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    if (gesture.status !== "drag" && Math.hypot(gesture.x - gesture.startX, gesture.y - gesture.startY) > 9) {
      clearTimeout(gesture.timer);
      get("skill-tip").hidden = true;
      gesture.status = draggable ? "drag" : "moved";
      if (draggable) {
        selectPart(id);
        get("skill-drag").replaceChildren(chips.cloneNode(true));
        get("skill-drag").hidden = false;
        trackCardDrag(gesture);
      }
    }
    if (gesture.status === "drag") {
      get("skill-drag").style.left = gesture.x + "px";
      get("skill-drag").style.top = gesture.y + "px";
    }
  });
  button.addEventListener("pointerup", event => {
    const gesture = cardGesture;
    if (gesture?.pointerId !== event.pointerId || gesture.button !== button) return;
    const target = gesture.status === "drag" ? slotUnderPointer(event.clientX, event.clientY) : null;
    clearCardInput();
    if (target && selected === id) useSocket(Number(target.dataset.slot));
    else if (gesture.status === "press") use();
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, event => {
      if (cardGesture?.pointerId === event.pointerId && cardGesture.button === button) clearCardInput();
    });
  }
  button.addEventListener("click", event => {
    if (event.detail === 0) use();
  });
}

function routeProgress(review = null) {
  const focus = specialties[state.specialty];
  const bar = get("route-progress");
  bar.hidden = !focus || (review && review.stage < 2);
  if (!focus) return;
  const done = review ? state.history.slice(0, review.number).reduce((sum, shot) => sum + (shot.routeUnits ?? 0), 0)
    : (state.routeUnits ?? 0) + (flight?.sim.routeUnits ?? 0);
  get("route-caption").textContent = focus.name + " · " + focus.metric;
  get("route-value").textContent = Math.min(done, focus.goal) + " / " + focus.goal;
  bar.classList.toggle("earned", done >= focus.goal);
  bar.style.setProperty("--focus-color", focus.color);
}

function updateScore(pulse = false) {
  const review = state.phase === "result" ? selectedShot() : null;
  routeProgress(review);
  const target = targets[review ? review.stage - 1 : state.stage];
  const value = review?.total ?? state.score + (flight?.sim.score || 0);
  if (flight) {
    get("live-score").textContent = "+" + flight.sim.score;
    get("live-bottom").textContent = flight.bottom ? "箱 +" + flight.bottom : "";
  }
  postalClassic.score(value, target);
  const count = get("count");
  if (pulse && count.textContent !== String(value)) {
    count.classList.remove("tick");
    void count.offsetWidth;
    count.classList.add("tick");
  }
  count.textContent = value;
  get("target").textContent = target;
  const progress = get("progress");
  progress.setAttribute("aria-valuemax", target);
  progress.setAttribute("aria-valuenow", Math.min(target, value));
  const reached = !review && value >= target;
  get("stage-banner").hidden = !reached;
  get("stage-banner").textContent = reached ? (state.challenge ? "得分达标" : "已达标") : "";
  get("production-label").hidden = reached;
  get("game").classList.toggle("goal-reached", reached);
  progress.firstElementChild.style.width = (Math.min(value, target) / target * 100) + "%";
}

function changePhase(phase) {
  state.phase = phase;
  selected = autoSelect();
  moving = teachingMove() ? tutorialSlots.points : null;
  refreshPlacement();
  render();
  draw();
}

function startBuild(kind, offers, remaining, fixedOffers = false) {
  state.build = { kind, offers, remaining, fixedOffers, moved: false, picked: [], undo: [] };
  changePhase("build");
}

function selectKit(id) {
  if (state.phase !== "kit" || !Object.hasOwn(kits, id)) return;
  state.kit = id;
  openingPairs = rankOpeningPairs(kits[id], state.seed, map);
  startBuild("kit", kits[id].parts, 2);
  save();
}

function selectSpecialty(id) {
  if (state.phase !== "specialty" || !Object.hasOwn(specialties, id)) return;
  state.specialty = id;
  state.routeUnits = 0;
  startBuild("early", market({ ...state, openingShop: true }), 2, true);
  save();
  get("cards").firstElementChild?.focus({ preventScroll: true });
}

function selectPart(id) {
  if (state.phase !== "build" || !availableCards().includes(id)) return;
  if (Object.hasOwn(upgrades, id)) {
    spendBuild({ part: id }, () => state.active.push(id));
    return;
  }
  selected = id;
  moving = null;
  refreshPlacement();
  render();
  draw();
}

function spendBuild({ part, moved = false, forecast = null }, apply) {
  const build = state.build;
  build.undo.push({
    layout: { ...state.layout }, held: { ...state.held }, reserve: { ...state.reserve }, active: [...state.active],
    remaining: build.remaining, picked: [...build.picked], moved: build.moved, forecast: build.forecast
  });
  apply();
  build.remaining--;
  build.forecast = forecast;
  if (part) build.picked.push(part);
  if (moved) build.moved = true;
  changePhase(build.remaining > 0 ? "build" : "ready");
  save();
  if (state.phase === "ready") focusPrimary();
}

function useSocket(index) {
  if (state.phase !== "build" || index === starter || (teachingMove() && index !== tutorialSlots.destination)) return;
  if (moving === -1) {
    if (!state.layout[index]) return;
    moving = index;
    render();
    draw();
    return;
  }
  if (state.layout[index]) return;
  if (moving !== null) {
    const old = moving;
    spendBuild({ moved: true }, () => {
      for (const group of [state.layout, state.held, state.reserve]) {
        if (Object.hasOwn(group, old)) group[index] = group[old];
        delete group[old];
      }
    });
    return;
  }
  if (!selected) return;
  if (state.build.kind === "kit" && !openingSlots(kits[state.kit], selected, state.layout, openingPairs).includes(index)) return;
  const estimate = placement.get(index);
  const forecast = estimate ? {
    index, type: selected, aim: shotAim(), hits: Math.round(estimate.hits * placementSamples),
    relays: estimate.relays, partner: estimate.partner
  } : null;
  spendBuild({ part: selected, forecast }, () => { state.layout[index] = selected; });
}

function dropBall() {
  if (!canDropBall()) return;
  sound.unlock();
  const options = dropOptions();
  const forecast = currentForecast();
  const sim = create(options);
  state.build = null;
  if (state.phase !== "delivery") state.phase = "ready";
  selected = null;
  moving = null;
  refreshPlacement();
  save();
  flight = {
    sim, forecast, postage: PostalDispatch.ledger(), before: { seed: options.seed, held: { ...state.held }, reserve: { ...state.reserve } }, lastFrame: null, remaining: 0, seen: 0, endedAt: null, fast: false,
    paths: new Map(), chain: 0, chainAt: -Infinity, lastPeg: -Infinity,
    lastHighlight: -Infinity, paused: false, bottom: 0, deliveries: [],
    links: new Map(), pinKicks: new Map(), launcherKicks: new Map()
  };
  effects = [];
  render();
  resize();
  frame = requestAnimationFrame(animate);
}

function addFeedback(events, now) {
  let landed = false;
  const gold = Math.max(...map.bins.map(bin => bin.points));
  for (const item of events) {
    const peg = item.kind === "peg";
    const stamps = PostalDispatch.record(flight.postage, item);
    if (item.kind === "drain") {
      postalClassic.drop(item, stamps, W);
      flight.bottom += item.points;
      flight.deliveries.push(item);
      landed = true;
      flight.paths.get(item.ballId)?.push([Math.round(item.x), item.y]);
    }
    const previous = item.ballId === null ? null : flight.links.get(item.ballId);
    const linked = item.chain >= 2 && previous && previous.slot !== item.slot && item.tick - previous.tick <= 144;
    if (!motion.matches && item.pin != null) flight.pinKicks.set(item.pin, { ...item, start: now });
    if (!motion.matches && item.mouth != null) flight.launcherKicks.set(item.mouth, { start: now });
    let cue = { launch: "launch", peg: "peg", spring: "spring", coil: "spring", split: "split",
      spawn: "spawn", rush: "rush", drain: "drain", crate: "crate" }[item.kind];
    if (item.kind === "launch" && map.launchers?.[item.mouth]?.kind === "cannon") cue = "cannon";
    if (item.kind === "drain" && item.points === gold) cue = "gold";
    if (linked && !cue) cue = "link";
    if (cue && (!flight.fast || cue === "gold" || cue === "crate" || linked)) sound.play(cue);
    if ((cue && cue !== "peg") || linked) flight.lastHighlight = now;
    if (item.kind === "launch") continue;
    if (item.chain > 0) {
      if (item.chain >= flight.chain || now - flight.chainAt > 680) {
        flight.chain = item.chain;
        flight.chainAt = now;
      }
      flight.links.set(item.ballId, item);
    }
    if (!motion.matches && (!peg || now - flight.lastPeg > 72)) {
      effects.push({ ...item, link: linked ? previous : null, start: now, peg,
        duration: cue === "crate" ? 720 : linked || cue === "gold" ? 690 : peg ? 230 : 475 });
      if (peg) flight.lastPeg = now;
    }
  }
  if (landed) updateBadge();
  const label = get("chain");
  label.hidden = flight.chain < 2 || now - flight.chainAt > 950;
  if (!label.hidden) label.textContent = "连锁 ×" + flight.chain;
}

function recordPaths(sim) {
  if (sim.tick % 7 !== 0) return;
  for (const ball of sim.balls) {
    if (!flight.paths.has(ball.id)) flight.paths.set(ball.id, []);
    const path = flight.paths.get(ball.id);
    path.push([Math.round(ball.x), Math.round(ball.y)]);
  }
}

function animate(now) {
  if (!flight || flight.paused) return;
  const sim = flight.sim;
  const dt = Math.min(.05, (now - (flight.lastFrame ?? now)) / 1000);
  flight.lastFrame = now;
  const quiet = now - flight.lastHighlight;
  const speed = flight.fast ? 3.5 : motion.matches ? 2.4 : quiet < 220 ? 1 : quiet < 720 ? 1.55 : 2.15;
  flight.remaining += dt * speed;
  while (!sim.done && flight.remaining >= step) {
    update(sim);
    recordPaths(sim);
    flight.remaining -= step;
  }
  if (sim.events.length > flight.seen) {
    addFeedback(sim.events.slice(flight.seen), now);
    flight.seen = sim.events.length;
    updateScore(true);
    postalClassic.pending(sim.queue.length, get("shots-count").textContent);
  }
  if (now - flight.chainAt > 950) get("chain").hidden = true;
  effects = effects.filter(effect => now - effect.start < effect.duration).slice(-18);
  get("assist-pill").hidden = !sim.balls.some(ball => ball.guided || sim.tick < ball.passUntil);
  draw(now);
  if (sim.done) {
    flight.endedAt ??= now;
    const settleDelay = motion.matches ? 60 : flight.fast ? 270 : 390;
    if (now - flight.endedAt >= settleDelay) {
      finishDrop();
      return;
    }
  }
  frame = requestAnimationFrame(animate);
}

function nearMiss(paths, hits, layout) {
  let nearest = null;
  let distance = 47;
  for (const index of Object.keys(layout).map(Number)) {
    if (hits[index]) continue;
    const { x, y } = slots[index];
    for (const path of paths) for (const [px, py] of path) {
      const gap = Math.hypot(x - px, y - py);
      if (gap < distance) {
        distance = gap;
        nearest = index;
      }
    }
  }
  return nearest;
}

function finishDrop() {
  const { sim, paths, forecast, before, postage } = flight;
  state.postage = (state.postage ?? 0) + postage.total;
  flight = null;
  effects = [];
  state.totalShots++;
  state.score += sim.score;
  state.routeUnits = (state.routeUnits ?? 0) + sim.routeUnits;
  state.held = sim.held;
  state.reserve = sim.reserve;
  const chain = sim.bestChain.map(index => sim.events[index]);
  state.chainPeak = Math.max(state.chainPeak, chain.length);
  state.peak = Math.max(state.peak, sim.peak);
  state.highest = Math.max(state.highest, sim.score);
  const hits = {};
  const hitTicks = new Map();
  let pegScore = 0;
  for (const event of sim.events) {
    if (event.kind === "peg") pegScore += event.points;
    if (event.chain && hitTicks.get(event.slot) !== event.tick) {
      hitTicks.set(event.slot, event.tick);
      hits[event.slot] = (hits[event.slot] || 0) + 1;
    }
  }
  const route = [...paths.values()];
  const drains = sim.events.filter(event => event.kind === "drain").map(({ bin, x, y, points, ballId }) => ({ bin, x, y, points, ballId }));
  const observed = forecast ? placementOutcome(sim.events, forecast.index) : null;
  const preferred = forecast?.partner;
  const actualLink = preferred ? observed.links.get(preferred.slot + ":" + preferred.before) : null;
  const shot = {
    brokenCrates: [...sim.brokenCrates], before, placement: observed ? { forecast, hits: observed.hits, actualLink: actualLink ?? observed.links.values().next().value ?? null } : null,
    drains, aim: shotAim(), breakdown: scoreBreakdown(sim),
    launches: map.launches[state.stage], rescues: sim.rescued, routeUnits: sim.routeUnits, routeScore: sim.routeScore,
    bottom: drains.reduce((sum, drain) => sum + drain.points, 0),
    number: state.totalShots, stage: state.stage + 1, terrainWave: trial ? trial.shot.terrainWave ?? 0 : terrainWave(),
    total: state.score, score: sim.score, pegScore, chain: chain.length,
    chainRoute: chain.map(({ slot, ballId }) => ({ slot, ballId })),
    chainPaths: [...new Set(chain.map(event => event.ballId))].map(id => paths.get(id)).filter(Boolean),
    near: nearMiss(route, hits, state.layout), paths: route, hits, layout: { ...state.layout },
    held: sim.held, reserve: sim.reserve, active: [...state.active]
  };
  state.history.push(shot);
  state.last = shot;
  if (trial) {
    changePhase("trial-result");
    focusPrimary();
    return;
  }
  const outcome = afterThrow({
    stage: state.stage, thrown: stageThrows(), score: state.score, goals: targets,
    challengeMet: !state.challenge || badgeProgress(map, state.history) >= map.badge.goal
  });
  if (outcome === "failed" || outcome === "won") {
    if (outcome === "won" && state.phase === "delivery") {
      changePhase("delivery");
      save();
    } else endRun(outcome === "won");
    return;
  }
  if (outcome === "delivery") {
    changePhase("delivery");
    save();
    return;
  }

  if (state.tutorial && state.totalShots === 1) {
    startBuild("tutorial", [], 1);
    save();
    return;
  }
  if (outcome === "next") {
    state.stage++;
    refreshMap();
  }
  if (state.stage === 1 && !state.specialty) {
    state.build = null;
    changePhase("specialty");
    save();
    get("cards").firstElementChild?.focus({ preventScroll: true });
    return;
  }
  const early = state.stage === 0;
  const focus = specialties[state.specialty];
  const award = Boolean(focus && state.routeUnits >= focus.goal && !state.routeBonus);
  if (award) state.routeBonus = true;
  startBuild(award ? "award" : early ? "early" : "normal", market(state), (early ? 2 : 1) + Number(award));
  save();
}

function openTrial() {
  const run = trial?.run ?? state;
  const shot = trial?.shot ?? run.last;
  if (flight || !canRetry(run)) return;
  trial = { run, shot };
  const history = run.history.slice(0, -1);
  activate({
    ...run, postage: 0, tutorial: false, phase: "build", totalShots: shot.number - 1, score: shot.total - shot.score,
    history, last: shot, layout: { ...shot.layout }, held: { ...shot.before.held }, reserve: { ...shot.before.reserve },
    active: [...shot.active],
    routeUnits: history.reduce((sum, prior) => sum + (prior.routeUnits ?? 0), 0),
    build: { kind: "trial", offers: [], remaining: 1, moved: false, picked: [], undo: [] }
  });
  moving = -1;
  render();
  draw();
  socketButtons.find(button => !button.disabled)?.focus({ preventScroll: true });
}

function trialComparison(shot) {
  if (!shot) return "";
  const original = trial.shot;
  const score = shot.score - original.score;
  const chain = shot.chain - original.chain;
  const delta = (value, units) => value === 0 ? units + "持平" : units + (value > 0 ? " +" : " −") + Math.abs(value);
  const shifted = Object.keys(original.layout).find(slot => !shot.layout[slot]);
  const move = shifted === undefined ? "" : "挪动" + parts[original.layout[shifted]].name + " · ";
  return move + original.score + " → " + shot.score + " 分 · " + delta(score, "得分")
    + " · " + delta(chain, "接力");
}

function closeTrial() {
  if (!trial || flight) return;
  state = trial.run;
  trial = null;
  showResult();
  get("retry-shot").focus({ preventScroll: true });
}

function collectClassicMail(done, landed = 0) {
  const stamps = (state.postage ?? 0) + landed;
  state.postage = 0;
  save();
  postalClassic.openMail(stamps, "classic:" + state.mapId, !trial, () => {
    postalClassic.reset();
    done();
  });
}

function endRun(success) {
  state.success = success;
  state.build = null;
  state.phase = "result";
  save();
  recordRun();
  collectClassicMail(() => {
    changePhase("result");
    showResult();
  });
}

function renderHistory() {
  const shots = state.history;
  const best = Math.max(0, ...shots.map(shot => shot.score));
  const peak = shots.findIndex(shot => shot.score === best);
  get("shot-history").hidden = shots.length === 0;
  get("history-shots").replaceChildren(...shots.map((shot, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "shot-button";
    button.style.setProperty("--score-level", (shot.score / Math.max(1, best) * 100) + "%");
    button.classList.toggle("best-shot", index === peak);
    button.setAttribute("aria-label", "复盘第 " + shot.number + " 投，得分 " + shot.score + (index === peak ? "，最高单投" : ""));
    button.title = "第 " + shot.number + " 投 +" + shot.score;
    const bar = document.createElement("span");
    bar.className = "shot-bar";
    bar.setAttribute("aria-hidden", "true");
    const score = document.createElement("b");
    score.className = "shot-amount";
    score.textContent = "+" + shot.score;
    const label = document.createElement("span");
    label.className = "shot-ordinal";
    label.textContent = shot.number;
    button.append(score, bar, label);
    button.addEventListener("click", () => openReview(index));
    return button;
  }));
}

function showResult() {
  reviewIndex = -1;
  renderHistory();
  const goal = targets[state.stage];
  const output = state.score;
  get("next-chapter").hidden = !state.success || chapters.indexOf(state.mapId) >= chapters.length - 1;
  const completedWaves = state.success ? targets.length : state.stage;
  get("result-chapter-line").textContent = "章节 " + (chapters.indexOf(state.mapId) + 1) + " / " + chapters.length
    + " · 完成波次 " + completedWaves + " / " + targets.length;
  setProgress("result-chapter-progress", completedWaves, targets.length);
  get("replay").hidden = !get("next-chapter").hidden;
  get("replay").textContent = state.success ? "换一盘" : "重试";
  get("replay-alt").hidden = !get("replay").hidden;
  get("result").querySelector(".postal-result-details").open = false;
  get("replay-same").textContent = "重玩本章";
  get("retry-shot").hidden = !canRetry(state);
  const chain = state.chainPeak;
  get("result-title").textContent = state.success ? (state.challenge ? "进阶投递完成" : "投递完成")
    : output < goal ? "还差 " + (goal - output) + " 得分" : "进阶目标未完成";
  get("result-target").textContent = goal;
  const focus = specialties[state.specialty];
  const routeLabel = get("result-route");
  routeLabel.hidden = !focus;
  if (focus) {
    const earned = state.routeUnits >= focus.goal;
    routeLabel.classList.toggle("earned", earned);
    const bonus = state.history.reduce((sum, shot) => sum + (shot.routeScore ?? 0), 0);
    routeLabel.textContent = focus.name + " · " + focus.metric + " " + Math.min(state.routeUnits, focus.goal) + "/" + focus.goal
      + (bonus ? " · 流派奖励 +" + bonus : "") + (earned ? " · 已精通" : "");
  }
  get("result-drains").textContent = state.history.reduce((count, shot) => count + shot.drains.length, 0);
  get("result-bottom").textContent = "+" + state.history.reduce((value, shot) => value + shot.bottom, 0);
  const badge = badgeProgress(map, state.history);
  const earned = badge === map.badge.goal;
  const label = get("result-badge-line");
  label.textContent = earned ? "获得奖章 · " + map.badge.name : map.badge.name + " · " + badge + " / " + map.badge.goal;
  label.classList.toggle("earned", earned);
  const takeaway = state.success ? "" : describeShot(state.last);
  get("result-detail").textContent = map.title + (takeaway ? " · " + takeaway : "");
  get("result-icon-glyph").textContent = state.success ? "✓" : "!";
  get("result-icon").classList.toggle("fail", !state.success);
  get("result").classList.toggle("success", state.success);
  const bestShot = state.history.find(shot => shot.chain === chain);
  get("best-chain-review").hidden = chain < 2 || !bestShot;
  get("best-chain-review").textContent = bestShot ? "查看第 " + bestShot.number + " 投的最佳接力" : "";
  get("game").hidden = true;
  const screen = get("result");
  screen.classList.remove("counting");
  screen.hidden = false;
  get("result-title").focus({ preventScroll: true });
  window.scrollTo(0, 0);

  get("result-count").textContent = output;
  get("result-chain").textContent = chain;
  if (!motion.matches) screen.classList.add("counting");
}

function draw(now = performance.now()) {
  const review = state.phase === "trial-result" ? state.last : state.phase === "result" ? selectedShot() : null;
  const showMove = !review && !flight && stageThrows() === 0;
  const shownMap = review && (review.terrainWave ?? 0) !== terrainWave()
    ? waveBoard(state.mapId, state.seed, review.terrainWave ?? 0) : map;
  const preview = placement.get(previewSlot);
  const partner = preview?.partner;
  board({
    placementLink: partner ? (partner.before ? [partner.slot, previewSlot] : [previewSlot, partner.slot]) : null,
    map: shownMap, simTick: flight?.sim.tick ?? 0, launchAim: review?.aim ?? shotAim(),
    pinKicks: flight?.pinKicks, launcherKicks: flight?.launcherKicks,
    brokenCrates: flight?.sim.brokenCrates ?? (review?.brokenCrates ? new Set(review.brokenCrates) : null),
    layout: review?.layout ?? state.layout,
    suggested: cardGesture?.target ? Number(cardGesture.target.dataset.slot) : suggestedSocket(), selected,
    moving: moving !== null && moving >= 0 ? moving : null,
    balls: flight?.sim.balls || [], ballPostage: flight?.postage.hits, held: flight?.sim.held ?? review?.held ?? state.held,
    reserve: flight?.sim.reserve ?? review?.reserve ?? state.reserve,
    effects, active: review?.active ?? state.active, idle: !flight && state.phase !== "result",
    paths: review?.paths ?? (!flight && ["build", "ready"].includes(state.phase)
      && (state.last?.terrainWave ?? 0) === terrainWave() ? state.last?.paths || [] : []),
    refreshedPins: showMove ? map.moved : null, previousPin: showMove ? map.movedFrom : null,
    review, teaching: !flight && guiding() ? state.last : null,
    now, animate: !motion.matches, shake: !motion.matches && !!flight && !flight.fast
  });
}

function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw();
}

get("primary").addEventListener("click", () => {
  if (flight) {
    flight.fast = true;
    render();
  } else if (state.phase === "trial-result") openTrial();
  else if (state.phase === "result") showResult();
  else if (state.phase === "delivery") endRun(true);
  else dropBall();
});
get("extra-throw").addEventListener("click", dropBall);
get("skip-guide").addEventListener("click", () => {
  if (guiding() && !state.totalShots && !flight) activate(newState(state.seed, state.mapId), true);
});
function updateSoundSwitch() {
  const toggle = get("sound");
  toggle.setAttribute("aria-checked", String(sound.enabled));
  toggle.lastElementChild.textContent = sound.enabled ? "开" : "关";
}

function pauseFlight(paused) {
  if (!flight || flight.paused === paused) return;
  flight.paused = paused;
  cancelAnimationFrame(frame);
  if (!paused) {
    flight.lastFrame = null;
    frame = requestAnimationFrame(animate);
  }
  render();
}

const postalSettings = get("postal-settings");
for (const button of document.querySelectorAll("[data-postal-settings]")) {
  button.addEventListener("click", () => {
    clearCardInput();
    sound.sync();
    updateSoundSwitch();
    const playing = !get("game").hidden;
    get("maps").hidden = !playing;
    get("postal-resume").textContent = playing ? "继续游戏" : "完成";
    if (playing && flight && !flight.paused) {
      settingsPausedFlight = flight;
      pauseFlight(true);
    }
    postalSettings.showModal();
  });
}
postalSettings.addEventListener("close", () => {
  const resume = flight && flight === settingsPausedFlight;
  settingsPausedFlight = null;
  if (resume) pauseFlight(false);
});
const resetConfirm = get("postal-reset-confirm");
get("postal-reset-save").addEventListener("click", () => {
  get("postal-reset-error").hidden = true;
  resetConfirm.showModal();
});
get("postal-reset-apply").addEventListener("click", () => {
  const exactKeys = new Set([
    MarbleCampaign.saveKey, "marble-playground-chapter-runs-v1", "parcel-postal-life",
    "parcel-postal-mainline", "parcel-score-display", "parcel-works-sound"
  ]);
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
    for (const key of keys) {
      if (exactKeys.has(key) || key?.startsWith(saveKey + ":") || key?.startsWith("parcel-postal-guide:")) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    get("postal-reset-error").hidden = false;
    return;
  }
  location.replace(location.pathname);
});

get("sound").addEventListener("click", () => {
  sound.toggle();
  updateSoundSwitch();
});
get("undo").addEventListener("click", () => {
  const build = state.build;
  if (flight || !build?.undo.length) return;
  const { layout, held, reserve, active, remaining, picked, moved, forecast } = build.undo.pop();
  Object.assign(state, { layout, held, reserve, active });
  Object.assign(build, { remaining, picked, moved, forecast });
  changePhase("build");
  save();
});
get("reroll").addEventListener("click", () => {
  if (state.phase !== "build" || state.build.kind === "kit" || !state.rerolls ||
      moving !== null || state.build.undo.length || state.stage === 0) return;
  const offers = Array.from({ length: 12 }, (_, i) => market(state, i + 1))
    .find(offer => offer.some(id => !state.build.offers.includes(id)));
  if (!offers) return;
  state.rerolls--;
  state.build.offers = offers;
  state.build.fixedOffers = false;
  changePhase("build");
  save();
});
get("move").addEventListener("click", () => {
  if (!canMove()) return;
  moving = moving === null ? -1 : null;
  selected = null;
  refreshPlacement();
  render();
  draw();
});
get("help").addEventListener("click", () => get("instructions").showModal());
get("view-details").addEventListener("click", () => {
  clearCardInput();
  get("round-info").showModal();
});
get("cards").addEventListener("dragstart", event => event.preventDefault());
get("cards").addEventListener("contextmenu", event => event.preventDefault());
window.addEventListener("blur", clearCardInput);
get("campaign-sample").addEventListener("click", () => showDispatch(true, true));
for (const button of document.querySelectorAll("[data-postal-shop]")) {
  button.addEventListener("click", () => get("campaign-shop").click());
}
get("chapters-home").addEventListener("click", () => showDispatch(true));
get("chapter-start").addEventListener("click", () => openChapter(selectedChapter));
get("selected-last-result").addEventListener("click", () => {
  const stored = restore(selectedChapter);
  if (canRetry(stored)) activate(stored, true);
});
get("selected-challenge").addEventListener("click", () => {
  const stored = restore(selectedChapter);
  const seed = stored ? shotSeed(stored.seed, 19) : 17 + Object.keys(templates).indexOf(selectedChapter) * 47;
  activate(newState(seed, selectedChapter, { challenge: true }), true);
});
get("maps").addEventListener("click", () => {
  settingsPausedFlight = null;
  postalSettings.close();
  cancelAnimationFrame(frame);
  const landed = flight?.postage.total ?? 0;
  flight = null;
  collectClassicMail(trial ? closeTrial : () => showDispatch(true, true), landed);
});
get("retry-shot").addEventListener("click", openTrial);
get("result-maps").addEventListener("click", () => showDispatch(true, true));
get("next-chapter").addEventListener("click", () => openChapter(chapters[chapters.indexOf(state.mapId) + 1]));
get("pause").addEventListener("click", () => { if (flight) pauseFlight(!flight.paused); });
for (const id of ["replay", "replay-alt"]) {
  get(id).addEventListener("click", () => activate(newState(shotSeed(state.seed, 19), state.mapId, { challenge: state.challenge }), true));
}
get("replay-same").addEventListener("click", () => activate(newState(state.seed, state.mapId, { challenge: state.challenge }), true));
get("best-chain-review").addEventListener("click", () => {
  openReview(state.history.findIndex(shot => shot.chain === state.chainPeak));
});

function openReview(index) {
  reviewIndex = index;
  get("result").hidden = true;
  get("game").hidden = false;
  render();
  window.scrollTo(0, 0);
  resize();
  focusPrimary();
}
get("review").addEventListener("click", () => openReview(state.history.length - 1));
get("review-prev").addEventListener("click", () => changeReview(-1));
get("review-next").addEventListener("click", () => changeReview(1));

function changeReview(direction) {
  const next = reviewIndex + direction;
  if (next < 0 || next >= state.history.length) return;
  const focus = document.activeElement;
  openReview(next);
  if (!focus.disabled) focus.focus({ preventScroll: true });
}

showDispatch();
const directPreview = new URLSearchParams(location.search);
if (directPreview.get("board") === "duet" && directPreview.get("playtest") !== "1") {
  openChapter("duet");
}
new ResizeObserver(() => { if (state && !get("game").hidden) resize(); }).observe(get("board"));
