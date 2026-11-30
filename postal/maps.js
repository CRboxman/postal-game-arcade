"use strict";

const ParcelMaps = (() => {
  const W = 560;
  const H = 650;
  const center = W / 2;
  const trayTop = 587;
  const drainY = 632;
  const starter = 0;
  const guide = { x: center - 6, y: 54, r: 7 };
  const pegRows = [
    [115, [185, 235]], [175, [153, 210, 267]], [232, [110, 157, 210, 263, 310]],
    [290, [73, 117, 162, 210, 258, 303, 347]],
    [357, [59, 96, 133, 170, 210, 250, 287, 324, 361]],
    [417, [19, 59, 102, 145, 188, 232, 275, 318, 361, 401]],
    [477, [-13, 32, 76, 120, 165, 210, 255, 300, 344, 388, 433]],
    [548, [-39, 5, 51, 96, 142, 187, 233, 278, 324, 369, 415, 459]]
  ];

  const obstacles = {
    bumper: { name: "弹跳钮", detail: "碰到就向上弹", color: "#a28be5", icon: "↟", r: 13 },
    vane: { name: "分流舵", detail: "沿箭头横向推球", color: "#53c5b8", icon: "›", r: 12 },
    brake: { name: "缓速垫", detail: "减速后向下落", color: "#78b7ed", icon: "≋", r: 13 },
    stamp: { name: "金星钉", detail: "每颗球首次触发 +3", color: "#f0b948", icon: "✦", r: 12 },
    crate: { name: "脆木箱", detail: "每投复位，撞碎得 8 分，后面的球可以穿过", color: "#efa266", icon: "▧", r: 19 }
  };

  const templates = {
    sorting: {
      title: "软糖坡", detail: "从坡顶滚下，中央金箱最值钱", icon: "△",
      badge: { name: "黄金三连", detail: "累计三颗进入中央金箱", goal: 3, kind: "gold" },
      rails: [[50, 49], [538, 263], [H, 263]],
      rowSpacing: [74, 74, 74, 74, 74, 61, 57, 53],
      pegShift: [0, 0, 0, 0, 0, 0, 0, 0],
      yShift: [0, 0, 0, 0, 0, 0, 0, 0],
      pool: ["bumper", "vane", "brake", "stamp"], count: 3,
      bins: [3, 5, 9, 5, 3], launches: [2, 2, 3], targets: [108, 230, 405],
      palette: { body: ["#fff3d9", "#edcc98"], outside: ["#cce1cc", "#92b9aa"], rail: "#71a497", tray: "#295e53" }
    },
    bypass: {
      title: "左右小径", detail: "棋盘越滚越宽，两侧是金箱", icon: "⋮",
      badge: { name: "双线齐发", detail: "左右金箱都至少进一颗", goal: 2, kind: "distinct" },
      rails: [[50, 54], [174, 96], [254, 165], [370, 199], [494, 249], [552, 263], [H, 263]],
      rowSpacing: [74, 67, 58, 66, 72, 65, 55, 56],
      pegShift: [0, -8, 13, -10, 16, -14, 8, 0],
      yShift: [0, -4, 8, 13, 0, 10, -5, 0],
      pool: ["vane", "vane", "brake", "stamp", "bumper"], count: 4,
      bins: [9, 4, 6, 4, 9], launches: [2, 3, 3], targets: [103, 265, 435],
      palette: { body: ["#eaf5fc", "#a9d6de"], outside: ["#d9ebee", "#7ea5b6"], rail: "#80b6c6", tray: "#264e67" }
    },
    returns: {
      title: "回弹峡谷", detail: "中段变窄，弹回去还能多撞几下", icon: "↟",
      badge: { name: "同批双金", detail: "同一投让两颗球进入金箱", goal: 2, kind: "batch" },
      rails: [[50, 57], [230, 168], [315, 202], [417, 175], [521, 255], [552, 263], [H, 263]],
      rowSpacing: [74, 71, 73, 73, 71, 53, 50, 55],
      pegShift: [0, 5, -16, 12, -7, 8, -15, 0],
      yShift: [0, 5, 11, -6, 6, 12, 1, 0],
      pool: ["bumper", "bumper", "brake", "stamp", "vane"], count: 5,
      bins: [4, 10, 5, 10, 4], launches: [3, 3, 3], targets: [165, 338, 503],
      palette: { body: ["#f8eafb", "#d6bbeb"], outside: ["#efe2f5", "#af93c5"], rail: "#af9ac5", tray: "#60437d" }
    },
    duet: {
      title: "双角乐园", detail: "左右角轮流发球，在沙漏腰相遇", icon: "⋈",
      badge: { name: "两边都中", detail: "两个边角金箱都至少进一颗", goal: 2, kind: "distinct" },
      rails: [[34, 256, 0], [132, 238, 0], [244, 183, 0], [340, 142, 0], [455, 207, 0], [565, 256, 0], [H, 256, 0]],
      launchers: [{ x: 78, y: 53, vx: 238, vy: 94, kind: "chute" }, { x: 482, y: 53, vx: -238, vy: 94, kind: "chute" }],
      launchHint: "双角交替出球。偏右时，右角先发。",
      crates: [[164, 151], [396, 151]],
      rowSpacing: [82, 92, 83, 72, 59, 62, 66, 60],
      pegShift: [0, 14, -11, 0, 14, -15, 5, 0],
      yShift: [0, -7, 0, -8, 6, 12, 0, 0],
      pool: ["bumper", "vane", "stamp", "brake"], count: 4,
      bins: [12, 5, 8, 5, 12], launches: [2, 3, 3], targets: [110, 238, 386],
      palette: { body: ["#ffe7e9", "#efb0b8"], outside: ["#ffe8d8", "#eea8a7"], rail: "#d984a4", tray: "#8e426f", launch: "#d24884" }
    },
    swerve: {
      title: "弯弯滑道", detail: "斜着出球，顺着 S 弯滑到底", icon: "∿",
      badge: { name: "弯道金球", detail: "累计三颗球进中央金箱", goal: 3, kind: "gold" },
      rails: [[35, 163, -87], [138, 164, -87], [294, 168, 89], [411, 151, 90], [542, 239, -9], [572, 256, 0], [H, 256, 0]],
      launchers: [{ x: 299, y: 66, vx: -263, vy: 82, kind: "chute" }],
      launchHint: "沿斜坡出球，改方向能改变入弯角度。",
      crates: [[256, 97]],
      rowSpacing: [80, 78, 69, 68, 70, 62, 61, 60],
      pegShift: [-5, 18, -18, 16, 0, -12, 8, 6],
      yShift: [0, 1, 3, -9, 9, -5, 8, 0],
      pool: ["vane", "bumper", "brake", "stamp"], count: 4,
      bins: [4, 7, 13, 7, 4], launches: [2, 3, 3], targets: [104, 237, 382],
      palette: { body: ["#e7ecff", "#b4b8ea"], outside: ["#dfe7ff", "#a7a9df"], rail: "#9393d5", tray: "#4c488a", launch: "#6055bf" }
    },
    popper: {
      title: "弹炮派对", detail: "玩具炮抛出大弧线，试着撞碎木箱", icon: "✦",
      badge: { name: "一投双金", detail: "同一投让两颗球进入金箱", goal: 2, kind: "batch" },
      rails: [[36, 91, -20], [109, 158, -22], [217, 244, -4], [330, 253, 0], [455, 220, 1], [565, 256, 0], [H, 256, 0]],
      launchers: [{ x: 74, y: 237, vx: 411, vy: -328, kind: "cannon" }],
      launchHint: "偏右的抛物线更长，偏左则更短。",
      crates: [[141, 190], [460, 255]],
      openingPairs: [[15, 28], [15, 16], [21, 22], [10, 29], [10, 21], [28, 29], [29, 28], [28, 15], [22, 21], [11, 15]],
      rowSpacing: [76, 83, 81, 90, 82, 71, 60, 59],
      pegShift: [14, -15, 4, -6, 19, 0, -17, 8],
      yShift: [0, -3, 12, 9, 18, 2, 4, 0],
      pool: ["bumper", "brake", "stamp", "vane"], count: 4,
      bins: [5, 12, 7, 12, 5], launches: [2, 3, 3], targets: [95, 218, 352],
      palette: { body: ["#fff4c6", "#efc982"], outside: ["#fff0cb", "#eecd9b"], rail: "#e5aa67", tray: "#87552d", launch: "#db664b" }
    }
  };

  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function railValue(y, rails, column) {
    for (let i = 1; i < rails.length; i++) {
      if (y > rails[i][0]) continue;
      const y0 = rails[i - 1][0];
      const y1 = rails[i][0];
      const start = rails[i - 1][column];
      return start + Math.max(0, (y - y0) / (y1 - y0)) * (rails[i][column] - start);
    }
    return rails.at(-1)[column];
  }

  function railCenterAt(y, rails) {
    return rails[0].length === 2 ? center : center + railValue(y, rails, 2);
  }

  function railAt(y, rails = templates.sorting.rails) {
    return railCenterAt(y, rails) - railValue(y, rails, 1);
  }

  function resolve(id = "sorting", seed = 17) {
    const spec = templates[id];
    if (!spec) throw new RangeError("Unknown playable map " + id);
    const slots = Array.from({ length: 8 }, (_, row) => Array.from({ length: row + 1 }, (_, column) => {
      const y = 86 + 60 * row + spec.yShift[row];
      const mid = railCenterAt(y, spec.rails);
      const width = Math.min(spec.rowSpacing[row] * row / 2, mid - railAt(y, spec.rails) - 36);
      const x = row ? mid + (column / row * 2 - 1) * width : mid;
      return { x, y, row, column };
    })).flat();
    const crates = (spec.crates ?? []).map(([x, y]) => ({ x, y, r: obstacles.crate.r, type: "crate" }));
    const pins = pegRows.flatMap(([height, positions], row) => {
      const y = height + spec.yShift[row];
      const mid = railCenterAt(y, spec.rails);
      const edge = railAt(y, spec.rails) + 9;
      return positions.map(x => x + mid - 210 + spec.pegShift[row])
        .filter(x => x >= edge && x <= 2 * mid - edge)
        .filter(x => crates.every(crate => Math.hypot(x - crate.x, y - crate.y) > crate.r + 14))
        .map(x => ({ x, y, r: 7.5, row, type: "peg" }));
    });
    const next = random(seed ^ Math.imul(Object.keys(templates).indexOf(id) + 1, 0x9e3779b1));
    const candidates = pins.filter(pin => pin.row >= 2 && pin.row <= 7 &&
      slots.every(slot => Math.hypot(slot.x - pin.x, slot.y - pin.y) >= 37));
    const order = candidates.map(pin => ({ pin, priority: next() })).sort((a, b) => a.priority - b.priority);
    const rows = new Set();
    const selected = [];
    for (const { pin } of order) {
      if (rows.has(pin.row)) continue;
      selected.push(pin);
      rows.add(pin.row);
    }
    for (const { pin } of order) if (!selected.includes(pin)) selected.push(pin);
    const fixedTypes = [...new Set(spec.pool)].map(type => ({ type, priority: next() }))
      .sort((a, b) => a.priority - b.priority).map(({ type }) => type);
    selected.slice(0, spec.count).forEach((pin, index) => {
      const type = fixedTypes[index] ?? spec.pool[Math.floor(next() * spec.pool.length)];
      Object.assign(pin, { type, r: obstacles[type].r, direction: next() < .5 ? -1 : 1 });
    });
    // The divider mouth lies inside the final fixed-width section of every template.
    const left = railAt(trayTop, spec.rails);
    const width = 2 * (railCenterAt(trayTop, spec.rails) - left) / spec.bins.length;
    const bins = spec.bins.map((points, index) => ({ points, x: left + width * index, width }));
    return { id, seed, ...spec, slots, pins: [...pins, ...crates], bins, count: spec.count + crates.length, key: id + ":" + seed };
  }

  function nodeBoard(id, seed, mirrorLauncher = false) {
    const map = resolve(id, seed);
    const launchers = mirrorLauncher
      ? map.launchers.map(mouth => ({ ...mouth, x: W - mouth.x, vx: -mouth.vx }))
      : map.launchers;
    const pitch = 55;
    const radius = 16;
    const crates = map.pins.filter(pin => pin.type === "crate");
    const pins = pegRows.flatMap(([height], row) => {
      const y = height + map.yShift[row];
      const mid = railCenterAt(y, map.rails);
      const edge = railAt(y, map.rails) + 19;
      const phase = row % 2 ? .5 : 0;
      return Array.from({ length: 13 }, (_, index) => {
        const column = index - 6;
        return { x: mid + (column + phase) * pitch, y, row, column, type: "peg", r: 7.5 };
      }).filter(pin => pin.x >= edge && pin.x <= 2 * mid - edge &&
        crates.every(crate => Math.hypot(pin.x - crate.x, pin.y - crate.y) >= 46) &&
        (launchers ?? []).every(mouth => Math.hypot(pin.x - mouth.x, pin.y - mouth.y) >= 30));
    });
    const rng = random(seed ^ 0x47bc3f25);
    const order = pins.filter(pin => pin.row >= 2 && pin.row <= 7).map(pin => [pin, rng()]);
    const occupiedRows = new Set();
    const terrain = [];
    for (const [pin] of order.sort((a, b) => a[1] - b[1])) {
      if (occupiedRows.has(pin.row)) continue;
      occupiedRows.add(pin.row);
      terrain.push(pin);
    }
    [...new Set(map.pool)].slice(0, map.count - crates.length).forEach((type, i) => {
      const pin = terrain[i];
      Object.assign(pin, { type, r: obstacles[type].r, direction: pin.x < center ? 1 : -1 });
    });
    // Slot zero is reserved by the existing game. Each other slot is a reference to a real peg.
    const slots = [map.slots[0]];
    pins.forEach((pin, node) => {
      const wallGap = pin.x - railAt(pin.y, map.rails);
      const farGap = 2 * railCenterAt(pin.y, map.rails) - railAt(pin.y, map.rails) - pin.x;
      if (pin.type !== "peg" || Math.min(wallGap, farGap) < 35 ||
          crates.some(crate => Math.hypot(pin.x - crate.x, pin.y - crate.y) < 56)) return;
      slots.push({ x: pin.x, y: pin.y, row: pin.row, column: pin.column, node });
    });
    return {
      ...map, pins: [...pins, ...crates], slots, launchers, nodeRadius: radius,
      key: map.key + (mirrorLauncher ? ":right:nodes" : ":nodes")
    };
  }

  function waveBoard(id, seed, wave = 0) {
    const map = resolve(id, seed);
    if (!wave) return map;
    let moved = [];
    let movedFrom = null;
    for (let turn = 1; turn <= wave; turn++) {
      moved = [];
      movedFrom = null;
      const rng = random(seed ^ Math.imul(turn, 0x7f4a7c15));
      const pegOrder = map.pins.map((pin, index) => ({ pin, index, rank: rng() }));
      const sources = pegOrder.filter(({ pin }) => pin.type !== "peg" && pin.type !== "crate").sort((a, b) => a.rank - b.rank);
      const targets = pegOrder.filter(({ pin }) => pin.type === "peg" && pin.row >= 2 && pin.row <= 7).sort((a, b) => a.rank - b.rank);
      for (const { pin: obstacle, index: from } of sources) {
        const target = targets.find(({ pin }) => {
          if (Math.hypot(pin.x - obstacle.x, pin.y - obstacle.y) < 66) return false;
          if (map.slots.some(slot => Math.hypot(slot.x - pin.x, slot.y - pin.y) < 37)) return false;
          const left = railAt(pin.y, map.rails);
          const right = 2 * railCenterAt(pin.y, map.rails) - left;
          if (Math.min(pin.x - left, right - pin.x) < obstacle.r + 8) return false;
          return map.pins.every(other => other.type === "peg" || other === obstacle
            || Math.hypot(other.x - pin.x, other.y - pin.y) >= obstacle.r + other.r + 8);
        });
        if (!target) continue;
        const { type, r, direction, ...origin } = obstacle;
        map.pins[from] = { ...origin, type: "peg", r: 7.5 };
        map.pins[target.index] = { ...target.pin, type, r, direction };
        moved = [target.index];
        movedFrom = origin;
        break;
      }
    }
    return { ...map, key: map.key + ":wave:" + wave, moved, movedFrom };
  }

  return { W, H, center, trayTop, drainY, starter, guide, obstacles, templates, resolve, nodeBoard, waveBoard, railAt, railCenterAt, random };
})();

if (typeof module !== "undefined") module.exports = ParcelMaps;
