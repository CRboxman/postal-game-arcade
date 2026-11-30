"use strict";

const ParcelChapters = (() => {
  const maps = typeof module === "undefined" ? ParcelMaps : require("./maps.js");
  const physics = typeof module === "undefined" ? ParcelPhysics : require("./physics.js");
  const rounds = 6;
  const capacity = 4;
  const freeRefreshes = 3;
  const pitch = 55;
  const rowGap = 58;
  const pegRadius = 7.5;
  const deviceRadius = 16;
  const ballDiameter = 19;
  const ballCard = "ball";
  const parts = ["points", "spring", "switcher", "coil", "amplify"];
  const chapters = {
    cannon: {
      title: "炮弹派对", icon: "✦", template: "popper", theme: "peach", goal: 350,
      description: "选抛物线，把木箱打碎，给后面的球开路。",
      medal: "两投碎箱，且有一颗球穿过碎箱位置后进金箱",
      starter: "points", startNear: [278, 300], deck: ["spring", "switcher", "points", "coil", "amplify"],
      aims: ["短弧", "中弧", "长弧"]
    },
    obstacles: {
      title: "障碍换位", icon: "↝", template: "duet", theme: "pink", goal: 293,
      description: "木箱每投换一处。先看新缺口，再摆机关。",
      medal: "在三个木箱位置不同的回合中，触发机关并进金箱",
      starter: "spring", startNear: [254, 242], deck: ["switcher", "points", "spring", "amplify", "coil"],
      aims: ["偏左", "均衡", "偏右"]
    },
    ring: {
      title: "环心炮台", icon: "◎", template: "bypass", theme: "mint", goal: 305,
      description: "每投亮起一个方向区，从三条出球线里挑一条。",
      medal: "在两个不同方向区中，触发机关并进金箱",
      starter: "switcher", startNear: [280, 300], deck: ["points", "spring", "switcher", "coil", "amplify"],
      aims: ["左线", "中线", "右线"]
    }
  };
  const ringRails = [[32, 172], [233, 208], [413, 194], [552, 256], [maps.H, 256]];
  const sectors = [{ angle: -39, label: "左侧方向区" }, { angle: 0, label: "中央方向区" }, { angle: 39, label: "右侧方向区" }];

  function railGap({ x, y }, rails) {
    const walls = [-1, 1].map(side => rails.map(([height, half, offset = 0]) => [maps.center + offset + side * half, height]));
    return Math.min(...walls.flatMap(wall => wall.slice(1).map(([bx, by], index) => {
      const [ax, ay] = wall[index];
      const dx = bx - ax, dy = by - ay;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x - ax - t * dx, y - ay - t * dy);
    })));
  }

  function ringLauncher(sector) {
    const centerAngle = sectors[sector].angle;
    return {
      x: maps.center, y: 69, kind: "cannon", ring: true,
      sector: centerAngle,
      directions: [-13, 0, 13].map(offset => {
        const rad = (centerAngle + offset) * Math.PI / 180;
        return { vx: Math.sin(rad) * 330, vy: Math.cos(rad) * 330 };
      })
    };
  }

  function trackNodes(rails, launchers, crates) {
    return Array.from({ length: 8 }, (_, row) => Array.from({ length: 11 }, (_, i) => {
      const column = i - 5;
      return { x: maps.center + (column + (row % 2) / 2) * pitch, y: 126 + row * rowGap, row, column, type: "peg", r: pegRadius };
    })).flat().filter(pin => {
      const left = maps.railAt(pin.y, rails);
      const right = 2 * maps.railCenterAt(pin.y, rails) - left;
      return pin.x > left && pin.x < right && railGap(pin, rails) >= 24 &&
        launchers.every(mouth => Math.hypot(pin.x - mouth.x, pin.y - mouth.y) >= 39) &&
        crates.every(crate => Math.hypot(pin.x - crate.x, pin.y - crate.y) >= crate.r + pegRadius + ballDiameter + 2);
    });
  }

  function board(id, revealed = {}) {
    const chapter = chapters[id];
    const base = maps.resolve(chapter.template);
    const rails = id === "ring" ? ringRails : base.rails;
    const launchers = id === "ring" ? [ringLauncher(revealed.sector ?? 1)] : base.launchers;
    const crates = (id === "cannon" ? [[146, 188], [426, 205]] : []).map(([x, y]) => ({ x, y, r: maps.obstacles.crate.r, type: "crate" }));
    const pins = trackNodes(rails, launchers, crates);
    const palette = id === "ring" ? { body: ["#ebf9f3", "#9bcfcb"], outside: ["#d3eff6", "#96c6d7"], rail: "#68a4b3", tray: "#31677b", launch: "#457996" } : base.palette;
    const slots = [base.slots[0]];
    pins.forEach((pin, node) => {
      if (railGap(pin, rails) < deviceRadius + ballDiameter + 3) return;
      if (crates.some(crate => Math.hypot(pin.x - crate.x, pin.y - crate.y) < crate.r + deviceRadius + ballDiameter + 3)) return;
      slots.push({ ...pin, node });
    });
    const updates = [];
    if (id === "obstacles" && revealed.crate != null) {
      const node = slots[revealed.crate].node;
      Object.assign(pins[node], { type: "crate", r: maps.obstacles.crate.r });
      updates.push(node);
    }
    const left = maps.railAt(maps.trayTop, rails);
    const binWidth = 2 * (maps.railCenterAt(maps.trayTop, rails) - left) / base.bins.length;
    const bins = base.bins.map(({ points }, index) => ({ points, x: left + binWidth * index, width: binWidth }));
    return {
      ...base, title: chapter.title, id, rails, launchers, pins: [...pins, ...crates], slots, bins, updates, palette,
      pitch, nodeRadius: deviceRadius, scorePegOnce: true, trackLaunchApex: id === "cannon", relayBonus: 12,
      key: "chapters:" + id + ":" + (revealed.sector ?? 0), backdropKey: "chapters:" + id
    };
  }

  function playableSlots(map, layout, full = Object.keys(layout).length >= capacity) {
    return map.slots.flatMap((slot, index) => {
      if (!index || (full && !layout[index])) return [];
      const clear = !map.pins.some(pin => pin.type === "crate" &&
        Math.hypot(slot.x - pin.x, slot.y - pin.y) < pin.r + deviceRadius + ballDiameter + 1);
      return clear ? [index] : [];
    });
  }

  function reveal(run, map) {
    const next = maps.random(physics.shotSeed(run.seed ^ 0xb0bb1e, run.round));
    if (run.id === "cannon") return {};
    if (run.id === "ring") {
      const choices = [0, 1, 2].filter(index => index !== run.revealed?.sector);
      return { sector: choices[Math.floor(next() * choices.length)] };
    }
    const previous = run.revealed?.crate ?? null;
    const positions = playableSlots(map, run.layout, false).filter(index => {
      const { x, y, row } = map.slots[index];
      return row >= 1 && row <= 5 && index !== previous && railGap({ x, y }, map.rails) >= 46 &&
        Object.keys(run.layout).every(key => Math.hypot(x - map.slots[key].x, y - map.slots[key].y) >= 55);
    });
    return { crate: positions[Math.floor(next() * positions.length)], previous };
  }

  function legalSlots(map, layout, part) {
    return playableSlots(map, layout).filter(index => layout[index] !== part);
  }

  function draftGroups(run, map) {
    const deck = chapters[run.id].deck.filter(part => legalSlots(map, run.layout, part).length);
    const groups = deck.flatMap((part, index) => deck.slice(index + 1).map(other => [part, other, ballCard]));
    const rand = maps.random(physics.shotSeed(run.seed ^ 0x9d4ac0f, run.round));
    return groups.map(cards => ({ cards, order: rand() })).sort((a, b) => a.order - b.order).map(entry => entry.cards);
  }

  function prepare(run) {
    const plain = board(run.id);
    run.revealed = reveal(run, plain);
    const map = board(run.id, run.revealed);
    run.groups = draftGroups(run, map);
    run.group = 0;
    run.aim = 0;
    run.pick = null;
    run.phase = "draft";
    return run;
  }

  function start(id, seed) {
    if (!Object.hasOwn(chapters, id)) throw new RangeError("Unknown chapter " + id);
    const chapter = chapters[id];
    const map = board(id);
    const [x, y] = chapter.startNear;
    const nearest = playableSlots(map, {}, false).sort((a, b) => {
      const distance = i => Math.hypot(x - map.slots[i].x, y - map.slots[i].y);
      return distance(a) - distance(b);
    })[0];
    return prepare({ id, seed: seed >>> 0, round: 1, refreshes: freeRefreshes, layout: { [nearest]: chapter.starter }, shots: [] });
  }

  function cards(run) { return run.groups[run.group] ?? []; }

  function canRefresh(run) {
    return run.phase === "draft" && run.refreshes > 0 && run.group + 1 < run.groups.length;
  }

  function refresh(run) {
    return canRefresh(run) ? { ...run, group: run.group + 1, refreshes: run.refreshes - 1 } : run;
  }

  function choose(run, type, index) {
    if (run.phase !== "draft" || !cards(run).includes(type)) return run;
    if (type === ballCard) return { ...run, phase: "ready", pick: { type } };
    const current = board(run.id, run.revealed);
    if (!legalSlots(current, run.layout, type).includes(index)) return run;
    return { ...run, phase: "ready", pick: { type, index } };
  }

  function undo(run) {
    return run.phase === "ready" ? { ...run, phase: "draft", pick: null } : run;
  }

  function layoutFor(run) {
    return run.pick?.index ? { ...run.layout, [run.pick.index]: run.pick.type } : run.layout;
  }

  function options(run, map = board(run.id, run.revealed)) {
    return {
      map, layout: layoutFor(run), aim: run.aim, seed: physics.shotSeed(run.seed ^ 0x798cA1, run.round),
      count: 2, extraBall: run.pick?.type === ballCard, gentleRecovery: true, trackCrates: true
    };
  }

  function receipt(run, sim, paths) {
    const drains = sim.events.filter(event => event.kind === "drain");
    const goldPoints = Math.max(...sim.map.bins.map(bin => bin.points));
    const gold = drains.filter(event => event.points === goldPoints);
    const hits = [...new Set(sim.events.filter(event => event.slot != null).map(event => event.slot))];
    const contacts = sim.events.filter(event => event.pin != null || event.slot != null).filter(event => event.kind !== "cratePass");
    return {
      score: sim.score, gold: gold.length, crates: sim.brokenCrates.size, broken: [...sim.brokenCrates], hits,
      relays: sim.events.filter(event => event.kind === "relay").length,
      passedGold: sim.events.some(event => event.kind === "cratePass" && gold.some(ball => ball.ballId === event.ballId)),
      distinct: new Set(contacts.map(event => event.slot == null ? "p" + event.pin : "s" + event.slot)).size,
      rescued: sim.rescued, bins: drains.map(event => event.bin),
      routes: drains.flatMap(event => {
        const points = paths?.get(event.ballId);
        return points ? [{ points: [...points, [event.x, event.y]], end: { x: event.x, y: event.y, gold: event.points === goldPoints } }] : [];
      }),
      aim: run.aim, revealed: run.revealed, extraBall: run.pick?.type === ballCard, round: run.round
    };
  }

  function settle(run, sim, paths) {
    if (run.phase !== "ready" || !sim.done) return run;
    const layout = layoutFor(run);
    const shot = { ...receipt(run, sim, paths), layout: { ...layout } };
    return { ...run, layout, shots: [...run.shots, shot], phase: run.round < rounds ? "review" : "result" };
  }

  function advance(run) {
    return run.phase === "review" ? prepare({ ...run, round: run.round + 1 }) : run;
  }

  function score(run) { return run.shots.reduce((total, shot) => total + shot.score, 0); }

  function award(run) {
    const routed = run.shots.filter(shot => shot.gold && shot.hits.length);
    if (run.id === "cannon") return run.shots.filter(shot => shot.crates).length >= 2 && run.shots.some(shot => shot.passedGold);
    if (run.id === "obstacles") return new Set(routed.map(shot => shot.revealed.crate)).size >= 3;
    return new Set(routed.map(shot => shot.revealed.sector)).size >= 2;
  }

  function replayOptions(run, shot) {
    return options({ ...run, round: shot.round, revealed: shot.revealed, layout: shot.layout, aim: shot.aim,
      pick: shot.extraBall ? { type: ballCard } : null });
  }

  function recommendations(run, map, type) {
    const allowed = legalSlots(map, run.layout, type);
    if (!allowed.length) return [];
    const baseline = physics.simulate(options(run, map));
    const entry = physics.launchVelocity(map.launchers[0], run.aim).vx;
    const reference = maps.center + Math.sign(entry) * 58;
    const observed = baseline.events.filter(event => event.pin != null || event.slot != null);
    const candidates = allowed.map(index => {
      const { x, y } = map.slots[index];
      const distance = Math.min(...observed.map(event => Math.hypot(event.x - x, event.y - y)));
      return { index, rank: distance + Math.abs(x - reference) * .14 + y * .045 };
    }).sort((a, b) => a.rank - b.rank).slice(0, 9);
    return candidates.map(({ index, rank }) => {
      const trial = physics.simulate(options(choose(run, type, index), map));
      const hits = trial.events.filter(event => event.slot === index).length;
      return { index, expected: hits > 0, rank: Number(hits > 0) * 100 + Math.min(hits, 3) * 7 - rank * .1 };
    }).sort((a, b) => b.rank - a.rank).slice(0, 2);
  }

  return { chapters, parts, rounds, capacity, freeRefreshes, ballCard, sectors, board, start, cards, canRefresh, refresh,
    legalSlots, choose, undo, layoutFor, options, replayOptions, settle, advance, score, award, recommendations, railGap };
})();

if (typeof module !== "undefined") module.exports = ParcelChapters;
