"use strict";

const get = id => document.getElementById(id);
const canvas = get("factory");
const board = makeFactoryBoard(canvas, () => { if (state && !get("game").hidden && !flight) draw(); });
const boardView = get("board-view");
const sound = makeFactorySound();
const tutorialSlots = { points: 7, spring: 8, destination: 4 };
const { W, H, step, starter, parts, shotSeed, create, update, scoreBreakdown, placementOutcome, samplePlacement } = ParcelPhysics;
const { throwsPerOrder, upgrades, kits, specialties, rankOpeningPairs, openingSlots, market, badgeProgress, afterThrow } = ParcelOrders;
const { templates, obstacles, resolve, trayTop } = ParcelMaps;
const totalThrows = 3 * throwsPerOrder;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const saveKey = "campaign:parcel-works-arcade-v1";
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
let resultFrame = 0;
let zoomed = true;
let reviewIndex = -1;
let openingPairs = [];
const cachedRuns = new Map();
const aimButtons = [...document.querySelectorAll("#launch-aim [data-aim]")];
const aimLabels = { "-1": "偏左", "0": "均衡", "1": "偏右" };

function newState(seed, mapId, { tutorial = false, challenge = false } = {}) {
  return {
    seed, mapId, tutorial, challenge, stage: 0, score: 0, totalShots: 0,
    layout: tutorial ? { [tutorialSlots.points]: "points", [tutorialSlots.spring]: "spring" } : {},
    held: {}, reserve: {}, active: [], phase: tutorial ? "ready" : "kit", kit: tutorial ? "rebound" : null,
    build: null, specialty: null, routeUnits: 0, routeBonus: false, aim: 0,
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

function showDispatch(focus = false) {
  if (flight) return;
  if (state) save();
  cancelAnimationFrame(resultFrame);
  placementVersion++;
  placementWorker?.terminate();
  placementWorker = null;
  get("game").hidden = true;
  get("result").hidden = true;
  get("dispatch").hidden = false;
  const priority = id => id === "sorting" ? 0 : templates[id].launchers ? 1 : 2;
  const boards = Object.keys(templates).map((id, index) => ({ id, index }));
  boards.sort((a, b) => priority(a.id) - priority(b.id));
  const cards = boards.map(({ id, index }) => {
    const item = templates[id];
    const stored = restore(id);
    const resume = stored && stored.phase !== "result";
    const best = records[id];
    const tutorial = !stored && id === "sorting";

    const card = document.createElement("article");
    card.className = "route-card";
    card.dataset.map = id;
    const top = document.createElement("div");
    top.className = "route-top";
    const icon = document.createElement("span");
    icon.className = "route-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = item.icon;
    const name = document.createElement("h3");
    name.textContent = item.title;
    top.append(icon, name);
    const detail = document.createElement("p");
    detail.textContent = item.detail + " · " + (item.launches[0] === item.launches.at(-1) ? "每投 " + item.launches[0] + " 球" : "每投 2–3 球");
    const status = document.createElement("strong");
    status.textContent = resume ? "已放球 " + stored.totalShots + " / " + totalThrows
      : best ? (best.cleared ? "已通关　" : "") + "最高 " + best.best + " · 接力 " + best.chain : "";
    status.hidden = !status.textContent;
    const earned = document.createElement("span");
    earned.className = "route-earned";
    earned.textContent = item.badge.name;
    earned.hidden = !best?.badge;
    const action = document.createElement("button");
    action.type = "button";
    action.className = "primary";
    action.textContent = resume ? (stored.challenge ? "继续挑战" : "继续") : best ? "再玩一次" : tutorial ? "学着玩" : "开玩";
    action.setAttribute("aria-label", action.textContent + " " + item.title);
    action.addEventListener("click", () => {
      const next = resume ? stored : newState(stored ? shotSeed(stored.seed, 19) : 17 + index * 47, id, { tutorial });
      activate(next, true);
    });
    if (best?.routes?.length) {
      const mastery = document.createElement("span");
      mastery.className = "route-mastery";
      mastery.textContent = "精通 " + best.routes.length + " / 3";
      mastery.title = best.routes.map(id => specialties[id].name).join("、");
      top.append(mastery);
    }
    card.append(top, detail, status, earned, action);
    if (canRetry(stored)) {
      const lastResult = document.createElement("button");
      lastResult.type = "button";
      lastResult.className = "secondary route-last-result";
      lastResult.textContent = "查看上局";
      lastResult.setAttribute("aria-label", "查看上局 " + item.title);
      lastResult.addEventListener("click", () => activate(stored, true));
      card.append(lastResult);
    }
    if (best?.cleared && !resume) {
      const challenge = document.createElement("button");
      challenge.type = "button";
      challenge.className = "secondary route-challenge";
      challenge.textContent = best.challengeCleared ? "再挑战 · " + item.badge.name : "进阶 · " + item.badge.name;
      challenge.addEventListener("click", () => activate(newState(stored ? shotSeed(stored.seed, 19) : 17 + index * 47, id, { challenge: true }), true));
      card.append(challenge);
    }
    return card;
  });
  get("route-cards").replaceChildren(...cards);
  window.scrollTo(0, 0);
  if (focus) get("dispatch-title").focus({ preventScroll: true });
}

function refreshMap() {
  map = resolve(state.mapId, state.seed);
  slots = map.slots;
  targets = map.targets;
  get("map-title").textContent = map.title;
  get("game").dataset.map = map.id;
  get("launch-help").hidden = !map.launchHint;
  get("launch-help").textContent = map.launchHint ?? "调整多数球的出球方向。";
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
  cancelAnimationFrame(resultFrame);
  get("dispatch").hidden = true;
  get("game").hidden = false;
  get("result").hidden = true;
  state = next;
  refreshMap();
  boardView.scrollTop = 0;
  window.scrollTo(0, 0);
  openingPairs = state.build?.kind === "kit" ? rankOpeningPairs(kits[state.kit], state.seed, map) : [];
  zoomed = true;
  selected = autoSelect();
  if (teachingMove()) moving = tutorialSlots.points;
  refreshPlacement();
  get("instructions").close();
  save();
  render();
  draw();
  if (state.phase === "result") showResult();
  else if (focus) (state.phase === "kit" ? get("cards").firstElementChild : get("primary")).focus({ preventScroll: true });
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
    aim: state.aim ?? 0, seed: trial?.shot.before.seed ?? shotSeed(state.seed, guiding() ? 0 : state.totalShots)
  };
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
    revealSuggestion();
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

function revealSuggestion() {
  const index = suggestedSocket();
  if (!zoomed || index < 0) return;
  const y = slots[index].y * get("board").offsetHeight / H;
  const margin = 32;
  if (y < boardView.scrollTop + margin || y > boardView.scrollTop + boardView.clientHeight - margin) {
    boardView.scrollTop = y - boardView.clientHeight * .5;
  }
}

function renderPlacementOptions(show) {
  const section = get("placement-options");
  section.hidden = !show || !placementReady;
  if (section.hidden) return;
  const caption = get("placement-caption");
  caption.textContent = placementCandidates.length
    ? "按当前发球偏向试算 " + placementSamples + " 次。同球接力指同一颗球连续触发两件机关。"
    : "这件机关在当前布局的试算中没有触发。可换一件或调整发球偏向。";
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
      revealSuggestion();
      boardView.scrollIntoView({ block: "nearest" });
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
  return forecast?.aim === (state.aim ?? 0) ? forecast : null;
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
    return state.build?.moved ? "保持原投的发球方向和布障。" : "挪一件机关，按原条件重投。";
  }
  if (state.phase === "delivery") return extraAvailable() ? "已经达标，可以结算，也可以加投冲纪录。" : "加投结束，可以结算。";
  if (guiding() && state.phase !== "result") {
    if (!state.totalShots) return "看计分块和弹力垫怎样接力。";
    return teachingMove() ? "把计分块往上挪到亮格，接住弹回来的球。" : "发球条件一样，看看移位后能接几次。";
  }
  if (state.phase === "kit") return "选一组，把两件机关摆上去。";
  if (state.phase === "specialty") return "选个玩法，接下来会出现搭配它的机关。";
  if (state.phase === "result") {
    const shot = selectedShot();
    const devices = shot.chainRoute.map(({ slot }) => parts[shot.layout[slot]].name);
    return devices.length > 1 ? describeChain(shot)
      : "入箱 " + shot.drains.length + " 颗 · 接力 " + shot.chain + " 步";
  }
  if (moving === -1) return "点要挪动的机关。";
  if (moving !== null) return "点空位放下机关，储球会一起移动。";
  if (state.phase === "build") {
    if (state.build.kind === "kit") return "点亮格放下" + parts[selected].name + "。";
    if (selected) return "给" + parts[selected].name + "选一个空位。";
    if (state.build.kind === "award") return "玩法达标，本轮多一次摆放。";
    const near = state.last?.near;
    if (state.last?.stage <= state.stage) return "上一轮过关了，带着机关和分数继续。";
    if (near != null && state.last.layout[near] === state.layout[near]) return "上投擦过" + parts[state.layout[near]].name + "。";
    return "可以摆件机关，也可以直接放球。";
  }
  return "摆好了就放球。";
}

function canMove() {
  return state.phase === "build" && ["early", "award", "trial"].includes(state.build.kind) && !state.build.moved;
}

function render() {
  const choosingKit = state.phase === "kit";
  const choosingRoute = state.phase === "specialty";
  const building = state.phase === "build";
  const opening = building && state.build.kind === "kit";
  const end = state.phase === "result";
  const trialDone = state.phase === "trial-result";
  const trialNeedsMove = Boolean(trial && building);
  const delivery = state.phase === "delivery";
  const adjustableView = building || end || trialDone;
  const tutorialMove = teachingMove();
  get("game").classList.toggle("full-board", !adjustableView || !zoomed || Boolean(flight));
  get("game").classList.toggle("in-flight", Boolean(flight));
  get("game").classList.toggle("in-trial", Boolean(trial));
  get("game").classList.toggle("choosing-kit", choosingKit);
  get("game").classList.toggle("choosing-route", choosingRoute);
  boardView.setAttribute("aria-label", map.title + (adjustableView && zoomed ? "棋盘，可上下滚动" : "全盘"));
  get("machine-tools").hidden = !adjustableView || Boolean(flight);
  get("board-zoom").textContent = zoomed ? "全盘" : "放大";
  get("board-zoom").setAttribute("aria-pressed", String(!zoomed));
  get("jump-top").hidden = !zoomed;
  get("jump-bottom").hidden = !zoomed;
  get("sound").setAttribute("aria-pressed", String(sound.enabled));
  const shot = end ? selectedShot() : state.last;
  const showChances = building && !opening && moving === null && !!selected;
  const openingPositions = opening && selected ? openingSlots(kits[state.kit], selected, state.layout, openingPairs) : [];
  const shownStage = (end && shot?.stage) || state.stage + 1;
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
  if (!flight || flight.sim.tick === 0) get("assist-pill").hidden = true;
  get("undo").hidden = !!flight || !state.build?.undo.length;
  get("undo").textContent = "撤回";
  get("stage-label").textContent = "目标 " + shownStage + " / " + targets.length;
  const spent = stageThrows() + Number(Boolean(flight));
  get("shots-count").textContent = "本轮 " + Math.min(throwsPerOrder, spent + Number(!delivery && !flight)) + " / " + throwsPerOrder + " 投";
  get("pips").replaceChildren(...Array.from({ length: throwsPerOrder }, (_, i) => {
    const pip = document.createElement("span");
    pip.className = i < spent ? "pip done" : "pip";
    return pip;
  }));
  const title = building ? (opening ? "安装起手机关" : "还能摆放 " + state.build.remaining + " 次") : "准备放球";
  get("phase").textContent = flight ? (flight.paused ? "已暂停" : "弹珠运行中")
    : trial ? (trialDone ? "试投对比" : "末投练习") : end ? "投放复盘" : delivery ? "终档已达标" : guiding() ? (state.totalShots ? "试投 2 / 2" : "试投 1 / 2")
    : choosingKit ? "布置起手" : choosingRoute ? "选择玩法" : title;
  get("hint-message").textContent = note();
  get("last-score").hidden = !shot || !!flight;
  const lineBonus = end && shot?.routeScore ? " · 玩法 +" + shot.routeScore : "";
  get("last-score").textContent = shot ? (end ? "本投 +" : "上投 +") + shot.score + lineBonus : "";
  get("chain").hidden = true;
  get("primary").hidden = choosingKit || choosingRoute || opening || tutorialMove || trialNeedsMove;
  get("skip-guide").hidden = Boolean(flight) || !guiding() || state.totalShots > 0;
  get("extra-throw").hidden = Boolean(flight) || !extraAvailable();
  get("launch-aim").hidden = !!flight || end || !!trial || guiding() || (delivery && !extraAvailable()) || get("primary").hidden;
  for (const button of aimButtons) {
    button.setAttribute("aria-pressed", String(Number(button.dataset.aim) === (state.aim ?? 0)));
  }
  renderReceipt(flight ? null : shot, end);
  renderPlacementResult(flight ? null : shot);
  get("primary").textContent = flight ? (flight.fast ? "加速中" : "加速")
    : trial ? (trialDone ? "换个位置再试" : "按原条件试投")
    : end ? "返回结算" : delivery ? "结算结算" : (map.id === "popper" ? "发射 " : "放 ") + map.launches[state.stage] + " 颗";
  get("primary").disabled = !!flight && (flight.fast || flight.paused);
  get("pause").hidden = !flight;
  get("pause").textContent = flight?.paused ? "继续" : "暂停";
  get("maps").textContent = trial ? "结算" : "棋盘";
  get("maps").setAttribute("aria-label", trial ? "返回原结算" : "存档并返回棋盘列表");
  get("maps").disabled = !!flight;
  get("reroll").hidden = !!trial || !building || opening || moving !== null || !state.rerolls || state.build.undo.length > 0 || state.stage === 0;
  get("reroll").textContent = "换牌";
  get("move").hidden = !canMove();
  get("move").textContent = moving !== null ? "取消挪动" : "挪一件";
  get("help").disabled = !!flight;
  renderCards(choosingKit, choosingRoute, building);
  const suggested = suggestedSocket();
  socketButtons.forEach((button, i) => {
    const piece = state.layout[i];
    const availability = tutorialMove ? i === tutorialSlots.destination
      : building && i !== starter && (moving === -1 ? Boolean(piece)
        : !piece && (moving !== null || (selected && (!opening || openingPositions.includes(i)))));
    button.disabled = !availability;
    button.classList.toggle("available", !!availability && moving !== -1);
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
    + " · " + (aimLabels[shot.aim] ?? aimLabels[0]);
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

function renderCards(choosingKit, choosingRoute, building) {
  const container = get("cards");
  const options = choosingKit ? Object.keys(kits) : choosingRoute ? Object.keys(specialties) : building ? availableCards() : [];
  const signature = (choosingKit ? "k" : choosingRoute ? "r" : "p") + options.join(",");
  container.hidden = !options.length;
  container.classList.toggle("one", options.length === 1);
  container.classList.toggle("two", options.length === 2);
  container.classList.toggle("kits", choosingKit);
  container.classList.toggle("specialties", choosingRoute);
  container.setAttribute("aria-label", choosingKit ? "起手组合" : choosingRoute ? "选择玩法" : "可选机关与增益");
  if (signature !== cardSignature) {
    cardSignature = signature;
    container.replaceChildren(...options.map(id => {
      const item = choosingKit ? kits[id] : choosingRoute ? specialties[id] : upgrades[id] ?? parts[id];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card";
      button.dataset.card = id;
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
      const description = document.createElement("small");
      description.textContent = item.detail;
      button.append(chips, name, description);
      button.addEventListener("click", () => choosingKit ? selectKit(id) : choosingRoute ? selectSpecialty(id) : selectPart(id));
      return button;
    }));
  }
  for (const card of container.children) {
    if (parts[card.dataset.card]) card.setAttribute("aria-pressed", String(card.dataset.card === selected && moving === null));
  }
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
  zoomed = phase === "build";
  refreshPlacement();
  render();
  draw();
  if (teachingMove() || (selected && state.build.kind === "kit")) revealSuggestion();
}

function startBuild(kind, offers, remaining) {
  state.build = { kind, offers, remaining, moved: false, picked: [], undo: [] };
  changePhase("build");
}

function selectKit(id) {
  if (state.phase !== "kit" || !Object.hasOwn(kits, id)) return;
  state.kit = id;
  openingPairs = rankOpeningPairs(kits[id], state.seed, map);
  startBuild("kit", kits[id].parts, 2);
}

function selectSpecialty(id) {
  if (state.phase !== "specialty" || !Object.hasOwn(specialties, id)) return;
  state.specialty = id;
  state.routeUnits = 0;
  startBuild("early", market({ ...state, openingShop: true }), 2);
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
  if (state.build.kind === "kit") revealSuggestion();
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
  if (state.phase === "ready") {
    save();
    focusPrimary();
  }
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
    index, type: selected, aim: state.aim ?? 0, hits: Math.round(estimate.hits * placementSamples),
    relays: estimate.relays, partner: estimate.partner
  } : null;
  spendBuild({ part: selected, forecast }, () => { state.layout[index] = selected; });
}

function dropBall() {
  if (flight || !["ready", "build", "delivery"].includes(state.phase)
      || (state.phase === "build" && (state.build.kind === "kit" || trial)) || teachingMove()
      || (state.phase === "delivery" && !extraAvailable())) return;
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
  boardView.scrollTop = 0;
  flight = {
    sim, forecast, before: { seed: options.seed, held: { ...state.held }, reserve: { ...state.reserve } }, lastFrame: null, remaining: 0, seen: 0, endedAt: null, fast: false,
    paths: new Map(), chain: 0, chainAt: -Infinity, lastPeg: -Infinity,
    lastHighlight: -Infinity, paused: false, bottom: 0, deliveries: [],
    links: new Map(), pinKicks: new Map(), launcherKicks: new Map()
  };
  effects = [];
  render();
  resize();
  const bounds = boardView.getBoundingClientRect();
  if (innerWidth < 760 && (bounds.top < 8 || bounds.bottom > innerHeight)) {
    window.scrollBy(0, bounds.top - 8);
  }
  frame = requestAnimationFrame(animate);
}

function addFeedback(events, now) {
  let landed = false;
  const gold = Math.max(...map.bins.map(bin => bin.points));
  for (const item of events) {
    const peg = item.kind === "peg";
    if (item.kind === "drain") {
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
  const { sim, paths, forecast, before } = flight;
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
    drains, aim: state.aim ?? 0, breakdown: scoreBreakdown(sim),
    launches: map.launches[state.stage], rescues: sim.rescued, routeUnits: sim.routeUnits, routeScore: sim.routeScore,
    bottom: drains.reduce((sum, drain) => sum + drain.points, 0),
    number: state.totalShots, stage: state.stage + 1, total: state.score, score: sim.score, pegScore, chain: chain.length,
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
  if (outcome === "next") state.stage++;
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
    ...run, tutorial: false, phase: "build", totalShots: shot.number - 1, score: shot.total - shot.score,
    history, last: shot, layout: { ...shot.layout }, held: { ...shot.before.held }, reserve: { ...shot.before.reserve },
    active: [...shot.active], aim: shot.aim ?? 0,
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

function endRun(success) {
  state.success = success;
  state.build = null;
  changePhase("result");
  save();
  recordRun();
  showResult();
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
  get("retry-shot").hidden = !canRetry(state);
  const chain = state.chainPeak;
  get("result-title").textContent = state.success ? (state.challenge ? "进阶挑战完成！" : "三个目标全过！")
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
  get("result-detail").textContent = map.title + " · 最高单投 +" + state.highest + (takeaway ? "。 " + takeaway : "");
  get("result-icon").textContent = state.success ? "✓" : "!";
  get("result-icon").classList.toggle("fail", !state.success);
  get("result").classList.toggle("success", state.success);
  const bestShot = state.history.find(shot => shot.chain === chain);
  get("best-chain-review").hidden = chain < 2 || !bestShot;
  get("best-chain-review").textContent = bestShot ? "查看第 " + bestShot.number + " 投的最佳接力" : "";
  cancelAnimationFrame(resultFrame);
  get("game").hidden = true;
  const screen = get("result");
  screen.classList.remove("counting");
  screen.hidden = false;
  get("result-title").focus({ preventScroll: true });
  window.scrollTo(0, 0);

  const gauges = [
    { value: output, max: Math.ceil(goal * 1.25), count: "result-count", meter: "output-meter", badge: "output-badge",
      levels: [[goal, "目标达标"], [Math.ceil(goal * 1.25), "超额交付"]], empty: "累计产出" },
    { value: chain, max: 7, count: "result-chain", meter: "combo-meter", badge: "combo-badge",
      levels: [[3, "连锁成形"], [5, "强力连锁"], [7, "连锁满杆"]], empty: "继续搭建" }
  ];
  for (const gauge of gauges) {
    const meter = get(gauge.meter);
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", gauge.max);
    meter.setAttribute("aria-valuenow", Math.min(gauge.value, gauge.max));
    meter.setAttribute("aria-valuetext", String(gauge.value));
    meter.querySelectorAll(".gauge-mark").forEach(mark => mark.remove());
    for (const [threshold] of gauge.levels) {
      if (threshold === gauge.max) continue;
      const mark = document.createElement("i");
      mark.className = "gauge-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.style.bottom = (threshold / gauge.max * 100) + "%";
      meter.append(mark);
    }
    get(gauge.badge).replaceChildren();
    get(gauge.badge).classList.remove("earned");
  }
  function updateMeter(gauge, shown) {
    get(gauge.count).textContent = shown;
    get(gauge.meter).style.setProperty("--fill", Math.min(shown / gauge.max * 100, 100) + "%");
    const name = gauge.levels.findLast(([threshold]) => shown >= threshold)?.[1];
    const badge = get(gauge.badge);
    const text = name || gauge.empty;
    if (badge.textContent !== text) {
      badge.textContent = text;
      badge.classList.toggle("earned", Boolean(name));
      if (name && !motion.matches) {
        badge.animate([{ transform: "scale(.92)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], 280);
        get(gauge.meter).animate([{ filter: "brightness(1)" }, { filter: "brightness(1.36)" },
          { filter: "brightness(1)" }], 380);
      }
    }
  }

  if (motion.matches) {
    gauges.forEach(gauge => updateMeter(gauge, gauge.value));
    return;
  }
  void screen.offsetWidth;
  screen.classList.add("counting");
  gauges.forEach(gauge => updateMeter(gauge, 0));
  const start = performance.now();
  function tally(now) {
    const elapsed = now - start;
    gauges.forEach((gauge, index) => {
      const t = Math.max(0, Math.min(1, (elapsed - index * 230) / 750));
      updateMeter(gauge, Math.round(gauge.value * (1 - (1 - t) ** 3)));
    });
    if (elapsed < 980) resultFrame = requestAnimationFrame(tally);
  }
  resultFrame = requestAnimationFrame(tally);
}

function draw(now = performance.now()) {
  const review = state.phase === "trial-result" ? state.last : state.phase === "result" ? selectedShot() : null;
  const preview = placement.get(previewSlot);
  const partner = preview?.partner;
  board({
    placementLink: partner ? (partner.before ? [partner.slot, previewSlot] : [previewSlot, partner.slot]) : null,
    map, simTick: flight?.sim.tick ?? 0, launchAim: (review?.aim ?? state.aim) ?? 0,
    showAim: !get("launch-aim").hidden,
    pinKicks: flight?.pinKicks, launcherKicks: flight?.launcherKicks,
    brokenCrates: flight?.sim.brokenCrates ?? (review?.brokenCrates ? new Set(review.brokenCrates) : null),
    layout: review?.layout ?? state.layout, suggested: suggestedSocket(), selected,
    moving: moving !== null && moving >= 0 ? moving : null,
    balls: flight?.sim.balls || [], held: flight?.sim.held ?? review?.held ?? state.held,
    reserve: flight?.sim.reserve ?? review?.reserve ?? state.reserve,
    effects, active: review?.active ?? state.active, idle: !flight && state.phase !== "result",
    paths: review?.paths ?? (!flight && ["build", "ready"].includes(state.phase) ? state.last?.paths || [] : []),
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

for (const button of aimButtons) {
  button.addEventListener("click", () => {
    if (flight || get("launch-aim").hidden) return;
    const aim = Number(button.dataset.aim);
    if (aim === (state.aim ?? 0)) return;
    state.aim = aim;
    refreshPlacement();
    render();
    draw();
  });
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
get("sound").addEventListener("click", () => {
  sound.toggle();
  get("sound").setAttribute("aria-pressed", String(sound.enabled));
});
get("undo").addEventListener("click", () => {
  const build = state.build;
  if (flight || !build?.undo.length) return;
  const { layout, held, reserve, active, remaining, picked, moved, forecast } = build.undo.pop();
  Object.assign(state, { layout, held, reserve, active });
  Object.assign(build, { remaining, picked, moved, forecast });
  changePhase("build");
});
get("reroll").addEventListener("click", () => {
  if (state.phase !== "build" || state.build.kind === "kit" || !state.rerolls ||
      moving !== null || state.build.undo.length || state.stage === 0) return;
  const offers = Array.from({ length: 12 }, (_, i) => market(state, i + 1))
    .find(offer => offer.some(id => !state.build.offers.includes(id)));
  if (!offers) return;
  state.rerolls--;
  state.build.offers = offers;
  changePhase("build");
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
get("maps").addEventListener("click", () => trial ? closeTrial() : showDispatch(true));
get("retry-shot").addEventListener("click", openTrial);
get("result-maps").addEventListener("click", () => showDispatch(true));
get("pause").addEventListener("click", () => {
  if (!flight) return;
  flight.paused = !flight.paused;
  cancelAnimationFrame(frame);
  if (!flight.paused) {
    flight.lastFrame = null;
    frame = requestAnimationFrame(animate);
  }
  render();
});
get("replay").addEventListener("click", () => activate(newState(shotSeed(state.seed, 19), state.mapId, { challenge: state.challenge }), true));
get("replay-same").addEventListener("click", () => activate(newState(state.seed, state.mapId, { challenge: state.challenge }), true));
get("best-chain-review").addEventListener("click", () => {
  openReview(state.history.findIndex(shot => shot.chain === state.chainPeak));
});

function openReview(index) {
  reviewIndex = index;
  const shot = selectedShot();
  const focusSlot = shot.chainRoute[0]?.slot ?? Object.keys(shot.hits)[0];
  cancelAnimationFrame(resultFrame);
  get("result").hidden = true;
  get("game").hidden = false;
  zoomed = false;
  render();
  window.scrollTo(0, 0);
  resize();
  const targetY = focusSlot != null ? slots[focusSlot].y : shot.drains[0]?.y ?? 0;
  boardView.scrollTop = targetY * get("board").offsetHeight / H - boardView.clientHeight * .5;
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

get("board-zoom").addEventListener("click", () => {
  zoomed = !zoomed;
  render();
  resize();
  revealSuggestion();
});
get("jump-top").addEventListener("click", () => { boardView.scrollTop = 0; });
get("jump-bottom").addEventListener("click", () => { boardView.scrollTop = boardView.scrollHeight; });

showDispatch();
new ResizeObserver(() => { if (state && !get("game").hidden) resize(); }).observe(get("board"));
