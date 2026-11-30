"use strict";

const MarbleCampaign = (() => {
  const maps = typeof module === "undefined" ? ParcelMaps : require("./maps.js");
  const physics = typeof module === "undefined" ? ParcelPhysics : require("./physics.js");

  const chapters = [
    { id: "sorting", title: "软糖坡", icon: "△", color: "mint" },
    { id: "popper", title: "弹炮派对", icon: "✦", color: "peach" },
    { id: "duet", title: "双角乐园", icon: "↘↙", color: "pink" },
    { id: "night", title: "节拍夜场", icon: "♫", color: "night" }
  ];
  const levels = [
    { map: "sorting", seed: 18, name: "挪一下试试", task: "让同一颗球撞出三段连锁", goal: "three", layout: {"4": "points", "5": "spring"}, slots: [3, 4], tutorial: {"from": 4, "to": 3, "spring": 5}, count: 2, throws: 2, medal: 50, hint: "先投一次。下一投把计分块挪到上方亮起的钉位。" },
    { map: "sorting", seed: 18, name: "连锁入门", task: "同一颗球连着触发两个不同机关", goal: "chain", part: "spring", layout: {"2": "points"}, slots: [1, 3, 4, 5, 7], count: 2, throws: 3, medal: 54, hint: "把回弹垫装在计分块旁边的钉位，试着接回同一颗球。" },
    { map: "sorting", seed: 70, name: "一分为二", task: "让一颗分裂小球落进金箱", goal: "split", part: "split", layout: {}, slots: [1, 2, 3, 4], count: 2, throws: 3, medal: 40, hint: "先试最早遇到的几个钉位。越早分裂，小球越有机会走不同路线。" },
    { map: "sorting", seed: 173, name: "瞄准正中央", task: "让一颗弹珠进中央金箱", goal: "gold", part: "switcher", aim: true, layout: {"2": "spring"}, slots: [5, 6, 7, 8, 11, 12], count: 2, throws: 3, medal: 33, hint: "用默认方向放球，先试把换向闸装在棋盘中间偏右的位置。" },
    { map: "popper", seed: 115, name: "一炮碎箱", task: "击碎一个木箱", goal: "crate", aim: true, layout: {}, slots: [], count: 2, throws: 2, medal: 42, hint: "观察炮口和近处木箱。用默认方向先打一炮。" },
    { map: "popper", seed: 140, name: "开路之后", task: "碎箱，让后球穿过去进金箱", goal: "pass", fixedBoard: true, aim: true, layout: {}, slots: [], count: 3, throws: 3, medal: 50, hint: "试试向右发射，留意穿过木箱空位的球落在哪格。" },
    { map: "popper", seed: 169, name: "碎箱接金", task: "同一投碎箱并让任意弹珠进金箱", goal: "crateAndGold", part: "points", aim: true, layout: {"6": "spring"}, slots: [10, 16, 17, 18, 19, 22], count: 2, throws: 3, medal: 52, hint: "用计分块改变靠左路线的落点，留意另一颗球能否进金箱。" },
    { map: "popper", seed: 184, variant: "right", name: "右炮双响", task: "同一投让左右两只金箱都进球", goal: "bothSides", part: "switcher", aim: true, layout: {"6": "spring"}, slots: [4, 5, 7, 8, 9, 14], count: 3, throws: 4, medal: 63, hint: "这次炮在右边。用默认方向，把换向闸装在上半区偏右的钉位。" },
    { map: "duet", seed: 210, name: "左右开弓", task: "两边都出球，并让一颗球进金箱", goal: "pair", aim: true, layout: {}, slots: [], count: 2, throws: 2, medal: 53, hint: "向右会切换先出球的角，还会改变两条轨迹。" },
    { map: "duet", seed: 231, name: "碰个面", task: "让左球和右球撞中同一个机关", goal: "shared", fixedBoard: true, positions: ["偏左", "中间", "偏右"], part: "points", layout: {}, slots: [6, 10, 11], count: 2, throws: 3, medal: 52, hint: "找找两颗球都经过的位置。" },
    { map: "duet", seed: 257, name: "分头进箱", task: "同一投让左右两只金箱都进球", goal: "bothSides", part: "switcher", aim: true, layout: {}, slots: [3, 4, 6, 7, 9, 10], count: 3, throws: 4, medal: 64, hint: "试着向右发球，再用上半区的换向闸把球送向不同的金箱。" },
    { map: "duet", seed: 286, name: "乐园大合奏", task: "两边弹珠碰同一机关，且各有一颗进金箱", goal: "finale", part: "points", aim: true, layout: {}, slots: [15, 17, 18, 19, 23, 24], count: 3, throws: 4, medal: 80, hint: "用默认方向出球，把计分块装在右半边，试着接住两边的球。" },
    { map: "swerve", chapter: "night", seed: 308, name: "第一拍", task: "让弹珠撞响节拍钮", goal: "firstBeat", part: "chime", slots: [1, 2, 3, 4, 5, 6], layout: {}, count: 2, throws: 3, aim: true, medal: 39, hint: "把节拍钮放在弹珠拐弯前会经过的点位。" },
    { map: "swerve", chapter: "night", seed: 325, name: "同球两拍", task: "让同一颗球撞响两个节拍钮", goal: "beatPhrase", part: "chime", slots: [3, 4, 6, 8, 9, 12, 15], layout: {"5": "chime"}, stock: 2, count: 2, throws: 3, aim: true, medal: 65, hint: "一个钮已经摆好了。让第二个钮接住从第一个钮附近滚来的球。" },
    { map: "popper", chapter: "night", seed: 349, name: "双球共鸣", task: "两颗球在 0.9 秒内打拍，触发共鸣", goal: "resonance", part: "chime", slots: [10, 11, 12, 16, 17, 22], layout: {}, count: 3, throws: 3, aim: true, medal: 60, hint: "把拍点放在两颗球都会经过的位置。" },
    { map: "duet", chapter: "night", seed: 371, name: "金箱返场", task: "左右弹珠共鸣，并让参与者进金箱", goal: "beatFinale", part: "chime", slots: [7, 10, 11, 13, 14, 15], layout: {}, count: 3, throws: 4, aim: true, medal: 75, hint: "让双角弹珠响出共鸣，再让其中一颗落进金箱。" }
  ].map((level, index) => ({ ...level, id: index + 1, slots: level.slots ?? [], layout: level.layout ?? {} }));

  // Each round moves one obstacle to a normal peg and promotes another peg to terrain.
  const rounds = [
    [],
    [[18, 20, 24, "brake"], [19, 30, 23, "brake"]],
    [[8, 29, 12, "vane"], [29, 23, 13, "bumper"]],
    [[19, 23, 36, "stamp"], [23, 14, 24, "vane"]],
    [[53, 20, 51, "stamp"]],
    [],
    [[22, 34, 39, "vane"], [30, 41, 15, "stamp"]],
    [[18, 43, 50, "bumper"], [33, 30, 36, "brake"], [25, 11, 31, "brake"]],
    [[31, 37, 29, "bumper"]],
    [],
    [[48, 17, 46, "brake"], [12, 36, 44, "bumper"], [17, 12, 47, "brake"]],
    [[29, 39, 32, "stamp"], [26, 47, 40, "stamp"], [32, 30, 24, "stamp"]],
    [[36, 21, 28, "bumper"], [21, 36, 24, "bumper"]],
    [[25, 18, 22, "bumper"], [13, 26, 31, "bumper"]],
    [[17, 25, 23, "bumper"], [25, 15, 52, "bumper"]],
    [[16, 19, 11, "vane"], [29, 25, 45, "stamp"], [25, 27, 39, "stamp"]]
  ];

  const cosmetics = [
    { id: "pearl", slot: "ball", icon: "●", name: "柠檬汽水", detail: "把弹珠和拖尾换成汽水黄", coins: 100 },
    { id: "jelly", slot: "ball", icon: "●", name: "果冻弹珠", detail: "莓果色弹珠和软乎乎的拖尾", price: "$1.99" },
    { id: "stars", slot: "fx", icon: "✦", name: "星星碎裂", detail: "木箱碎开时撒出一把星星", price: "$2.99" },
    { id: "candy", slot: "cannon", icon: "➹", name: "糖果炮台套装", detail: "换上粉蓝糖果炮和分糖盘", price: "$5.99" }
  ];

  function boardFor(level, turn = 0) {
    const base = maps.nodeBoard(level.map, level.seed, level.variant === "right");
    const map = level.chapter === "night" ? {
      ...base, key: base.key + ":night", night: true,
      palette: { body: ["#413878", "#232454"], outside: ["#25234d", "#191a3d"],
        rail: "#8777d1", tray: "#29475d", launch: "#82e0cb" }
    } : base;
    const edits = level.fixedBoard ? [] : (rounds[level.id - 1] ?? []).slice(0, turn);
    if (!edits.length) return map;
    const pins = [...map.pins];
    for (const [from, to, added, type] of edits) {
      const { type: moved, r, direction, ...position } = pins[from];
      pins[from] = { ...position, type: "peg", r: 7.5 };
      pins[to] = { ...pins[to], type: moved, r, direction };
      const peg = pins[added];
      pins[added] = {
        ...peg, type, r: maps.obstacles[type].r, direction: peg.x < maps.center ? 1 : -1
      };
    }
    const [, moved, added] = edits.at(-1);
    return { ...map, key: map.key + ":turn" + turn, backdropKey: map.key, pins, count: map.count + edits.length, updates: [moved, added] };
  }

  function options(level, map, layout, aim) {
    return { map, layout, aim, count: level.count, seed: physics.shotSeed(level.seed, 0), trackCrates: level.goal === "pass", gentleRecovery: true };
  }

  function judge(level, drop) {
    const events = drop?.events ?? [];
    const bins = drop?.map.bins ?? [];
    const goldValue = Math.max(...bins.map(bin => bin.points));
    const deliveries = events.filter(event => event.kind === "drain");
    const gold = deliveries.filter(event => event.points === goldValue);
    const launches = new Map(events.filter(event => event.kind === "launch").map(event => [event.ballId, event]));
    const origins = new Set([...launches.values()].map(event => event.mouth));
    const goldOrigins = new Set(gold.map(event => launches.get(event.ballId)?.mouth));
    const chain = drop?.bestChain.length ?? 0;
    const crate = events.some(event => event.kind === "crate");
    const sourceBySlot = new Map();
    const hitOrigins = new Set();
    const crateBreaks = new Map();
    const runners = new Map();
    let shared = false;
    for (const event of events) {
      const origin = launches.get(event.ballId);
      if (event.slot !== null && origin?.mouth != null) {
        const previous = sourceBySlot.get(event.slot);
        if (previous != null && previous !== origin.mouth) shared = true;
        sourceBySlot.set(event.slot, origin.mouth);
        hitOrigins.add(origin.mouth);
      }
      if (event.kind === "crate") crateBreaks.set(event.pin, event);
      if (event.kind === "cratePass" && origin) {
        const broken = crateBreaks.get(event.pin);
        const earlier = launches.get(broken?.ballId);
        if (earlier && earlier.tick < origin.tick && broken.tick < event.tick && !runners.has(event.ballId)) {
          runners.set(event.ballId, event);
        }
      }
    }
    const delivery = gold.find(event => runners.get(event.ballId)?.tick < event.tick);
    const crossing = delivery ? runners.get(delivery.ballId) : runners.values().next().value;
    const passed = !!delivery;
    const checkpoint = (label, done, origin) => ({ label, done, origin });
    let steps;
    let tip;
    switch (level.goal) {
      case "three":
      case "chain": {
        const target = level.goal === "three" ? 3 : 2;
        steps = [checkpoint("连锁 " + Math.min(chain, target) + "/" + target, chain >= target)];
        tip = level.goal === "three" ? "球从回弹垫弹向计分块。试试把计分块往上挪。"
          : chain ? "球碰到了一个机关。让回弹垫离计分块近一点。"
            : "这投还没触发机关。沿着虚线找一个球经过的点位。";
        break;
      }
      case "split": {
        const split = events.some(event => event.kind === "split");
        const smallGold = gold.some(event => event.ballType === "half" || event.ballType === "taglet");
        steps = [checkpoint("触发分裂", split), checkpoint("小球进金", smallGold)];
        tip = split ? "小球已经分开。把分裂器往上或往下挪一排，改变落点。"
          : "弹珠还没触发分裂器。试试球路附近的点位。";
        break;
      }
      case "gold":
        steps = [checkpoint("中央金箱", gold.length > 0)];
        tip = "看看上一投落在哪一格，挪动换向闸把球往中央拨。";
        break;
      case "crate":
        steps = [checkpoint("击碎木箱", crate)];
        tip = "换一个发射方向，让弹珠经过木箱。";
        break;
      case "pass":
        steps = [checkpoint("碎箱", crate), checkpoint("后球穿过", runners.size > 0), checkpoint("穿箱球进金", passed)];
        tip = runners.size ? "后发弹珠已穿过箱位。换个发射方向，试着让它进金箱。"
          : crate ? "木箱已经碎了。换个发射方向，让后发弹珠经过原箱位。"
            : "先瞄准靠近炮口的木箱。";
        break;
      case "crateAndGold":
        steps = [checkpoint("击碎木箱", crate), checkpoint("弹珠进金", gold.length > 0)];
        tip = crate ? "碎箱已经完成。用计分块改一下另一颗球的落点。"
          : gold.length ? "已经进金箱。换个角度，让其中一颗球先经过木箱。"
            : "先观察炮口附近的木箱，再沿球路摆计分块。";
        break;
      case "bothSides": {
        const middle = (bins.length - 1) / 2;
        const left = gold.some(event => event.bin < middle);
        const right = gold.some(event => event.bin > middle);
        steps = [checkpoint("左金箱", left), checkpoint("右金箱", right)];
        tip = left || right ? (left ? "左" : "右") + "金箱已有球。挪动换向闸，给另一颗球留条" + (left ? "右" : "左") + "路。"
          : "两个金箱都在侧面。让换向闸在球路分开的位置接住其中一颗。";
        break;
      }
      case "pair":
        steps = [checkpoint("双角发球", origins.size >= 2), checkpoint("弹珠进金", gold.length > 0)];
        tip = "双角可以换先后，也能改变落点。试试另一个发射方向。";
        break;
      case "shared": {
        const left = hitOrigins.has(0);
        const right = hitOrigins.has(1);
        steps = [checkpoint("左球撞中", left, "left"), checkpoint("右球撞中", right, "right")];
        if (left && right && !shared) steps.push(checkpoint("撞中同一机关", false));
        tip = left === right ? "找找两颗球都经过的位置。" : (left ? "右球还没撞中。" : "左球还没撞中。") + "把机关挪近它的球路。";
        break;
      }
      case "finale":
        steps = [checkpoint("共用机关", shared), checkpoint("左口进金", goldOrigins.has(0)), checkpoint("右口进金", goldOrigins.has(1))];
        tip = shared ? "两边已经撞过同一个机关。接下来调" + (goldOrigins.has(0) ? "右角" : goldOrigins.has(1) ? "左角" : "两边") + "弹珠的落点。"
          : hitOrigins.size === 2 ? "两边都碰过机关。把机关摆在两条球路交会的点位。"
            : "看看两条球路在哪里交会，把计分块挪到那里。";
        break;
      case "firstBeat":
      case "beatPhrase":
      case "resonance":
      case "beatFinale": {
        const chimes = events.filter(event => event.kind === "chime");
        const echoes = events.filter(event => event.kind === "encore");
        const phrase = chimes.some(hit => chimes.some(other => other.ballId === hit.ballId && other.slot !== hit.slot));
        const duet = echoes.filter(hit => {
          const a = launches.get(hit.ballId)?.mouth;
          const b = launches.get(hit.partner)?.mouth;
          return a != null && b != null && a !== b;
        });
        const ending = duet.some(hit => gold.some(arrival => arrival.tick > hit.tick &&
          (arrival.ballId === hit.ballId || arrival.ballId === hit.partner)));
        if (level.goal === "firstBeat") {
          steps = [checkpoint("打响节拍钮", !!chimes.length)];
          tip = "沿着上一次的球路找个钉位，把节拍钮装到球经过的地方。";
        } else if (level.goal === "beatPhrase") {
          steps = [checkpoint("先响一拍", !!chimes.length), checkpoint("同球两拍", phrase)];
          tip = "让球撞到第一拍后，沿球路接到第二个钮上。";
        } else if (level.goal === "resonance") {
          steps = [checkpoint("先响一拍", !!chimes.length), checkpoint("双球共鸣", !!echoes.length)];
          tip = "两次碰撞要相隔不到一秒。试着把拍点往出球口挪。";
        } else {
          steps = [checkpoint("双角共鸣", !!duet.length), checkpoint("参与球进金", ending)];
          tip = duet.length ? "左右已经合拍了，试着改一个钮的点位，让参与的球进金箱。"
            : "把钮放到左右两条球路交会的位置，让两边很快相继撞响。";
        }
        break;
      }
      default:
        throw new RangeError("Unknown campaign goal " + level.goal);
    }
    const clear = steps.every(step => step.done);
    return { steps, clear, tip: clear ? "" : tip, score: drop?.score ?? 0, chain, gold: gold.length, crate, passed, crossing };
  }

  const saveKey = "marble-playground-campaign-v1";
  const today = (date = new Date()) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
  const fresh = () => ({ coins: 0, cleared: {}, medals: {}, ads: {}, adDay: "", adCount: 0, owned: {}, equipped: {} });

  function load(storage) {
    try { return { ...fresh(), ...JSON.parse(storage.getItem(saveKey)) }; }
    catch { return fresh(); }
  }

  const canInstall = (level, layout) => !!level.part &&
    Object.values(layout).filter(part => part === level.part).length < (level.stock ?? 1);
  const chapterFor = level => chapters.find(chapter => chapter.id === (level.chapter ?? level.map));
  const night = levels.filter(level => level.chapter === "night");
  const isOpen = (game, level) => level.id === 1 || level === night[0] || !!game.cleared[level.id - 1];
  const nightNext = game => night.find(level => !game.cleared[level.id]) ?? night[0];

  function next(game) {
    return levels.find(level => !game.cleared[level.id]) ?? levels.at(-1);
  }

  function settle(game, level, result) {
    if (!result.clear) return { base: 0, medal: 0 };
    const base = game.cleared[level.id] ? 0 : 20;
    const medal = result.score >= level.medal && !game.medals[level.id] ? 10 : 0;
    game.cleared[level.id] = true;
    if (medal) game.medals[level.id] = true;
    game.coins += base + medal;
    return { base, medal };
  }

  function adsLeft(game, day = today()) {
    return game.adDay === day ? Math.max(0, 3 - game.adCount) : 3;
  }

  function canDouble(game, level, day = today()) {
    return level.id >= 6 && game.cleared[level.id] && !game.ads[level.id] && adsLeft(game, day) > 0;
  }

  function double(game, level, day = today()) {
    if (!canDouble(game, level, day)) return false;
    game.adCount = 4 - adsLeft(game, day);
    game.adDay = day;
    game.ads[level.id] = true;
    game.coins += 20;
    return true;
  }

  function equip(game, item) {
    if (!game.owned[item.id]) return false;
    if (game.equipped[item.slot] === item.id) delete game.equipped[item.slot];
    else game.equipped[item.slot] = item.id;
    return true;
  }

  function redeem(game, item) {
    if (game.owned[item.id] || game.coins < (item.coins ?? 0)) return false;
    game.coins -= item.coins ?? 0;
    game.owned[item.id] = true;
    game.equipped[item.slot] = item.id;
    return true;
  }

  return { chapters, levels, cosmetics, boardFor, options, judge, canInstall, chapterFor, isOpen, nightNext, saveKey, load, next, settle, adsLeft, canDouble, double, equip, redeem };
})();

if (typeof module !== "undefined") module.exports = MarbleCampaign;
