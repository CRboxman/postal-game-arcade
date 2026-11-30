"use strict";

const PostalDispatch = (() => {
  function ledger() { return { hits: new Map(), delivered: new Set(), total: 0 }; }

  function record(book, event) {
    const id = event.ballId;
    if (id == null || book.delivered.has(id)) return 0;
    if (event.kind === "drain") {
      book.delivered.add(id);
      const stamps = book.hits.get(id) ?? 0;
      book.hits.delete(id);
      book.total += stamps;
      return stamps;
    }
    if ((event.pin != null || event.slot != null) && event.kind !== "cratePass") {
      book.hits.set(id, (book.hits.get(id) ?? 0) + 1);
      if (event.kind === "split" && event.childIds?.length) {
        book.hits.set(event.childIds[0], book.hits.get(id));
        book.hits.delete(id);
      }
    }
    return 0;
  }

  function rewardFor(stamps) {
    return Number.isSafeInteger(stamps) && stamps > 0 ? Math.min(8, Math.ceil(stamps / 10)) : 0;
  }

  if (typeof document === "undefined") return { ledger, record, rewardFor };

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const images = {};
  for (const name of ["postal-stamp", "envelope-closed", "envelope-open", "reward-coin"]) {
    images[name] = new Image();
    images[name].src = "postal/" + name + ".webp";
  }

  function picture(ctx, name, x, y, w, h, angle = 0) {
    const source = images[name];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (source.naturalWidth) ctx.drawImage(source, -w / 2, -h / 2, w, h);
    else {
      ctx.fillStyle = name === "reward-coin" ? "#efbe52" : "#fff0ca";
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function paintCount(ctx, x, y, stamps) {
    ctx.save();
    ctx.globalAlpha = .84;
    picture(ctx, "postal-stamp", x, y, 12, 12);
    ctx.font = "800 11px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff2d8";
    ctx.fillStyle = "#302b53";
    ctx.strokeText(String(stamps), x + 7, y);
    ctx.fillText(String(stamps), x + 7, y);
    ctx.restore();
  }

  const displays = [];
  let display = "progress";
  try { if (localStorage.getItem("parcel-score-display") === "number") display = "number"; } catch {}

  function stampPose(item, now, width, height) {
    const progress = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - item.born) / 380));
    return {
      progress,
      x: (item.from + (item.to - item.from) * progress) * width,
      y: -7 + (height * item.layer + 7) * (1 - Math.cos(progress * Math.PI / 2)),
      size: item.size, angle: item.angle + (1 - progress) * .4
    };
  }

  function surface(root, sourceCanvas) {
    const hud = root.querySelector(".postal-flight-hud");
    const stage = hud.querySelector(".postal-progress-stage");
    const button = hud.querySelector(".postal-display-switch");
    const meter = hud.querySelector(".postal-score-meter");
    const fill = meter.firstElementChild;
    const readout = hud.querySelector(".postal-score-readout");
    const goalTitle = hud.querySelector(".postal-goal-title");
    const queue = root.querySelector(".postal-launch-pipe");
    const bulbs = queue.querySelector(".postal-queue-balls");
    const tray = root.querySelector(".postal-mail-tray");
    const count = tray.querySelector(".postal-mail-total");
    const canvas = tray.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const pieces = [];
    let total = 0;
    let serial = 0;
    let raf = 0;
    let shownCount = -1;
    let lastScore = -1;
    let lastGoal = -1;
    const wave = root.querySelector(".postal-wave-label");
    const setDisplay = () => {
      stage.dataset.display = display;
      button.textContent = display === "number" ? "图示" : "数字";
      button.setAttribute("aria-label", display === "number" ? "改用图形进度" : "改用数字分数");
    };
    button.addEventListener("click", () => {
      display = display === "progress" ? "number" : "progress";
      try { localStorage.setItem("parcel-score-display", display); } catch {}
      displays.forEach(sync => sync());
    });
    displays.push(setDisplay);
    setDisplay();

    function score(value, goal) {
      if (value === lastScore && goal === lastGoal) return;
      lastScore = value;
      lastGoal = goal;
      meter.setAttribute("aria-valuemax", goal);
      meter.setAttribute("aria-valuenow", Math.min(goal, value));
      meter.setAttribute("aria-valuetext", value + " / " + goal + " 分");
      fill.style.width = Math.min(100, 100 * value / goal) + "%";
      readout.textContent = value + " / " + goal;
      stage.dataset.reached = String(value >= goal);
      goalTitle.textContent = value >= goal ? "已达标" : "投递目标";
    }

    function pending(value, label = "") {
      if (shownCount !== value) {
        shownCount = value;
        while (bulbs.children.length > value) bulbs.firstElementChild.remove();
        while (bulbs.children.length < value) bulbs.append(document.createElement("i"));
        queue.setAttribute("aria-label", "发球槽，剩余 " + value + " 颗");
        queue.querySelector(".postal-pipe-empty").hidden = value !== 0;
      }
      if (wave.textContent !== label) wave.textContent = label;
    }

    function render(now = performance.now()) {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(devicePixelRatio || 1, 1.75);
      const w = Math.round(width * dpr), h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      let busy = false;
      for (const [index, item] of pieces.entries()) {
        const stamp = stampPose(item, now, width, height);
        if (stamp.progress < 1) busy = true;
        if (now < item.born && !reduced.matches) continue;
        ctx.globalAlpha = stamp.progress < 1 || index >= pieces.length - 14 ? 1 : index >= pieces.length - 29 ? .58 : .34;
        picture(ctx, "postal-stamp", stamp.x, stamp.y, stamp.size, stamp.size, stamp.angle);
      }
      ctx.globalAlpha = 1;
      if (busy && !raf) raf = requestAnimationFrame(time => { raf = 0; render(time); });
    }

    function addPieces(x, amount, animate) {
      const now = performance.now();
      for (let i = 0; i < amount; i++) {
        const j = ++serial;
        const jitter = ((j * 37 % 101) / 101 - .5) * .48;
        pieces.push({
          born: animate ? now + i * 14 : now - 500,
          from: x, to: Math.max(.04, Math.min(.96, x + jitter)),
          layer: .37 + (j * 23 % 43) / 100,
          size: 13 + j % 6, angle: ((j * 19 % 31) - 15) / 23
        });
      }
      // The receipt counts every stamp. The tray only needs a bounded set of visible papers.
      if (pieces.length > 44) pieces.splice(0, pieces.length - 44);
      count.textContent = total;
      render();
    }

    function drop(event, amount, boardWidth) {
      if (!amount) return;
      const source = sourceCanvas.getBoundingClientRect();
      const target = canvas.getBoundingClientRect();
      const worldX = source.left + source.width * event.x / boardWidth;
      const x = Math.max(.04, Math.min(.96, (worldX - target.left) / Math.max(1, target.width)));
      total += amount;
      addPieces(x, Math.min(amount, 28), true);
    }

    function reset(saved = 0) {
      cancelAnimationFrame(raf);
      raf = 0;
      total = saved;
      serial = 0;
      pieces.length = 0;
      addPieces(.5, Math.min(saved, 32), false);
    }
    function snapshot() {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      const now = performance.now();
      return pieces.filter(item => reduced.matches || item.born <= now).map(item => {
        const stamp = stampPose(item, now, width, height);
        return { ...stamp, x: left + stamp.x, y: top + stamp.y };
      });
    }

    new ResizeObserver(() => render()).observe(canvas);
    const openMail = (stamps, key, payable, done) => unpack(stamps, key, payable, done, { root, canvas, snapshot });
    return { score, pending, drop, reset, openMail };
  }

  const reveal = document.getElementById("postal-unpack");
  const unpackCanvas = reveal.querySelector("canvas");
  const unpackCtx = unpackCanvas.getContext("2d");
  const status = reveal.querySelector(".postal-unpack-reward");
  const coinCount = reveal.querySelector("#postal-unpack-coins");
  const coinLabel = reveal.querySelector(".postal-unpack-coin-label");
  const continueButton = reveal.querySelector("#postal-unpack-continue");
  let active = null;

  function finish() {
    if (!active) return;
    const { frame, done, source } = active;
    active = null;
    source.canvas.style.removeProperty("visibility");
    cancelAnimationFrame(frame);
    reveal.close();
    done();
  }
  continueButton.addEventListener("click", finish);
  reveal.addEventListener("cancel", event => { event.preventDefault(); finish(); });

  function setPhase(phase) {
    if (reveal.dataset.phase !== phase) reveal.dataset.phase = phase;
  }

  function measureEffect() {
    const bounds = unpackCanvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    unpackCanvas.width = Math.round(bounds.width * dpr);
    unpackCanvas.height = Math.round(bounds.height * dpr);
    unpackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return bounds;
  }

  const halo = document.createElement("canvas");
  halo.width = halo.height = 80;
  const haloArt = halo.getContext("2d");
  const haloLight = haloArt.createRadialGradient(40, 40, 1, 40, 40, 40);
  haloLight.addColorStop(0, "#ffeb98ce");
  haloLight.addColorStop(.42, "#ffbc5977");
  haloLight.addColorStop(1, "#ffa64f00");
  haloArt.fillStyle = haloLight;
  haloArt.fillRect(0, 0, 80, 80);

  function lightAt(x, y, diameter, opacity) {
    unpackCtx.globalAlpha = opacity;
    unpackCtx.drawImage(halo, x - diameter / 2, y - diameter / 2, diameter, diameter);
  }

  function burstCoins(field, stamp, count, time) {
    const originY = stamp.burstY - stamp.size / 2;
    return Array.from({ length: count }, (_, index) => {
      const size = 24 + Math.random() * 8;
      const rise = 30 + Math.random() * 76;
      const gravity = (Math.sqrt(rise) + Math.sqrt(field.height - originY + size + rise)) ** 2;
      const drift = (Math.random() - .5) * field.width * .9;
      return {
        originY, size, gravity, impulse: 2 * Math.sqrt(rise * gravity),
        endX: Math.max(8, Math.min(field.width - 8, stamp.burstX + drift)),
        bend: (Math.random() - .5) * field.width * .29,
        delay: index === 0 ? 0 : 9 + Math.random() * 72,
        duration: time * (.76 + Math.random() * .52),
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 4)
      };
    });
  }

  function playStamps(source, total, reward) {
    const motionOff = reduced.matches;
    const fade = motionOff ? 0 : 880;
    const hold = motionOff ? 500 : 420;
    const density = Math.min(1, (total - 1) / 43);
    const interval = 142 - density * 107;
    const riseTime = 580 - density * 142;
    const firstBurst = riseTime + 145;
    const returnTime = 355 - density * 96;
    const coinTime = 775 - density * 252;
    const coinAmount = total <= 8 ? 4 : 3;
    const start = performance.now();
    let field;
    let stamps;
    let lastCount = 0;
    let lastPulse = -Infinity;

    function step(now) {
      const age = now - start;
      if (age < fade) {
        active.frame = requestAnimationFrame(step);
        return;
      }

      if (!stamps) {
        field = measureEffect();
        const middle = Math.max(field.height * .3, Math.min(field.height * .66, innerHeight / 2 - field.top));
        const originals = source.snapshot().sort((a, b) => a.x - b.x || a.y - b.y);
        const trayCenter = originals.reduce((sum, stamp) => sum + stamp.y, 0) / Math.max(1, originals.length);
        stamps = originals.map((stamp, index) => {
          const x = stamp.x - field.left;
          const positioned = {
            ...stamp, x, y: stamp.y - field.top,
            burstX: field.width * .25 + x * .5,
            burstY: middle + (stamp.y - trayCenter) * 1.25,
            openAt: firstBurst + index * interval
          };
          return { ...positioned, coins: motionOff ? [] : burstCoins(field, positioned, coinAmount, coinTime) };
        });
        source.canvas.style.visibility = "hidden";
      }

      const elapsed = age - fade - hold;
      const highlighting = elapsed < 0;
      const ascent = Math.max(0, Math.min(1, elapsed / riseTime));
      const elevation = ascent * ascent * (3 - 2 * ascent);
      const lighting = Math.min(1, (age - fade) / hold);
      const opening = !highlighting && (motionOff || elapsed >= firstBurst);
      setPhase(highlighting ? "highlight" : opening ? "opening" : "lift");
      if (opening && !status.textContent) status.textContent = "邮票开封中…";
      unpackCtx.clearRect(0, 0, field.width, field.height);
      let moving = highlighting;
      let emitted = motionOff && !highlighting ? stamps.length * coinAmount : 0;

      for (const stamp of stamps) {
        const local = elapsed - stamp.openAt;
        const opened = motionOff ? !highlighting : local >= 0;
        const descent = motionOff ? 1 : Math.max(0, Math.min(1, (local - 115) / returnTime));
        const lift = elevation * (1 - descent * descent * (3 - 2 * descent));
        const x = stamp.x + (stamp.burstX - stamp.x) * lift;
        const y = stamp.y + (stamp.burstY - stamp.y) * lift;
        const size = stamp.size * (1 + lift * .15);
        const landed = opened && descent >= 1;
        if (!landed) moving = true;

        lightAt(x, y, size * (2.35 + lift), (.15 + .67 * lighting) * (landed ? .24 : 1));
        unpackCtx.globalAlpha = landed ? .75 : 1;
        picture(unpackCtx, opened ? "envelope-open" : "postal-stamp", x, y,
          size, size * (opened ? .89 : 1), stamp.angle * (1 - lift * .72));
      }

      if (opening && !motionOff) {
        for (const stamp of stamps) {
          const local = elapsed - stamp.openAt;
          if (local < 0) continue;
          const flash = Math.max(0, 1 - local / 120);
          if (flash) lightAt(stamp.burstX, stamp.burstY - stamp.size / 2, 56 + (1 - flash) * 14, flash * .86);

          for (const coin of stamp.coins) {
            const progress = (local - coin.delay) / coin.duration;
            if (progress < 0) {
              moving = true;
              continue;
            }
            emitted++;
            if (progress >= 1) continue;
            moving = true;
            const x = stamp.burstX + (coin.endX - stamp.burstX) * progress + Math.sin(progress * Math.PI) * coin.bend;
            const y = coin.originY - coin.impulse * progress + coin.gravity * progress ** 2;
            const flip = .44 + .56 * Math.abs(Math.cos(coin.angle + progress * coin.spin * 1.8));
            unpackCtx.globalAlpha = 1;
            picture(unpackCtx, "reward-coin", x, y, coin.size * flip, coin.size, coin.angle + progress * coin.spin);
          }
        }
      }

      const available = stamps.length * coinAmount;
      const earned = moving && available ? Math.floor(reward * emitted / available) : reward;
      if (earned !== lastCount) {
        lastCount = earned;
        coinCount.textContent = "×" + earned;
        if (!motionOff && now - lastPulse >= 120) {
          lastPulse = now;
          coinCount.animate([{ transform: "scale(1.16)" }, { transform: "scale(1)" }], { duration: 115, easing: "ease-out" });
        }
      }

      unpackCtx.globalAlpha = 1;
      if (moving) active.frame = requestAnimationFrame(step);
      else {
        setPhase("done");
        status.textContent = active.rewardText;
        continueButton.textContent = "继续";
        continueButton.focus({ preventScroll: true });
      }
    }

    active.frame = requestAnimationFrame(step);
  }

  function unpack(stamps, key, payable, done, source) {
    if (!stamps) { done(); return; }
    if (active) return;
    const detail = { key, stamps, reward: 0 };
    if (payable) window.dispatchEvent(new CustomEvent("postal-mail-award", { detail }));
    unpackCtx.clearRect(0, 0, unpackCanvas.width, unpackCanvas.height);
    reveal.querySelector(".postal-unpack-count").textContent = stamps + " 张邮票";
    status.textContent = "";
    coinCount.textContent = "×0";
    const preview = !payable;
    coinLabel.textContent = preview ? "预览金币" : "获得金币";
    coinCount.setAttribute("aria-label", preview ? "本次预计获得金币" : "本次获得金币");
    continueButton.textContent = "跳过动画";
    const room = source.root.getBoundingClientRect();
    const header = source.root.querySelector("header").getBoundingClientRect();
    const dock = source.root.querySelector("footer").getBoundingClientRect();
    const top = Math.max(0, header.top - 5);
    reveal.style.setProperty("--unpack-top", top + "px");
    reveal.style.setProperty("--unpack-width", room.width + "px");
    reveal.style.setProperty("--unpack-height", Math.min(innerHeight, dock.bottom + 8) - top + "px");
    active = {
      done, source, frame: 0,
      rewardText: detail.reward ? "已存入钱包" : payable ? "邮票已收集" : "试玩展示"
    };
    setPhase("fade");
    reveal.showModal();
    playStamps(source, stamps, preview ? rewardFor(stamps) : detail.reward);
  }

  return { ledger, record, rewardFor, surface, paintCount };
})();

if (typeof module !== "undefined") module.exports = PostalDispatch;
