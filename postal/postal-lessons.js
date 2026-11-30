"use strict";

const PostalLessons = (() => {
  const maps = typeof module === "undefined" ? ParcelMaps : require("./maps.js");
  const physics = typeof module === "undefined" ? ParcelPhysics : require("./physics.js");

  const levels = {
    first: {
      title: "初次投递", caption: "弹珠进箱就得分，金箱分最高。", seed: 19, goal: 12, balls: [2],
      tip: "点投放，看两颗弹珠分别落进哪个箱。",
      pocket: { height: 317, width: 187, bins: [5, 9, 5], pins: [[110, 223, 333], [164, 169, 280, 391], [216, 226, 335]], mounts: [], launch: [[166, 110], [370, -110]] },
      cards: []
    },
    aim: {
      title: "找准摆位", caption: "球碰计分块加分，落箱还能再得分。", seed: 45, goal: 28, balls: [2],
      tip: "点计分块，再选一个位置。放在来球路上才会得分。",
      pocket: { height: 352, width: 199, bins: [6, 11, 6], pins: [[112, 214, 320, 386], [176, 158, 266, 366], [236, 221, 324, 404]],
        mounts: [[112, 214], [176, 366], [236, 324]], launch: [[177, 129]] },
      cards: [{ type: "points", hint: 1, wave: 0 }]
    },
    split: {
      title: "一球两路", caption: "大球撞上分裂匣，两颗小球分别入箱", seed: 71, goal: 29, balls: [2],
      tip: "把分裂匣放到来球路上，看两颗小球分开落下。",
      pocket: { height: 403, width: 211, bins: [6, 9, 9], pins: [[114, 205, 276, 355], [170, 158, 236, 304, 399], [237, 193, 272, 346, 416], [289, 154, 243, 319, 389]],
        mounts: [[114, 205], [170, 304], [237, 416]], launch: [[148, 133]] },
      cards: [{ type: "relaySplit", hint: 1, wave: 0 }]
    },
    spawn: {
      title: "造球接力", caption: "收满两球再放，第二波加计分块。", seed: 158, goal: 218, balls: [3, 3],
      mounts: [8, 13, 14, 17, 18, 24, 29],
      cards: [
        { type: "relaySpawn", hint: 8, wave: 0 },
        { type: "relayHopper", hint: 13, wave: 0 },
        { type: "points", hint: 17, wave: 1 }
      ]
    },
    cross: {
      title: "横跨邮路", caption: "炮送到对侧，分成两路", seed: 205, goal: 230, balls: [3, 3],
      cards: [
        { type: "relayCannon", hint: 8, wave: 0 },
        { type: "relaySplit", hint: 11, wave: 0 },
        { type: "points", hint: 15, wave: 1 },
        { type: "points", hint: 28, wave: 1 }
      ]
    },
    sort: {
      title: "双路盖章", caption: "分裂后接上计分块，两路都能赚分。", seed: 312, goal: 190,
      shape: "bypass", balls: [3, 3],
      tip: "小球从分裂匣两侧弹出，计分块可以沿着其中一路摆放。",
      cards: [
        { type: "relaySplit", hint: 3, wave: 0 },
        { type: "points", hint: 29, wave: 0 },
        { type: "points", hint: 6, wave: 1 }
      ]
    },
    transfer: {
      title: "空中转运", caption: "炮球入仓，成对出仓再接力。", seed: 428, goal: 245,
      shape: "popper", balls: [4, 4],
      tip: "让蓄球炮把球送进储球仓。第二波可以在出仓路上加分裂匣。",
      cards: [
        { type: "relayCannon", hint: 16, wave: 0 },
        { type: "relayHopper", hint: 10, wave: 0 },
        { type: "relaySplit", hint: 23, wave: 1 }
      ]
    }
  };

  const order = Object.keys(levels);

  function pocketBoard(id, shape) {
    const { height, width, pins: rows, mounts, launch } = shape;
    const trayTop = height - 57;
    const rails = [[30, width - 22], [83, width], [trayTop * .49, width - 14], [trayTop * .63, width - 23], [trayTop, width], [height, width]];
    const pins = rows.flatMap(([y, ...xs], row) => xs.map(x => ({ x, y, row, r: 7.5, type: "peg" })));
    const slots = [{ x: maps.center, y: 35 }, ...mounts.map(([y, x]) => {
      const node = pins.findIndex(pin => pin.x === x && pin.y === y);
      return { x, y, row: pins[node].row, node };
    })];
    const span = width * 2 / shape.bins.length;
    return {
      id: "duet", key: "postcard:" + id, height, trayTop, drainY: height - 16,
      rails, pins, slots, nodeRadius: 17, palette: maps.templates.duet.palette,
      launchers: launch.map(([x, vx]) => ({ x, y: 49, vx, vy: 85, kind: "chute" })),
      bins: shape.bins.map((points, index) => ({ x: maps.center - width + span * index, width: span, points }))
    };
  }

  function board(id) {
    const { seed, pocket, shape = "duet" } = levels[id];
    const map = pocket ? pocketBoard(id, pocket) : maps.nodeBoard(shape, seed);
    if (id === "spawn") {
      const scale = .84;
      const move = item => ({ ...item, y: Math.round(item.y * scale) });
      const trayTop = Math.round(maps.trayTop * scale);
      const height = trayTop + 57;
      const width = map.rails.at(-1)[1];
      const span = 2 * width / 3;
      Object.assign(map, {
        height, trayTop, drainY: height - 16,
        rails: map.rails.slice(0, -1).map(([y, w, x]) => [Math.round(y * scale), w, x]).concat([[height, width, 0]]),
        pins: map.pins.map(move), slots: map.slots.map(move), launchers: map.launchers.map(move),
        bins: [12, 7, 12].map((points, index) => ({ x: maps.center - width + index * span, width: span, points }))
      });
    }
    return { ...map, postalWorkshop: true, scorePegOnce: true, relayBonus: 8 };
  }

  function start(id, mode = "waves") {
    return { id, mode: id === "cross" && mode === "all" ? "all" : "waves", wave: 0, placements: {}, shots: [], bonusScore: 0, rescued: false };
  }

  function available(run) {
    return levels[run.id].cards.map((card, index) => ({ ...card, index }))
      .filter(card => run.mode === "all" || card.wave <= run.wave);
  }

  function layout(run) {
    const { cards } = levels[run.id];
    return Object.fromEntries(Object.entries(run.placements).map(([card, slot]) => [slot, cards[card].type]));
  }

  function place(run, map, index, slot) {
    if (!available(run).some(card => card.index === index) || !map.slots[slot] || slot === maps.starter
      || levels[run.id].mounts && !levels[run.id].mounts.includes(slot)) return false;
    if (Object.entries(run.placements).some(([card, position]) => Number(card) !== index && position === slot)) return false;
    run.placements[index] = slot;
    return true;
  }

  function canLaunch(run) {
    return run.shots.length === run.wave && available(run).every(card => Object.hasOwn(run.placements, card.index));
  }

  function ballCount(run) { return run.mode === "all" ? 6 : levels[run.id].balls[run.wave]; }
  function shotOptions(run, map, rescue = false) {
    return { map, layout: layout(run), count: rescue ? 2 : ballCount(run),
      seed: physics.shotSeed(levels[run.id].seed, rescue ? 17 : run.wave), gentleRecovery: true };
  }

  function total(run) { return run.shots.reduce((score, shot) => score + shot.score, run.bonusScore); }
  function finalWave(run) { return run.mode === "all" || run.wave === levels[run.id].balls.length - 1; }
  function passed(run) { return total(run) >= levels[run.id].goal; }
  function progress(clears, savedLevel) {
    let opened = Math.max(0, order.indexOf(savedLevel));
    let complete = 0;
    for (const [index, id] of order.entries()) {
      if (clears?.[id] !== true) continue;
      opened = Math.max(opened, index + 1);
      complete++;
    }
    const last = Math.min(opened, order.length - 1);
    return { next: order[last], last, complete };
  }

  function canRescue(run, map) {
    if (run.rescued || !finalWave(run) || run.shots.length !== run.wave + 1 || passed(run)) return false;
    return levels[run.id].goal - total(run) <= Math.max(...map.bins.map(bin => bin.points)) * 2;
  }
  const lifeMax = 5;
  const lifeDelay = 30 * 60 * 1000;
  function recoverLife(saved, now) {
    if (!Number.isInteger(saved?.count) || saved.count < 0 || saved.count >= lifeMax || !Number.isFinite(saved.nextAt)) {
      return { count: lifeMax, nextAt: null };
    }
    if (saved.nextAt > now) return saved;
    const regained = 1 + Math.floor((now - saved.nextAt) / lifeDelay);
    const count = Math.min(lifeMax, saved.count + regained);
    return { count, nextAt: count === lifeMax ? null : saved.nextAt + regained * lifeDelay };
  }

  function spendLife(saved, now) {
    const life = recoverLife(saved, now);
    if (life.count === 0) return life;
    return { count: life.count - 1, nextAt: life.nextAt ?? now + lifeDelay };
  }

  function retryWave(run) {
    if (!finalWave(run) || run.shots.length !== run.wave + 1 || passed(run)) return false;
    run.shots.pop();
    run.bonusScore = 0;
    return true;
  }

  function reviewShot(id, sim, samples) {
    const events = sim.events;
    const drains = new Map(events.filter(event => event.kind === "drain").map(event => [event.ballId, event]));
    const launchIds = events.filter(event => event.kind === "launch").map(event => event.ballId);
    let summary;
    let focus;
    if (id === "spawn") {
      const spawned = new Set(events.filter(event => event.kind === "spawn").map(event => event.childId));
      const pairs = events.filter(event => event.kind === "burst");
      const paired = pairs.find(event => event.releasedIds.every(ball => spawned.has(ball))) ?? pairs[0];
      focus = paired?.releasedIds ?? [...spawned];
      summary = paired
        ? (paired.releasedIds.every(ball => spawned.has(ball)) ? "两颗新球一起出仓。" : "储球仓放出一对球。")
        : spawned.size ? "新球已发出。把储球仓挪近青球走过的路线。" : "发球筒没被撞到。把它挪到来球路上。";
    } else if (id === "cross") {
      const fired = new Set(events.filter(event => event.kind === "cannonFire").map(event => event.ballId));
      const split = events.find(event => event.kind === "split" && fired.has(event.ballId));
      focus = split ? [split.ballId, ...split.childIds] : [...fired].slice(0, 3);
      summary = split ? "炮球接上分裂匣，分成两路。"
        : fired.size ? "炮已发射。沿炮球弧线挪动分裂匣。" : "炮没接到球。把炮挪到来球路上。";
    } else if (id === "sort") {
      const children = events.filter(event => event.kind === "split").flatMap(event => event.childIds);
      const hit = new Set(events.filter(event => event.kind === "score").map(event => event.ballId));
      const scored = children.filter(ball => hit.has(ball));
      focus = scored.length ? scored : children;
      summary = scored.length ? scored.length + " 颗分裂小球撞到了计分块。"
        : children.length ? "小球已分路。沿球路挪动计分块试试。" : "分裂匣没接到球，试试靠近来球路线。";
    } else if (id === "transfer") {
      const fired = new Set(events.filter(event => event.kind === "cannonFire").map(event => event.ballId));
      const pairs = events.filter(event => event.kind === "burst").flatMap(event => event.releasedIds);
      const split = events.find(event => event.kind === "split" && pairs.includes(event.ballId));
      const connected = pairs.filter(ball => fired.has(ball));
      focus = split ? [split.ballId, ...split.childIds] : connected.length ? connected : [...fired].slice(0, 3);
      summary = split ? "出仓的球接上了分裂匣。"
        : connected.length ? "炮球进仓，储满两颗后一起出仓。" : "沿炮球弧线挪动储球仓。";
    } else if (id === "split") {
      const split = events.find(event => event.kind === "split");
      focus = split ? [split.ballId, ...split.childIds] : [];
      summary = split ? "大球一分为二，两颗小球分别往下落。" : "分裂匣没被碰到，试着挪到来球路线上。";
    } else if (id === "aim") {
      focus = [...new Set(events.filter(event => event.kind === "score").map(event => event.ballId))];
      summary = focus.length ? "球碰到了计分块，拿到了机关分。" : "这次没碰到计分块。沿球路换个位置。";
    } else {
      focus = launchIds;
      summary = drains.size + " 颗弹珠已入箱。";
    }
    if (!focus.length) focus = launchIds.slice(0, 2);
    const focused = new Set(focus);
    const routes = [];
    for (const [ballId, track] of samples) {
      const samplesToDraw = drains.has(ballId)
        ? [...track, [drains.get(ballId).tick, drains.get(ballId).x, drains.get(ballId).y]]
        : track;
      let points = [];
      let lastTick = -Infinity;
      for (const [tick, x, y] of samplesToDraw) {
        if (tick - lastTick > 20) {
          if (points.length > 1) routes.push({ ballId, points });
          points = [];
        }
        points.push([x, y]);
        lastTick = tick;
      }
      if (points.length > 1) routes.push({ ballId, points });
    }
    const { terrain, delivery, devices, route } = physics.scoreBreakdown(sim);
    const topValue = Math.max(...sim.map.bins.map(bin => bin.points));
    const gold = [...drains.values()].filter(event => event.points === topValue).length;
    return {
      score: sim.score, terrain, delivery, parts: devices + route, summary,
      arrived: drains.size, gold,
      paths: routes.map(item => item.points),
      keyPaths: routes.filter(item => focused.has(item.ballId)).map(item => ({ points: item.points, accent: "focus" }))
    };
  }

  return { levels, order, board, start, available, layout, place, canLaunch, ballCount, shotOptions, total, finalWave, passed, progress, canRescue, retryWave, reviewShot, lifeMax, lifeDelay, recoverLife, spendLife };
})();

if (typeof module !== "undefined") module.exports = PostalLessons;
