"use strict";

const ParcelOrders = (() => {
  const physics = typeof module === "undefined" ? ParcelPhysics : require("./physics.js");
  const throwsPerOrder = 2;
  const upgrades = {
    return: { name: "底部回送", detail: "每投首颗出界球弹回", color: "#c7aff6", icon: "↟" },
    bonus: { name: "造球奖励", detail: "每造出一颗球 +2", color: "#f7c969", icon: "+2" }
  };
  const specialties = {
    reflow: { name: "回弹接力", detail: "弹回去再撞一件机关，多得 5 分", metric: "回弹接力", goal: 3, color: "#d4c2ff", icon: "↟",
      parts: ["coil", "spring", "points"] },
    airmail: { name: "双发邮签", detail: "每投第一个发球筒吐两颗邮签球", metric: "邮签入袋", goal: 3, color: "#9ad9f5", icon: "✉",
      parts: ["spawn", "bag", "split"] },
    sealed: { name: "进箱加分", detail: "盖章的球进箱后再得 10 分", metric: "签收入箱", goal: 2, color: "#f7bbd9", icon: "▤",
      parts: ["label", "manifest", "switcher"] }
  };
  const kits = {
    rebound: {
      name: "回弹加分", detail: "弹回上方，再得分", parts: ["points", "spring"],
      pairs: [[8, 7], [7, 8], [4, 12], [1, 8], [2, 7]]
    },
    storage: {
      name: "造球储分", detail: "存住邮签，每投得分", parts: ["spawn", "bag"],
      pairs: [[4, 12], [2, 8], [1, 7], [4, 17], [8, 12]]
    },
    inspection: {
      name: "贴签验件", detail: "同球先贴签，再验件", parts: ["label", "scan"],
      pairs: [[1, 7], [2, 8], [4, 12], [4, 7], [7, 12], [8, 13], [7, 15], [12, 19]]
    },
    steering: {
      name: "换向撞分", detail: "把球拨向侧边计分块", parts: ["switcher", "points"],
      pairs: [[1, 4], [2, 4], [4, 3], [7, 8], [8, 7], [12, 11], [12, 13], [7, 11]]
    }
  };

  function rankOpeningPairs(kit, seed, map) {
    const initialSeed = physics.shotSeed(seed, 0);
    const pairs = map?.openingPairs ? [...kit.pairs, ...map.openingPairs] : kit.pairs;
    return pairs.map(pair => {
      const layout = Object.fromEntries(kit.parts.map((part, i) => [pair[i], part]));
      const shot = physics.simulate({ seed: initialSeed, layout, map, count: map?.launches[0] ?? 1 });
      const chain = shot.bestChain.length;
      return { pair, linked: chain > 1, hit: chain > 0, score: shot.score };
    }).sort((a, b) => Number(b.linked) - Number(a.linked) || Number(b.hit) - Number(a.hit)
      || (map?.openingPairs ? b.score - a.score : 0))
      .map(({ pair }) => pair);
  }

  function openingSlots(kit, part, layout, pairs = kit.pairs) {
    const index = kit.parts.indexOf(part);
    if (index < 0) return [];
    const other = 1 - index;
    const partner = Object.keys(layout).find(key => layout[key] === kit.parts[other]);
    return [...new Set(pairs.filter(pair => partner === undefined || pair[other] === Number(partner))
      .map(pair => pair[index]))];
  }

  function market({ seed, totalShots, stage, layout, specialty, active = [], openingShop = false }, redraw = 0) {
    const next = physics.random(physics.shotSeed(seed, totalShots + redraw * 41));
    const installed = Object.values(layout);
    const owns = type => installed.includes(type);
    const pool = ["points", "spring", "spawn"];
    if (owns("spawn")) pool.push("bag");
    if (stage >= 1) pool.push("split", "amplify", "whale", "switcher", "coil");
    if (stage >= 1 && (owns("spawn") || owns("label"))) pool.push("manifest");
    if (stage >= 1) pool.push("label");
    if (owns("label")) pool.push("scan");

    // Keep a missing partner available while there is still time to use it.
    const missing = [];
    if (owns("spawn") && !owns("bag")) missing.push("bag");
    if (owns("label") && !owns("scan")) missing.push("scan");
    const focus = specialties[specialty];
    if (openingShop && !redraw && focus) return [...focus.parts];
    const specific = openingShop && !redraw ? ["split"] : [];
    if (focus && stage >= 1) {
      const affinity = focus.parts.find((type, index) => !owns(type) && (index < 2 || !redraw));
      if (affinity && !missing.includes(affinity)) missing.push(affinity);
    }
    const usable = ["points", "spring", "spawn"];
    const first = usable[Math.floor(next() * usable.length)];
    const shuffled = pool.map(type => [next(), type]).sort(([a], [b]) => a - b).map(([, type]) => type);
    const showUpgrade = stage === 2 && !active.length;
    const capacity = showUpgrade ? 2 : 3;
    const offers = [...new Set([...missing, first, ...specific, ...shuffled])].slice(0, capacity);
    if (showUpgrade) offers.push(owns("spawn") || owns("split") ? "bonus" : "return");
    return offers;
  }

  function badgeProgress(map, history) {
    const best = Math.max(...map.bins.map(bin => bin.points));
    const deliveries = history.map(shot => shot.drains.filter(drain => drain.points === best));
    const { kind, goal } = map.badge;
    const value = kind === "gold" ? deliveries.flat().length
      : kind === "distinct" ? new Set(deliveries.flatMap(batch => batch.map(drain => drain.bin))).size
        : Math.max(0, ...deliveries.map(batch => batch.length));
    return Math.min(goal, value);
  }

  function afterThrow({ stage, thrown, score, goals, challengeMet = true }) {
    const final = stage === goals.length - 1;
    const success = score >= goals[stage] && (!final || challengeMet);
    if (success) {
      return final ? thrown < throwsPerOrder ? "delivery" : "won" : "next";
    }
    return thrown >= throwsPerOrder ? "failed" : "build";
  }

  return { throwsPerOrder, upgrades, kits, specialties, rankOpeningPairs, openingSlots, market, badgeProgress, afterThrow };
})();

if (typeof module !== "undefined") module.exports = ParcelOrders;
