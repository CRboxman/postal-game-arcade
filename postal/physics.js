"use strict";

const ParcelPhysics = (() => {
  const maps = typeof module === "undefined" ? ParcelMaps : require("./maps.js");
  const { W, H, center, starter, guide, trayTop, drainY, railAt, railCenterAt, random } = maps;
  const step = 1 / 120;
  const maxBodies = 24;
  const chainWindow = 144;
  const encoreWindow = 108;
  const defaultMap = maps.resolve();

  const parts = {
    relayCannon: { name: "蓄球炮", detail: "收进一颗球，蓄力后沿炮口射出原球", color: "#477bc2", icon: "↗" },
    relayHopper: { name: "储球仓", detail: "收满两颗，分两路放回棋盘", color: "#e37964", icon: "2↘" },
    relaySpawn: { name: "发球筒", detail: "原球继续走，侧口造出一颗青色小球", color: "#57acd9", icon: "+" },
    relaySplit: { name: "分裂匣", detail: "一颗进，两颗从两侧出", color: "#34bba4", icon: "1→2" },
    chime: { name: "节拍钮", detail: "碰一下打拍。两颗球在 0.9 秒内触发可共鸣。", color: "#8be9d6", icon: "♪" },
    points: { name: "计分块", detail: "撞一次 +4", color: "#f4b34b", icon: "+4" },
    spring: { name: "回弹垫", detail: "回弹 +1", color: "#a68ae2", icon: "↟" },
    split: { name: "分裂器", detail: "整球分成两颗", color: "#34bba4", icon: "1→2" },
    spawn: { name: "发球筒", detail: "撞出邮签球", color: "#57acd9", icon: "+" },
    bag: { name: "收件袋", detail: "收邮签球", color: "#f19076", icon: "•" },
    whale: { name: "回吐仓", detail: "存两颗再弹出", color: "#7ac6e7", icon: "2↟" },
    label: { name: "标签贴", detail: "给弹珠贴标", color: "#f6aa78", icon: "▰" },
    scan: { name: "收签台", detail: "带标签 +7", color: "#ed8db0", icon: "+7" },
    amplify: { name: "加值环", detail: "该球碰钉、撞计分块 ×2", color: "#a8d97e", icon: "×2" },
    switcher: { name: "换向闸", detail: "每颗球只拨一次，左右交替", color: "#6ed6ce", icon: "⇆" },
    coil: { name: "接力弹簧", detail: "撞过其他机关后 1.2 秒内可回弹", color: "#f3a46f", icon: "↟" },
    manifest: { name: "盖章台", detail: "给邮签球或贴了标签的球盖章，进箱 +6", color: "#e9a3cb", icon: "▤" }
  };

  function shotSeed(seed, index) {
    let value = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
    value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
    return (value ^ (value >>> 15)) >>> 0;
  }

  function launchVelocity(launcher, aim) {
    const bias = aim === -1 || aim === 1 ? aim : 0;
    if (launcher.directions) return launcher.directions[bias + 1];
    const cannon = launcher.kind === "cannon";
    return { vx: launcher.vx + bias * (cannon ? 62 : 65), vy: launcher.vy - bias * (cannon ? 34 : 0) };
  }

  function create({ map = defaultMap, layout = {}, held = {}, reserve = {}, active = [], inlet, aim = 0, seed = 1, count = 1, extraBall = false, trace = true, trackCrates = false, gentleRecovery = false } = {}) {
    const rand = random(shotSeed(seed, 0));
    const fitted = map.slots.flatMap((pos, i) => layout[i] ? [
      { ...pos, r: map.nodeRadius ?? (layout[i] === "bag" ? 23 : layout[i] === "spawn" ? 30 : 22),
        key: "s" + i, index: i, type: layout[i] }
    ] : []);
    const mounted = new Set(fitted.map(item => item.node));
    const fixed = map.pins.flatMap((pin, i) => mounted.has(i) ? [] : [{ ...pin, key: "p" + i, pin: i }]);
    if (!map.launchers) fixed.unshift({ ...guide, key: "guide", type: "guide", pin: -1 });
    const launchLane = inlet ?? (Math.floor(random(shotSeed(seed, 1))() * 3) - 1);
    const bias = aim === -1 || aim === 1 ? aim : 0;
    const maxLaunches = map.postalWorkshop ? 6 : 3;
    const baseCount = Math.max(1, Math.min(maxLaunches, count));
    const queue = Array.from({ length: Math.min(maxLaunches, baseCount + Number(extraBall)) }, (_, i) => {
      const lane = ((launchLane + 1 + i) % 3) - 1;
      const mouth = map.launchers ? (i + Number(bias === 1)) % map.launchers.length : null;
      return { tick: i * 38, lane: bias ? (i === 1 && baseCount >= 3 || i >= baseCount ? 0 : bias * 1.36) : lane, mouth };
    });
    const drop = {
      map, trace, gentleRecovery, clearedCrates: trackCrates ? [] : null, aim: bias, brokenCrates: new Set(), tick: 0, balls: [], events: [], score: 0, held: { ...held },
      reserve: Object.fromEntries(Object.entries(reserve).map(([key, balls]) => [key, [...balls]])),
      queue, drained: 0, captured: 0, split: 0, rescued: 0, done: false, created: 0, peak: 0, returned: false,
      routeUnits: 0, routeScore: 0, rushUsed: false, chambers: new Map(),
      active: new Set(active), obstacles: [...fitted, ...fixed], bestChain: [], rand
    };
    launch(drop);
    return drop;
  }

  function launch(drop) {
    while (drop.queue[0]?.tick <= drop.tick) {
      const { lane, mouth } = drop.queue.shift();
      const launcher = mouth === null ? null : drop.map.launchers[mouth];
      const velocity = launcher ? launchVelocity(launcher, drop.aim) : { vx: 0, vy: 45 };
      const offset = (drop.rand() - .5) * 7;
      addBall(drop, { x: (launcher?.x ?? center) + offset, y: launcher?.y ?? 26,
        vx: velocity.vx + (drop.rand() - .5) * 24, vy: velocity.vy, type: "parcel", lane });
      const ball = drop.balls.at(-1);
      if (drop.map.trackLaunchApex && ball.vy < 0) ball.launchAscent = true;
      const event = emit(drop, "launch", ball.x, ball.y, 0, null, ball);
      event.mouth = mouth;
    }
    drop.peak = Math.max(drop.peak, drop.balls.length);
  }

  function hasCapacity(drop, count = 1) {
    return drop.created + drop.queue.length + count <= maxBodies;
  }

  function addBall(drop, { x, y, vx, vy, type, origin = null, chain = [], lane = 0 }) {
    const radius = type === "parcel" ? 9.5 : type === "tag" || type === "relayTag" ? 8.5 : 7.3;
    drop.balls.push({
      id: ++drop.created, x, y, vx, vy, type, origin, radius, live: true, lane, born: drop.tick, workshop: drop.map.postalWorkshop,
      lowY: y, lastProgress: drop.tick, passUntil: 0, nudged: false, guided: false, relief: null,
      contacts: new Map(), sprung: new Set(), terrain: new Set(), trail: [], labeled: false, signed: false, reflowFrom: null, value: 1, chain
    });
    return true;
  }

  function emit(drop, kind, x, y, points = 0, slot = null, ball = null) {
    const event = { kind, x, y, points, slot, tick: drop.tick, ballId: ball?.id ?? null, chain: 0 };
    if (ball && slot !== null) {
      const last = drop.events[ball.chain.at(-1)];
      if (!last || drop.tick - last.tick > chainWindow) ball.chain = [drop.events.length];
      else if (last.slot !== slot) ball.chain = [...ball.chain, drop.events.length];
      event.chain = ball.chain.length;
      if (ball.chain.length > drop.bestChain.length) drop.bestChain = ball.chain;
    }
    drop.events.push(event);
    drop.score += points;
    if (drop.map.relayBonus && event.chain >= 2 && !ball.relayScored) {
      ball.relayScored = true;
      emit(drop, "relay", x, y, drop.map.relayBonus, null, ball);
    }
    if (slot !== null && ball?.reflowFrom != null && ball.reflowFrom !== slot) {
      ball.reflowFrom = null;
      drop.routeUnits++;
      drop.routeScore += 5;
      emit(drop, "reflow", x, y, 5, null, ball);
    }
    return event;
  }

  function awardBirth(drop, item) {
    if (drop.active.has("bonus")) emit(drop, "score", item.x, item.y - 12, 2);
  }

  function hitFixed(drop, item, kind, points, ball, nx, ny) {
    const event = emit(drop, kind, item.x, item.y, points, null, ball);
    event.pin = item.pin;
    event.nx = nx;
    event.ny = ny;
  }

  function releaseMarble(drop, ball, vx, vy, x, y) {
    Object.assign(ball, {
      live: true, x, y, vx, vy, lowY: y, lastProgress: drop.tick,
      born: drop.tick, nudged: false, guided: false, relief: null, passUntil: 0
    });
    ball.trail.length = 0;
    drop.balls.push(ball);
  }

  function releaseChambers(drop) {
    for (const [item, chamber] of drop.chambers) {
      if (item.type === "relayCannon") {
        if (drop.tick < chamber.readyAt) continue;
        const [ball] = chamber.balls;
        const x = item.x + item.r + ball.radius + 1;
        const y = item.y - item.r * .67;
        releaseMarble(drop, ball, 315, -265, x, y);
        emit(drop, "cannonFire", x, y, 0, null, ball).deviceSlot = item.index;
      } else {
        if (chamber.balls.length < 2 && (drop.balls.length || drop.queue.length)) continue;
        if (chamber.balls.length === 2) {
          Object.assign(emit(drop, "burst", item.x, item.y, 4, null, chamber.balls[1]), {
            deviceSlot: item.index, releasedIds: chamber.balls.map(ball => ball.id)
          });
        }
        chamber.balls.forEach((ball, i) => {
          const direction = chamber.balls.length === 1 ? 0 : i * 2 - 1;
          releaseMarble(drop, ball, direction * 95, 175,
            item.x + direction * 13, item.y + item.r + ball.radius + 1);
          emit(drop, "hopperRelease", ball.x, ball.y, 0, null, ball).deviceSlot = item.index;
        });
      }
      drop.chambers.delete(item);
    }
  }

  function captureMarble(drop, ball, item, nx) {
    if (!["relayCannon", "relayHopper"].includes(item.type) || ball.sprung.has(item.key)) return false;
    const chamber = drop.chambers.get(item) ?? { balls: [], readyAt: 0 };
    const cannon = item.type === "relayCannon";
    if (chamber.balls.length >= (cannon ? 1 : 2)) return false;
    if (cannon && ball.vy < -45 && Math.abs(nx) > .5) return false;
    ball.live = false;
    ball.sprung.add(item.key);
    chamber.balls.push(ball);
    if (cannon) chamber.readyAt = drop.tick + 58;
    drop.chambers.set(item, chamber);
    emit(drop, cannon ? "cannonLoad" : "load", item.x, item.y, 0, item.index, ball);
    return true;
  }

  function collide(drop, ball, item) {
    const postal = ball.type === "tag" || ball.type === "taglet";
    if ((item.type === "crate" && drop.brokenCrates.has(item.pin)) || item.key === ball.origin || (item.type === "bag" && !postal)
      || (item.type === "guide" && ball.contacts.has(item.key))) return;
    const dx = ball.x - item.x;
    const dy = ball.y - item.y;
    const combined = ball.radius + item.r;
    if (Math.abs(dx) >= combined || Math.abs(dy) >= combined) return;
    const square = dx * dx + dy * dy;
    if (square >= combined * combined) return;
    const distance = Math.sqrt(square);

    const nx = distance > .001 ? dx / distance : 0;
    const ny = distance > .001 ? dy / distance : -1;
    ball.x = item.x + nx * (combined + .14);
    ball.y = item.y + ny * (combined + .14);
    const impact = ball.vx * nx + ball.vy * ny;
    if (impact >= -1) return;
    if (captureMarble(drop, ball, item, nx)) return;

    const incomingX = ball.vx;
    const bounce = item.type === "crate" ? 1.12 : 1.55;
    ball.vx -= bounce * impact * nx;
    ball.vy -= bounce * impact * ny;
    // Give exactly central contacts a small repeatable nudge so they roll off a peg.
    if (Math.abs(nx) < .09 && Math.abs(ball.vx) < 20) ball.vx += incomingX >= 0 ? 24 : -24;

    const lastHit = ball.contacts.get(item.key) ?? -100;
    if (drop.tick - lastHit < 19) return;
    ball.contacts.set(item.key, drop.tick);

    if (item.type === "guide") {
      ball.vx = ball.lane * 90 + (drop.rand() - .5) * 85 + incomingX * .24 + nx * 28;
      ball.vy = 124;
      hitFixed(drop, item, "peg", 1, ball, nx, ny);
    } else if (item.type === "crate") {
      drop.brokenCrates.add(item.pin);
      hitFixed(drop, item, "crate", 8, ball, nx, ny);
      drop.clearedCrates?.push({ item, breaker: ball.id, crossed: new Set() });
    } else if (Object.hasOwn(maps.obstacles, item.type)) {
      if (ball.terrain.has(item.key)) return;
      ball.terrain.add(item.key);
      let points = 0;
      if (item.type === "bumper") {
        ball.vy = -290;
        ball.vx = nx * 120 + incomingX * .28;
      } else if (item.type === "vane") {
        ball.vx = item.direction * 225;
        ball.vy = Math.max(112, Math.abs(ball.vy) * .55);
      } else if (item.type === "brake") {
        ball.vx *= .28;
        ball.vy = 84;
      } else {
        points = 3 * ball.value;
      }
      hitFixed(drop, item, item.type, points, ball, nx, ny);
    } else if (item.type === "peg") {
      hitFixed(drop, item, "peg", drop.map.scorePegOnce && lastHit >= 0 ? 0 : ball.value, ball, nx, ny);
    } else if (item.type === "points") {
      emit(drop, "score", item.x, item.y, 4 * ball.value, item.index, ball);
    } else if (item.type === "relaySpawn" && ball.type === "parcel" && !ball.sprung.has(item.key)
      && (item.births ?? 0) < 2 && hasCapacity(drop)) {
      ball.sprung.add(item.key);
      item.births = (item.births ?? 0) + 1;
      const event = emit(drop, "spawn", item.x, item.y, 2, item.index, ball);
      addBall(drop, { x: item.x + item.r + 9, y: item.y + 6, vx: 125, vy: 116,
        type: "relayTag", origin: item.key, chain: ball.chain });
      event.childId = drop.created;
    } else if (item.type === "relaySplit" && (ball.type === "parcel" || ball.type === "relayTag") && hasCapacity(drop, 2)) {
      ball.live = false;
      drop.split++;
      const event = emit(drop, "split", item.x, item.y, 0, item.index, ball);
      for (const direction of [-1, 1]) {
        addBall(drop, { x: item.x + direction * 17, y: item.y + item.r + 6,
          vx: direction * 160 + incomingX * .14, vy: 128, type: "relayHalf", origin: item.key, chain: ball.chain });
      }
      event.childIds = [drop.created - 1, drop.created];
    } else if (item.type === "chime" && !ball.terrain.has(item.key)) {
      ball.terrain.add(item.key);
      ball.vx += nx * 16;
      ball.vy = Math.max(ball.vy, 96);
      const echo = drop.events.findLast(event => event.kind === "chime" && event.ballId !== ball.id &&
        drop.tick - event.tick <= encoreWindow);
      emit(drop, "chime", item.x, item.y, 5, item.index, ball);
      if (echo) {
        const resonance = emit(drop, "encore", item.x, item.y, 8, null, ball);
        resonance.partner = echo.ballId;
        resonance.from = { x: echo.x, y: echo.y };
      }
    } else if (item.type === "split" && (ball.type === "parcel" || ball.type === "tag") && hasCapacity(drop, 2)) {
      ball.live = false;
      drop.split++;
      const event = emit(drop, "split", item.x, item.y, 0, item.index, ball);
      const toss = drop.rand();
      const inner = toss < .26 ? -1 : toss > .74 ? 1 : 0;
      const shared = incomingX * .34 + nx * 18;
      for (const direction of [-1, 1]) {
        const narrow = direction === inner;
        const opening = narrow ? 9 : 23;
        const spread = narrow ? 9 + drop.rand() * 35 : 108 + drop.rand() * 105;
        addBall(drop, {
          x: item.x + direction * opening + dx * .22,
          y: item.y + 16, vx: direction * spread + shared,
          vy: 70 + drop.rand() * 129, type: postal ? "taglet" : "half", origin: item.key, chain: ball.chain
        });
        awardBirth(drop, item);
      }
      event.childIds = [drop.created - 1, drop.created];
    } else if (item.type === "spring" && !ball.sprung.has(item.key)) {
      ball.sprung.add(item.key);
      ball.vy = -392 - Math.min(55, Math.abs(impact) * .12);
      ball.vx = Math.max(-155, Math.min(155, incomingX * .35 + nx * 67));
      emit(drop, "spring", item.x, item.y, 1, item.index, ball);
      if (drop.active.has("reflow")) ball.reflowFrom = item.index;
    } else if (item.type === "switcher" && !ball.terrain.has(item.key)) {
      ball.terrain.add(item.key);
      item.turn ??= item.x <= center ? 1 : -1;
      ball.vx = item.turn * 245;
      ball.vy = 102;
      emit(drop, "switcher", item.x, item.y, 0, item.index, ball).direction = item.turn;
      item.turn *= -1;
    } else if (item.type === "coil" && !ball.sprung.has(item.key)) {
      const last = drop.events[ball.chain.at(-1)];
      if (last && last.slot !== item.index && drop.tick - last.tick <= chainWindow) {
        ball.sprung.add(item.key);
        ball.vx = (center - ball.x) * .83;
        ball.vy = -452;
        emit(drop, "coil", item.x, item.y, 3, item.index, ball);
        if (drop.active.has("reflow")) ball.reflowFrom = item.index;
      }
    } else if (item.type === "manifest" && (postal || ball.labeled) && !ball.signed) {
      ball.signed = true;
      emit(drop, "manifest", item.x, item.y, 0, item.index, ball);
    } else if (item.type === "spawn" && !item.used && hasCapacity(drop)) {
      emit(drop, "spawn", item.x, item.y, 2, item.index, ball);
      item.used = addBall(drop, {
        x: item.x + nx * 6, y: item.y + 25, vx: (drop.rand() - .5) * 44 + incomingX * .18,
        vy: 76, type: "tag", origin: item.key, chain: ball.chain
      });
      awardBirth(drop, item);
      if (drop.active.has("airmail") && !drop.rushUsed && hasCapacity(drop)) {
        drop.rushUsed = true;
        addBall(drop, { x: item.x - nx * 11, y: item.y + 20, vx: (nx >= 0 ? -1 : 1) * 132,
          vy: 84, type: "tag", origin: item.key, chain: ball.chain });
        emit(drop, "rush", item.x, item.y, 0, null, ball);
        awardBirth(drop, item);
      }
    } else if (item.type === "bag" && (drop.held[item.index] || 0) < 3) {
      ball.live = false;
      drop.captured++;
      drop.held[item.index] = (drop.held[item.index] || 0) + 1;
      emit(drop, "collect", item.x, item.y, 0, item.index, ball);
      if (drop.active.has("airmail")) drop.routeUnits++;
    } else if (item.type === "whale" && !item.used) {
      const queue = drop.reserve[item.index] ?? (drop.reserve[item.index] = []);
      if (queue.length < 2) {
        queue.push(ball.type);
        ball.live = false;
        drop.captured++;
        emit(drop, "load", item.x, item.y, 0, item.index, ball);
      }
      if (queue.length === 2 && hasCapacity(drop, 2)) {
        item.used = true;
        const types = queue.splice(0);
        types.forEach((type, i) => {
          addBall(drop, { x: item.x + (i ? 16 : -16), y: item.y - 12, vx: i ? 97 : -97,
            vy: -242, type, origin: item.key, chain: ball.chain });
        });
        emit(drop, "burst", item.x, item.y, 4, item.index, ball);
      }
    } else if (item.type === "label" && !ball.labeled) {
      ball.labeled = true;
      emit(drop, "label", item.x, item.y, 1, item.index, ball);
    } else if (item.type === "scan" && ball.labeled) {
      ball.labeled = false;
      emit(drop, "scan", item.x, item.y, 7, item.index, ball);
    } else if (item.type === "amplify" && ball.value === 1) {
      ball.value = 2;
      emit(drop, "amplify", item.x, item.y, 0, item.index, ball);
    }
  }


  function finish(drop) {
    if (drop.done) return;
    drop.done = true;
    for (const [index, count] of Object.entries(drop.held)) {
      if (count > 0) emit(drop, "stored", drop.map.slots[index].x, drop.map.slots[index].y, count * 2, Number(index));
    }
  }

  function recover(drop, ball) {
    if (ball.y > ball.lowY + 14) {
      ball.lowY = ball.y;
      ball.lastProgress = drop.tick;
      ball.nudged = false;
    }
    const stuckFor = drop.tick - ball.lastProgress;
    if (drop.tick - ball.born >= 960 || stuckFor >= 245) {
      ball.guided = true;
      ball.vx *= .33;
      ball.vy = Math.max(ball.vy, 245);
      drop.rescued++;
      emit(drop, "recovery", ball.x, ball.y, 0, null, ball);
    } else if (stuckFor >= 145 && !ball.nudged) {
      ball.nudged = true;
      ball.vx = ball.x < center ? 95 : -95;
      ball.vy = Math.max(ball.vy, 170);
      ball.passUntil = drop.tick + 22;
      emit(drop, "nudge", ball.x, ball.y, 0, null, ball);
    }
  }

  function relieveStall(drop, ball) {
    if (ball.relief) {
      const { y, until } = ball.relief;
      if (ball.y < y + 33 && drop.tick < until) return;
      ball.relief = null;
      ball.lowY = ball.y;
      ball.lastProgress = drop.tick;
      ball.nudged = false;
      return;
    }
    if (ball.y > ball.lowY + 14) {
      ball.lowY = ball.y;
      ball.lastProgress = drop.tick;
      ball.nudged = false;
      return;
    }
    const stillFor = drop.tick - ball.lastProgress;
    const inward = ball.x < railCenterAt(ball.y, drop.map.rails) ? 1 : -1;
    if (stillFor >= 245) {
      ball.relief = { x: ball.x, y: ball.y, until: drop.tick + 38 };
      ball.vx = inward * 36;
      ball.vy = Math.min(145, Math.max(ball.vy, 64));
      drop.rescued++;
      emit(drop, "recovery", ball.x, ball.y, 0, null, ball);
    } else if (stillFor >= 145 && !ball.nudged) {
      ball.nudged = true;
      ball.vx = Math.max(-100, Math.min(100, ball.vx + inward * 56));
      ball.vy = Math.max(ball.vy, 32);
      emit(drop, "nudge", ball.x, ball.y, 0, null, ball);
    }
  }

  function aroundStall(ball, item) {
    const pocket = ball.relief;
    if (!pocket || item.type === "crate") return false;
    const reach = item.r + ball.radius;
    return Math.abs(item.y - pocket.y) <= reach + 9 && Math.abs(item.x - pocket.x) <= reach + 12;
  }

  function enterTray(drop, ball, fromX) {
    const exitY = drop.map.drainY ?? drainY;
    const { bins } = drop.map;
    for (let i = 1; i < bins.length; i++) {
      const { x } = bins[i];
      if (Math.abs(ball.x - x) >= ball.radius) continue;
      const side = Math.sign(fromX - x) || Math.sign(ball.vx) || 1;
      ball.x = x + side * (ball.radius + .14);
      ball.vx = Math.abs(ball.vx) * .58 * side;
    }
    if (ball.y < exitY) return;
    const bin = Math.max(0, Math.min(bins.length - 1, Math.floor((ball.x - bins[0].x) / bins[0].width)));
    ball.live = false;
    drop.drained++;
    const arrival = emit(drop, "drain", ball.x, exitY, bins[bin].points, null, ball);
    arrival.bin = bin;
    arrival.ballType = ball.type;
    if (ball.signed) {
      const express = drop.active.has("sealed");
      if (express) {
        drop.routeUnits++;
        drop.routeScore += 10;
      }
      emit(drop, "signed", ball.x, exitY, express ? 10 : 6, null, ball);
    }
  }

  function update(drop) {
    if (drop.done) return;
    const tray = drop.map.trayTop ?? trayTop;
    drop.tick++;
    launch(drop);
    const inPlay = drop.balls.length;
    for (let i = 0; i < inPlay; i++) {
      const ball = drop.balls[i];
      if (!ball.live) continue;
      if (drop.trace && drop.tick % 3 === 0) {
        ball.trail.push([ball.x, ball.y]);
        if (ball.trail.length > 7) ball.trail.shift();
      }
      const fromX = ball.x;
      const fromY = ball.y;
      const limit = ball.relief ? 166 : 610;
      ball.vy = Math.min(ball.vy + (ball.guided ? 835 : 665) * step, limit);
      ball.x += ball.vx * step;
      ball.y += ball.vy * step;
      const left = railAt(ball.y, drop.map.rails) + ball.radius;
      const right = 2 * railCenterAt(ball.y, drop.map.rails) - left;
      if (ball.x < left || ball.x > right) {
        ball.x = Math.max(left, Math.min(right, ball.x));
        ball.vx *= -.8;
      }
      if (ball.y < 26 && ball.vy < 0) {
        ball.y = 26;
        ball.vy *= -.52;
      }
      if (!ball.guided && ball.y < tray) {
        if (ball.launchAscent) {
          ball.lowY = ball.y;
          ball.lastProgress = drop.tick;
          if (ball.vy >= 0 || ball.contacts.size) ball.launchAscent = false;
        }
        if (drop.tick >= ball.passUntil) for (const item of drop.obstacles) {
          if (!ball.live) break;
          if (!aroundStall(ball, item)) collide(drop, ball, item);
        }
        if (ball.live) {
          if (drop.gentleRecovery) relieveStall(drop, ball);
          else recover(drop, ball);
        }
      }

      if (ball.live && drop.clearedCrates?.length) {
        for (const { item, breaker, crossed } of drop.clearedCrates) {
          if (ball.id === breaker || crossed.has(ball.id)) continue;
          if (Math.hypot(ball.x - item.x, ball.y - item.y) > item.r) continue;
          crossed.add(ball.id);
          emit(drop, "cratePass", ball.x, ball.y, 0, null, ball).pin = item.pin;
        }
      }

      if (!ball.live || ball.y < tray) continue;
      ball.relief = null;
      if (!ball.guided && fromY < tray && drop.active.has("return") && !drop.returned) {
        drop.returned = true;
        ball.y = tray - 2;
        ball.vy = -435;
        ball.vx = (center - ball.x) * .62;
        emit(drop, "return", ball.x, ball.y, 0, null, ball);
      } else enterTray(drop, ball, fromX);
    }
    drop.balls = drop.balls.filter(ball => ball.live);
    if (drop.chambers.size) releaseChambers(drop);
    drop.peak = Math.max(drop.peak, drop.balls.length);
    if (!drop.queue.length && !drop.balls.length && !drop.chambers.size) finish(drop);
  }

  function simulate(options) {
    const drop = create({ ...options, trace: false });
    while (!drop.done) update(drop);
    return drop;
  }

  function scoreBreakdown(drop) {
    let terrain = 0;
    let delivery = 0;
    for (const event of drop.events) {
      if (event.kind === "drain") delivery += event.points;
      else if (event.kind === "peg" || event.kind === "stamp" || event.kind === "crate") terrain += event.points;
    }
    return { terrain, delivery, route: drop.routeScore, devices: drop.score - terrain - delivery - drop.routeScore };
  }

  function placementOutcome(events, index) {
    let hits = 0;
    const links = new Map();
    const previous = new Map();
    for (const event of events) {
      if (!event.chain) continue;
      if (event.slot === index) hits++;
      const last = previous.get(event.ballId);
      if (last && last.slot !== event.slot && event.tick - last.tick <= chainWindow) {
        const before = event.slot === index;
        if (before || last.slot === index) {
          const slot = before ? last.slot : event.slot;
          links.set(slot + ":" + before, { slot, before });
        }
      }
      previous.set(event.ballId, event);
    }
    return { hits, links };
  }

  function samplePlacement(options, type, samples, indices = (options.map ?? defaultMap).slots.flatMap((_, index) => index === starter ? [] : [index])) {
    return indices.map(index => {
      if (options.layout[index]) return null;
      let hits = 0;
      let score = 0;
      let relays = 0;
      const links = new Map();
      for (let i = 0; i < samples; i++) {
        const shot = simulate({
          ...options,
          layout: { ...options.layout, [index]: type },
          seed: shotSeed(options.seed, i + 1),
          inlet: undefined
        });
        const outcome = placementOutcome(shot.events, index);
        hits += Number(outcome.hits > 0);
        relays += Number(outcome.links.size > 0);
        for (const [key, link] of outcome.links) {
          const aggregate = links.get(key) ?? { ...link, count: 0 };
          aggregate.count++;
          links.set(key, aggregate);
        }
        score += shot.score;
      }
      const partner = [...links.values()].sort((a, b) => b.count - a.count)[0] ?? null;
      return { index, hits: hits / samples, relays, partner, score: score / samples };
    }).filter(Boolean);
  }

  return { W, H, center, step, encoreWindow, slots: defaultMap.slots, starter, guide, railAt, parts, random, shotSeed, launchVelocity, create, update, simulate, scoreBreakdown, placementOutcome, samplePlacement };
})();

if (typeof module !== "undefined") module.exports = ParcelPhysics;
