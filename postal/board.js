"use strict";

function makeFactoryBoard(canvas, onSpriteReady, { postal = false } = {}) {
  const { W, H: fullHeight, center, starter, parts, guide, launchVelocity } = ParcelPhysics;
  const { trayTop: fullTray, drainY: fullDrain, obstacles } = ParcelMaps;
  let ctx = canvas.getContext("2d");
  const backdrop = new Map();
  const sprites = {};
  const spriteSizes = { spawn: 60, relaySpawn: 61, relayCannon: 66, relayHopper: 62, relaySplit: 63 };
  for (const type of Object.keys(parts)) {
    const sprite = new Image();
    sprite.addEventListener("load", onSpriteReady);
    sprite.src = "parts/" + type + ".webp";
    sprites[type] = sprite;
  }

  const nightPlate = new Image();
  nightPlate.addEventListener("load", () => { backdrop.clear(); onSpriteReady?.(); });
  nightPlate.src = "night-stage.webp";

  const postalSurfaces = {};
  if (postal) {
    for (const name of ["oat-paper", "bin-gold", "bin-plum", "duet-board"]) {
      const surface = new Image();
      surface.addEventListener("load", () => { backdrop.clear(); onSpriteReady?.(); });
      surface.src = "postal/" + name + ".webp";
      postalSurfaces[name] = surface;
    }
  }

  function shade(y, height, top, bottom) {
    const blend = ctx.createLinearGradient(0, y, 0, y + height);
    blend.addColorStop(0, top);
    blend.addColorStop(1, bottom);
    return blend;
  }

  function box(x, y, w, h, r, fill, border) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  function dot(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function line(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const position of points.slice(1)) ctx.lineTo(...position);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.stroke();
  }

  function paintDuetBoard(map, art) {
    const H = map.height ?? fullHeight;
    // Coordinates in the text-free board artwork. Align its waist and rails with the playfield.
    const sourceRails = [
      [0, 48, 838], [42, 50, 834], [138, 67, 816], [228, 89, 795],
      [308, 117, 765], [363, 139, 746], [473, 183, 704], [533, 205, 680],
      [559, 208, 676], [593, 196, 689], [675, 148, 737], [779, 100, 787],
      [880, 66, 819], [940, 51, 832], [999, 48, 836], [1023, 54, 829], [1041, 75, 812]
    ];
    const [startY] = map.rails[0];
    const waistY = map.rails[3][0];
    const sourceWaist = 559;
    const lastSourceRow = art.naturalHeight - 1;
    const artMargin = 29;
    const boardMargin = 19;
    let edge = 1;
    for (let y = startY; y < H; y++) {
      const sourceY = y <= waistY ? (y - startY) * sourceWaist / (waistY - startY)
        : sourceWaist + (y - waistY) * (lastSourceRow - sourceWaist) / (H - waistY);
      while (sourceRails[edge][0] < sourceY && edge < sourceRails.length - 1) edge++;
      const [fromY, fromLeft, fromRight] = sourceRails[edge - 1];
      const [toY, toLeft, toRight] = sourceRails[edge];
      const t = (sourceY - fromY) / (toY - fromY);
      const left = fromLeft + (toLeft - fromLeft) * t;
      const right = fromRight + (toRight - fromRight) * t;
      const boardLeft = ParcelMaps.railAt(y, map.rails);
      const boardRight = 2 * ParcelMaps.railCenterAt(y, map.rails) - boardLeft;
      ctx.drawImage(art, left - artMargin, sourceY, right - left + artMargin * 2, 1,
        boardLeft - boardMargin, y, boardRight - boardLeft + boardMargin * 2, 1);
    }
  }

  function background(map, hasGate, idle) {
    const { height: H = fullHeight, trayTop = fullTray, drainY = fullDrain } = map;
    const { palette } = map;
    const edge = y => ParcelMaps.railAt(y, map.rails);
    const farEdge = y => 2 * ParcelMaps.railCenterAt(y, map.rails) - edge(y);
    if (!postal) box(-7, -7, W + 14, H + 14, 0, shade(0, H, ...palette.outside));
    const left = map.rails.map(([y, width, offset = 0]) => [center + offset - width, y]);
    const right = map.rails.map(([y, width, offset = 0]) => [center + offset + width, y]);
    const boardArt = postalSurfaces["duet-board"];
    if (map.id === "duet" && boardArt?.naturalWidth) {
      paintDuetBoard(map, boardArt);
    } else {
      ctx.beginPath();
      ctx.moveTo(...left[0]);
      for (const edge of [...left.slice(1), ...[...right].reverse()]) ctx.lineTo(...edge);
      ctx.closePath();
      ctx.fillStyle = postal ? shade(0, H, "#fff0d8", "#edcca6") : shade(50, H - 50, ...palette.body);
      ctx.fill();
      if (postalSurfaces["oat-paper"]?.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = .52;
        ctx.fillStyle = ctx.createPattern(postalSurfaces["oat-paper"], "repeat");
        ctx.fill();
        ctx.restore();
      }
      if (map.night && nightPlate.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = .71;
        ctx.drawImage(nightPlate, 0, 0, W, H);
        ctx.restore();
      }
      const panelRows = map.launchers ? [] : [133, 222, 318, 414, 511];
      for (const y of panelRows) {
        const x = edge(y) + 7;
        line([[x, y], [W - x, y]], "#543a4a1d", 2);
        line([[x + 2, y + 2], [W - x - 2, y + 2]], "#fff8d463", 1.5);
      }
      for (let y = 68; y < trayTop; y += 18) {
        const first = edge(y) + 14;
        const last = farEdge(y) - 14;
        for (let x = 40; x <= W - 40; x += 17) {
          if (x > first && x < last) {
            dot(x, y, 1, postal ? "#9b6a4e43" : "#9973934d");
            if (postal) dot(x - .25, y + .55, .65, "#fff9e4ae");
          }
        }
      }
      for (const rail of [left, right]) {
        if (postal) {
          line(rail.map(([x, y]) => [x + 3, y + 3]), "#291b18aa", 29);
          line(rail, "#74371f", 27);
          line(rail, shade(0, H, "#efaa65", "#b46b3b"), 24);
          line(rail.map(([x, y]) => [x + 2, y + 1]), shade(0, H, "#db9252", "#8c431e"), 17);
          line(rail.map(([x, y]) => [x - 2, y - 1]), "#ffc5839e", 7);
          line(rail.map(([x, y]) => [x - 4, y - 1]), "#fff0bbac", 2.3);
        } else {
          line(rail, "#273a438c", 18);
          line(rail, palette.rail, 12);
          line(rail.map(([x, y]) => [x - 2, y - 1]), "#e6f4da86", 2.4);
          line(rail.map(([x, y]) => [x + 3, y + 1]), "#2853529a", 2.3);
        }
      }
      for (const y of [82, 149, 217, 285, 353, 421, 489, 550].filter(y => y < trayTop)) {
        for (const x of [edge(y), farEdge(y)]) {
          if (postal) dot(x + 1, y + 1.5, 5.1, "#8a401d");
          dot(x, y, postal ? 4.1 : 3.5, postal ? shade(y - 4, 8, "#ffe4a1", "#b46a1e") : "#e0ddbc");
          line([[x - 1.7, y + .8], [x + 1.7, y - .8]], postal ? "#9b581e" : "#56776b", 1);
        }
      }
    }
    if (!map.launchers) drawClassicMouth(idle);
    for (const [i, bin] of map.bins.entries()) {
      const gold = bin.points === Math.max(...map.bins.map(x => x.points));
      const tray = postal ? (gold ? "#a96025" : "#4c395e") : palette.tray;
      const plate = postalSurfaces[gold ? "bin-gold" : "bin-plum"];
      if (plate?.naturalWidth) {
        ctx.drawImage(plate, bin.x + 1, trayTop, bin.width - 2, H - trayTop);
      } else {
        box(bin.x + 1, trayTop, bin.width - 2, H - trayTop, 8, tray, postal ? "#693f2c" : "#20383d");
        box(bin.x + 5, trayTop + 4, bin.width - 10, 32, 7,
          gold ? shade(trayTop + 4, 34, "#fce6ac", "#c98638") : shade(trayTop + 4, 34, postal ? "#9381a9" : "#658e89", tray),
          gold ? "#fbe29a" : postal ? "#d1bad6" : "#b9dcd2");
        box(bin.x + 5, trayTop + 38, bin.width - 10, 16, 4, "#fef3d03b", "#f2d8a65c");
        for (const x of [bin.x + 10, bin.x + bin.width - 10]) dot(x, trayTop + 46, 2.2, gold || postal ? "#f9dd8b" : "#bcd5cd");
      }
      if (i > 0 && !postal) line([[bin.x, trayTop], [bin.x, drainY]], "#f4f2dd", 3);
      ctx.font = postal ? "950 23px system-ui" : "900 20px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = gold ? "#604420" : "#fbfff2";
      ctx.fillText("+" + bin.points, bin.x + bin.width / 2, trayTop + 20);
      if (hasGate) line([[bin.x + bin.width / 2 - 5, H - 6], [bin.x + bin.width / 2, H - 10],
        [bin.x + bin.width / 2 + 5, H - 6]], "#e8d9ff", 1.5);
    }
  }

  function drawClassicMouth(idle) {
    box(center - 53, 11, 106, 38, 17, "#70538b46");
    box(center - 55, 4, 110, 39, 17, shade(4, 39, "#f9c6fd", "#a978d8"), "#8b59b9");
    box(center - 41, 10, 82, 26, 12, "#5c3b8b");
    box(center - 22, 30, 44, 15, 6, shade(30, 15, "#dfbefe", "#965dc6"));
    line([[center - 44, 13], [center - 32, 9], [center + 28, 9]], "#fff2ff", 2.5);
    for (const x of [center - 47, center + 47]) dot(x, 20, 2.8, idle ? "#ffeb9a" : "#dfb0fa");
  }

  function drawPeg({ x, y, r }, guidePeg = false) {
    dot(x, y + 2.6, r + .35, guidePeg ? "#af7c41" : "#84658962");
    dot(x, y, r, shade(y - r, r * 2, "#fffdfa", guidePeg ? "#e4a54c" : "#ce9fc6"));
    dot(x - 2.2, y - 2.4, 2.4, "#fff9ef");
  }

  function drawCrate({ x, y, r }) {
    const side = 2 * r;
    box(x - r + 2, y - r + 5, side, side, 6, "#81514c50");
    box(x - r, y - r, side, side, 6, shade(y - r, side, "#f4c36e", "#c98441"), "#99583c");
    box(x - r + 5, y - r + 5, side - 10, side - 10, 3, "#a55e3a");
    for (const offset of [-8, 0, 8]) {
      line([[x - 11, y + offset], [x + 12, y + offset - 1]], "#d6904f", 4);
    }
    line([[x - 12, y + 12], [x + 12, y - 12]], "#f6b970", 7);
    line([[x - 13, y - 14], [x + 11, y - 14]], "#ffe4ad", 2);
    for (const dx of [-13, 13]) for (const dy of [-13, 13]) dot(x + dx, y + dy, 1.6, "#935544");
  }

  function drawFixed(pin, hit, now) {
    const age = hit ? (now - hit.start) / 365 : 1;
    if (age >= 1) { paintFixed(pin); return; }
    const { x, y } = pin;
    const envelope = (1 - age) ** 2;
    const spring = Math.sin(age * Math.PI * 3.4) * envelope;
    ctx.save();
    ctx.translate(x - hit.nx * spring * 9, y - hit.ny * spring * 9);
    ctx.rotate(spring * .21);
    ctx.scale(1 + spring * .23, 1 - spring * .24);
    paintFixed({ ...pin, x: 0, y: 0 });
    ctx.restore();
  }

  function paintFixed(pin) {
    if (pin.type === "peg" || pin.type === "guide") drawPeg(pin, pin.type === "guide");
    else if (pin.type === "crate") drawCrate(pin);
    else drawObstacle(pin);
  }

  function drawRing(launcher, tint) {
    const { x, y, sector } = launcher;
    const angle = Math.PI / 2 - sector * Math.PI / 180;
    dot(x, y + 2, 35, "#3156634d");
    dot(x, y, 34, "#fff7dc");
    dot(x, y, 29, "#839987");
    dot(x, y, 24, "#245569");
    for (let i = 0; i < 12; i++) {
      const tick = i * Math.PI / 6;
      dot(x + Math.cos(tick) * 27, y + Math.sin(tick) * 27, 1.6, "#fff7dc");
    }
    ctx.beginPath();
    ctx.arc(x, y, 35, angle - .26, angle + .26);
    ctx.lineWidth = 6;
    ctx.strokeStyle = tint;
    ctx.stroke();
  }

  function drawLauncher(launcher, tint, aim, idle, hit, now) {
    const { x, y, kind } = launcher;
    const { vx, vy } = launchVelocity(launcher, aim);
    const cannon = kind === "cannon";
    const age = hit ? Math.min(1, (now - hit.start) / 360) : 1;
    const kick = Math.sin(age * Math.PI * 2.6) * (1 - age) * 17;
    if (launcher.ring) drawRing(launcher, tint);
    if (idle) {
      ctx.save();
      ctx.setLineDash([5, 7]);
      const arcFor = ({ vx, vy }) => Array.from({ length: 6 }, (_, i) => {
        const t = .037 * i;
        return [x + t * vx, y + t * vy + 332.5 * t * t];
      });
      const arc = arcFor({ vx, vy });
      if (launcher.ring) {
        for (const direction of launcher.directions) line(arcFor(direction), "#47798480", 2);
      }
      line(arc, "#fffee8", 7);
      line(arc, tint, 3);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.translate(-kick, 0);
    ctx.scale(1 + (1 - age) * .17, 1 - (1 - age) * .17);
    if (launcher.ring) ctx.scale(.6, .6);
    box(cannon ? -56 : -37, -13, cannon ? 54 : 36, 33, 11, "#52416050");
    box(cannon ? -56 : -37, cannon ? -19 : -14, cannon ? 55 : 36, cannon ? 38 : 28, 13,
      postal ? shade(-19, 40, "#ff83ad", "#9c2052") : tint, postal ? "#863e4c" : "#644574");
    box(cannon ? -51 : -33, cannon ? -15 : -10, cannon ? 34 : 22, 10, 5, "#ffffff58");
    box(-17, cannon ? -23 : -17, 16, cannon ? 46 : 34, 8,
      shade(-23, 46, "#ffdc9c", postal ? "#bc6a27" : "#e79175"), postal ? "#9e5525" : "#ab5867");
    box(-10, cannon ? -16 : -11, 9, cannon ? 32 : 22, 5, postal ? "#553454" : "#654279");
    if (cannon) {
      dot(-41, 22, 12, "#744b76");
      dot(-41, 20, 9, "#f5a96f");
      dot(-41, 19, 3, "#ffdbac");
    }
    if (age < 1) {
      ctx.globalAlpha = (1 - age) * .88;
      dot(7 + age * 17, 0, 6 + age * 18, "#ffde8c");
      dot(7 + age * 17, 0, 4 + age * 9, "#fff6d6");
    }
    ctx.restore();
  }

  function drawObstacle({ x, y, type, direction, r }) {
    const item = obstacles[type];
    ctx.save();
    ctx.translate(x, y);
    dot(0, 2, r + 1, "#30555d55");
    if (type === "vane") box(-r, -r, r * 2, r * 2, 5, item.color, "#256c68");
    else dot(0, 0, r, shade(-r, r * 2, "#f9fafa", item.color));
    dot(-r * .32, -r * .49, 2, "#ffffffc0");
    ctx.fillStyle = "#233c52";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 18px system-ui";
    ctx.fillText(type === "vane" && direction < 0 ? "‹" : item.icon, 0, 1);
    ctx.restore();
  }

  function device(type, x, y, count, ghost, impact, scale = 1, chamber) {
    const { color, icon } = parts[type];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * (1 + impact * .13), scale * (1 - impact * .09));
    ctx.globalAlpha = ghost ? .46 : 1;
    const sprite = sprites[type];
    if (sprite?.complete && sprite.naturalWidth > 0) {
      const size = spriteSizes[type] ?? 49;
      const factor = size / Math.max(sprite.width, sprite.height);
      const w = sprite.width * factor;
      const h = sprite.height * factor;
      ctx.beginPath();
      ctx.ellipse(0, 6, size * .47, size * .42, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#253a463b";
      ctx.fill();
      if (impact > .05) {
        ctx.shadowColor = "#ffd978";
        ctx.shadowBlur = 11 * impact;
      }
      ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
      ctx.shadowBlur = 0;
      if (chamber?.balls.length && (type === "relayCannon" || type === "relayHopper")) {
        const cannon = type === "relayCannon";
        chamber.balls.forEach((ball, i) => {
          const cx = cannon ? -w * .05 : (i - (chamber.balls.length - 1) / 2) * w * .27;
          const cy = h * (cannon ? .12 : .015);
          const tint = ball.type === "relayTag" ? ["#daffff", "#0fadc8"] : ["#f3dcff", "#7950a9"];
          dot(cx, cy, 4.8, shade(cy - 5, 10, tint[0], tint[1]));
          dot(cx - 1.3, cy - 1.8, 1, "#fffaff");
        });
      }
      if (type === "bag" || type === "whale") {
        const capacity = type === "whale" ? 2 : 3;
        box(-capacity * 4.5, 11, capacity * 9, 8, 4, "#213d45d4");
        for (let i = 0; i < capacity; i++) {
          dot((i - (capacity - 1) / 2) * 8, 15, 2.65, i < count ? "#ffeba9" : "#759896");
        }
      }
      ctx.restore();
      return;
    }
    if (type === "spawn") {
      dot(0, 0, 30, "#3378a065");
      dot(0, -1, 27, "#78bed99e");
      ctx.scale(1.13, 1.09);
    }
    box(-22, -21, 44, 45, 13, "#55443d35");
    box(-21, -23, 42, 43, 12, color, "#093c4455");
    box(-18, -20, 36, 32, 9, "#ffffff31");
    if (impact > .12) box(-21, -23, 42, 43, 12, "rgba(255,255,237," + impact * .32 + ")");
    if (type === "split") {
      dot(0, -4, 13, "#0d716d");
      dot(0, -4, 8, "#e0f4d0");
      line([[-7, 11], [0, 6], [7, 11]], "#e0f4d0", 1.9);
    } else if (type === "spawn") {
      box(-13, -11, 26, 13, 4, "#236185");
      box(-9, -7, 18, 6, 3, "#d9eff0");
      dot(0, 9, 4.3, "#fff4bf");
    } else if (type === "bag" || type === "whale") {
      box(-12, -12, 24, 19, 6, "#8b514568");
      line([[-9, -4], [0, 2], [9, -4]], "#fff3d6", 1.7);
      const capacity = type === "whale" ? 2 : 3;
      for (let i = 0; i < capacity; i++) dot((i - (capacity - 1) / 2) * 8, 12, 2.45, i < count ? "#ffeba9" : "#655a666f");
    } else {
      ctx.font = type === "spring" ? "900 24px system-ui" : "900 19px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1c4842";
      ctx.fillText(icon, 0, -1);
    }
    ctx.restore();
  }

  function drawBackdrop(map, gate, idle) {
    const H = map.height ?? fullHeight;
    const key = [map.backdropKey ?? map.key, gate, idle].join(":");
    if (!backdrop.has(key)) {
      const layer = document.createElement("canvas");
      layer.width = (W + 14) * 2;
      layer.height = (H + 14) * 2;
      const previous = ctx;
      ctx = layer.getContext("2d");
      ctx.setTransform(2, 0, 0, 2, 14, 14);
      background(map, gate, idle);
      ctx = previous;
      if (backdrop.size >= 6) backdrop.delete(backdrop.keys().next().value);
      backdrop.set(key, layer);
    }
    ctx.drawImage(backdrop.get(key), -7, -7, W + 14, H + 14);
  }

  function drawAssist(ball, now, animate) {
    const dx = Math.max(-13, Math.min(13, ball.vx * .09));
    const route = [[ball.x - dx, ball.y - 24], [ball.x, ball.y], [ball.x + dx, ball.y + 29]];
    ctx.save();
    line(route, "#332b4e90", 27);
    line(route, "#ffdc958c", 23);
    line(route.map(([x, y]) => [x - 10, y]), "#ffeeaf", 2);
    line(route.map(([x, y]) => [x + 10, y]), "#b77f41", 2);
    const flow = animate ? (now / 40) % 12 : 0;
    ctx.setLineDash([3, 9]);
    ctx.lineDashOffset = -flow;
    line(route, "#8d5d33a8", 2.2);
    ctx.restore();
  }

  const accentColors = { left: "#16539b", right: "#a13365", focus: "#7d4b14" };

  function drawBall(ball, trail, skin, now, accent) {
    const { x, y, radius, type } = ball;
    const postal = type === "tag" || type === "taglet";
    const tint = type === "relayTag" ? ["#bcffff", "#1598ae", "#145e74", "#46cee481"]
      : type === "relayHalf" || ball.workshop ? ["#f4d5ff", "#a16ed8", "#664191", "#b287e282"]
      : skin === "jelly" ? ["#ffc5ec", "#bd397f", "#833160", "#ed67bd85"]
      : skin === "pearl" ? ["#fffbb1", "#e8a424", "#986a19", "#eabe3185"]
      : null;
    if (trail) ball.trail.forEach(([tx, ty], i) => {
      dot(tx, ty, Math.max(1, radius * (i + 2) / 13), tint?.[3] ?? (postal ? "#f5a43c55" : ball.vy < -170 ? "#8155bc90" : "#4ab8a377"));
    });
    ctx.save();
    if (skin === "jelly" && trail) {
      const stretch = 1 + .11 * Math.sin(now / 42 + ball.id);
      ctx.translate(x, y);
      ctx.scale(stretch, 1 / stretch);
      ctx.translate(-x, -y);
    }
    dot(x, y + 2, radius, tint?.[2] ?? (postal ? "#b07b45" : "#327d72"));
    dot(x, y, radius, tint ? shade(y - radius, radius * 2, tint[0], tint[1]) : postal
      ? shade(y - radius, radius * 2, "#ffebae", "#e6832e")
      : shade(y - radius, radius * 2, "#acffdb", "#299982"));
    box(x - radius * .52, y - radius * .22, radius * 1.04, radius * .48, 1.8, postal ? "#fff4d8" : "#fff3c8");
    dot(x - radius * .28, y - radius * .54, radius * .18, "#fffde9");
    ctx.restore();
    if (ball.guided) {
      dot(x, y, radius + 2.4, "#ffdc6860");
      ctx.beginPath();
      ctx.arc(x, y, radius + 3, 0, 2 * Math.PI);
      ctx.strokeStyle = "#fff2b3";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (ball.relief) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 3.5, 0, 2 * Math.PI);
      ctx.strokeStyle = "#ffe8a4cb";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (ball.signed) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 2.2, 0, Math.PI * 2);
      ctx.strokeStyle = "#f8c6e6";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      dot(x + radius * .72, y - radius * .55, 2.6, "#fbf1aa");
    }
    if (ball.labeled) box(x - 3, y + 1, 6, 4.5, 1, "#ffb0ca");
    if (ball.value > 1) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 2.4, 0, 2 * Math.PI);
      ctx.strokeStyle = "#dbec85";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (accent) {
      dot(x, y, radius + 5, "#fff9e7");
      const size = radius + 2;
      if (accent === "right") {
        const corners = [[x, y - size], [x + size, y], [x, y + size], [x - size, y], [x, y - size]];
        line(corners, accentColors[accent], 4);
      } else {
        dot(x, y, size, accentColors[accent]);
        dot(x, y, size * .43, "#fff9e7");
      }
    }
  }

  const routeEffects = {
    chime: ["♪", "#207b74"], encore: ["共鸣", "#62449b"],
    switcher: ["换向", "#057c75"], coil: ["接力返场", "#a95126"],
    manifest: ["签收", "#ae3975"], signed: ["签收", "#b43174"],
    reflow: ["回流接力", "#6d43ba"], rush: ["双发", "#256297"]
  };

  function drawSplinters(effect, time, stars) {
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * .2 + (effect.tick % 7) * .21;
      const distance = 6 + time * (33 + (i % 4) * 10);
      const x = effect.x + Math.cos(angle) * distance - effect.nx * time * 32;
      const y = effect.y + Math.sin(angle) * distance * .74 - effect.ny * time * 22 + time * time * 48;
      const width = 6 + (i % 4) * 3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + (i % 2 ? 1 : -1) * time * 4);
      ctx.beginPath();
      if (stars) {
        for (let point = 0; point < 10; point++) {
          const angle = -Math.PI / 2 + point * Math.PI / 5;
          const radius = (point % 2 ? .33 : .72) * width;
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius;
          if (point === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.moveTo(-width * .5, -3);
        ctx.lineTo(width * .55, -5);
        ctx.lineTo(width * .3, 3);
        ctx.lineTo(-width * .42, 5);
      }
      ctx.closePath();
      ctx.fillStyle = stars ? (i % 2 ? "#f49acf" : "#ffe66e") : (i % 2 ? "#d8894d" : "#ffd38c");
      ctx.fill();
      ctx.strokeStyle = stars ? "#8d4d9e" : "#a65c3e";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFeedback(effect, now, skin) {
    const p = Math.min(1, (now - effect.start) / effect.duration);
    if (p >= 1) return;
    const { x, y, kind, points } = effect;
    ctx.save();
    ctx.globalAlpha = effect.peg ? 1 - p : 1 - p * p;
    const specialty = routeEffects[kind];
    const tint = specialty?.[1] ?? (kind === "drain" || kind === "stamp" ? "#a96914" :
      kind === "recovery" || kind === "nudge" ? "#ab652a" :
      kind === "spring" || kind === "return" || kind === "bumper" ? "#7140b2" :
      kind === "label" || kind === "scan" ? "#a83a70" :
      kind === "spawn" || kind === "stored" || kind === "collect" || kind === "burst" || kind === "load" ? "#9d4d16" : "#167360");
    const signal = kind === "switcher" ? (effect.direction < 0 ? "左拨" : "右拨")
      : specialty && specialty[0] + (points > 0 ? " +" + points : "");
    const callout = signal ?? (kind === "crate" ? "木箱 +" + points : kind === "drain" ? "入箱 +" + points : kind === "recovery" ? "疏通" : points > 0 ? "+" + points :
      kind === "split" ? "一分为二" : kind === "amplify" ? "×2" : kind === "load" || kind === "collect" ? "储球 +1"
        : kind === "cannonLoad" ? "入膛" : kind === "cannonFire" ? "发射" : "");
    if (callout) {
      ctx.textAlign = "center";
      ctx.font = "900 " + (effect.peg ? "13px" : points >= 4 ? "25px" : "19px") + " system-ui";
      ctx.strokeStyle = "#fffce7";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      const labelX = Math.max(32, Math.min(W - 32, y < 100 && !effect.peg ? x + 39 : x));
      const labelY = Math.max(19, y - (kind === "signed" ? 79 : kind === "drain" ? 53 : 11) - p * 24);
      ctx.strokeText(callout, labelX, labelY);
      ctx.fillStyle = tint;
      ctx.fillText(callout, labelX, labelY);
    }
    if (kind === "encore" || kind === "chime") {
      const band = kind === "encore" ? ["#d7bdff", "#a4f8e1", "#ffdb9a"] : ["#a4f8e1", "#e4ffef"];
      if (effect.from) line([[effect.from.x, effect.from.y], [x, y]], "#dbbfff", 4 * (1 - p));
      for (const [index, color] of band.entries()) {
        ctx.beginPath();
        ctx.ellipse(x, y, 18 + p * (42 + index * 13), 13 + p * (31 + index * 8),
          -.15, Math.PI * .11, Math.PI * 2.11);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.6 * (1 - p);
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const reach = 18 + p * (44 + i % 4 * 5);
        dot(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * .81,
          3.4 * (1 - p), band[i % band.length]);
      }
    } else if (kind === "split" && effect.childIds) {
      const fade = 1 - p;
      dot(x, y, 12 + p * 22, "#fff0ad");
      for (const side of [-1, 1]) {
        const color = side < 0 ? "#69b9f7" : "#fd8bc1";
        const reach = 11 + 41 * p;
        line([[x, y], [x + side * reach * .5, y + reach * .31], [x + side * reach, y + reach * .67]],
          color, 5 * fade);
        for (let i = 0; i < 4; i++) {
          const base = reach + i * 4;
          dot(x + side * base, y + base * (.27 + i * .17), 3.4 * fade, i % 2 ? color : "#ffdb83");
        }
      }
    } else if (kind === "crate") {
      drawSplinters(effect, p, skin === "stars");
    } else if (effect.peg) {
      dot(x, y, 3 + (1 - p) * 3, "#fffcd7");
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 13 + p * 22, 0, Math.PI * 2);
      ctx.strokeStyle = tint;
      ctx.lineWidth = 3 * (1 - p);
      ctx.stroke();
      const count = kind === "split" || kind === "spawn" || kind === "burst" ? 9 : 6;
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count + (effect.tick % 17) * .08;
        const reach = 15 + p * (23 + (i % 3) * 7);
        const size = (i % 2 ? 4.2 : 3.3) * (1 - p);
        const px = x + Math.cos(angle) * reach;
        const py = y + Math.sin(angle) * reach * .72 + p * p * 13;
        box(px - size / 2, py - size / 2, size, size, 1.2, i % 3 ? tint : "#f8c767");
      }
    }
    ctx.restore();
  }

  function drawStep({ x, y }, number) {
    dot(x + 20, y - 20, 11, "#fff6ce");
    dot(x + 20, y - 20, 9, "#976125");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 13px system-ui";
    ctx.fillStyle = "#fffef3";
    ctx.fillText(number, x + 20, y - 20);
  }

  function drawStageWave(map, wave) {
    if (!wave || wave.energy < .02) return;
    const { x, y, energy, tint, t } = wave;
    ctx.save();
    const radius = 83 + t * 192;
    ctx.globalAlpha = energy * .29;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, radius);
    glow.addColorStop(0, tint);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, map.height ?? fullHeight);
    ctx.globalAlpha = energy * .72;
    for (const direction of [-1, 1]) {
      const points = map.rails.map(([y, width, offset = 0]) => [center + offset + direction * width, y]);
      line(points, tint, 3.5 + energy * 4);
    }
    ctx.globalAlpha = energy * .35;
    ctx.beginPath();
    ctx.ellipse(x, y, 31 + t * 206, 24 + t * 159, -.23, 0, Math.PI * 2);
    ctx.lineWidth = 2 + energy * 3;
    ctx.strokeStyle = tint;
    ctx.stroke();
    ctx.restore();
  }

  return function paint({ map, simTick, launchAim, showAim, pinKicks, launcherKicks, brokenCrates, layout, suggested, selected, moving, balls, ballAccents, ballPostage, held, reserve, effects, active, idle, paths, review, teaching, placementLink, now, animate, shake, skins = {}, routePreview, refreshedPins, previousPin, stageWave, chambers }) {
    if (!canvas.width || !canvas.height) return;
    const { height: H = fullHeight, trayTop = fullTray } = map;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    if (postal) ctx.clearRect(0, 0, W, H);
    let impulse = 0;
    const impacts = new Map();
    for (const e of effects) {
      const decay = Math.max(0, 1 - (now - e.start) / 170);
      const slot = e.deviceSlot ?? e.slot;
      if (slot != null && !e.peg) impacts.set(slot, decay);
      if (shake && ["split", "spring", "spawn", "return", "collect", "burst", "drain", "coil", "rush", "crate", "cannonFire"].includes(e.kind)) {
        impulse = Math.max(impulse, (e.kind === "split" || e.kind === "burst" ? 4.6 : 2.7) * decay);
      }
    }
    ctx.save();
    ctx.translate(Math.sin(now / 9) * impulse, Math.sin(now / 13) * impulse * .5);
    drawBackdrop(map, active.includes("return"), idle);
    drawStageWave(map, stageWave);
    if (!map.launchers && showAim && launchAim) {
      const x = center + launchAim * 36;
      const y = 30;
      line([[x - launchAim * 6, y - 4], [x + launchAim * 2, y],
        [x - launchAim * 6, y + 4]], "#ffe8a0", 3);
      dot(center + launchAim * 49, 20, 3.5, "#fff5ad");
    }
    if (map.launchers) {
      map.launchers.forEach((launcher, index) => drawLauncher(launcher, postal ? "#d74a7e" : map.palette.launch, launchAim, idle, launcherKicks?.get(index), now));
    } else {
      drawFixed({ ...guide, type: "guide" }, pinKicks?.get(-1), now);
    }
    if (previousPin) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      box(previousPin.x - 17, previousPin.y - 17, 34, 34, 6, "#fff5d04d", "#7c376d");
      ctx.restore();
    }
    const slots = map.slots;
    const mounted = new Set(Object.keys(layout).map(index => slots[index]?.node));
    map.pins.forEach((pin, index) => {
      if (brokenCrates?.has(index) || mounted.has(index)) return;
      if (refreshedPins?.includes(index)) {
        dot(pin.x, pin.y, pin.r + 7, "#fff0be");
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, pin.r + 6, 0, 2 * Math.PI);
        ctx.strokeStyle = "#ca8b3d";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawFixed(pin, pinKicks?.get(index), now);
    });
    for (const effect of effects) {
      if (!effect.link) continue;
      const { x, y } = effect.link;
      ctx.save();
      ctx.globalAlpha = 1 - (now - effect.start) / effect.duration;
      line([[x, y], [effect.x, effect.y]], "#fff8cf", 6);
      line([[x, y], [effect.x, effect.y]], "#c57324", 2.5);
      ctx.restore();
    }
    const flashes = effects.filter(effect => effect.kind === "drain");
    for (const effect of flashes) {
      const { x, width } = map.bins[effect.bin];
      ctx.save();
      ctx.globalAlpha = .64 * (1 - (now - effect.start) / effect.duration);
      box(x + 4, trayTop + 3, width - 8, H - trayTop - 6, 8, "#ffe4a0");
      ctx.restore();
    }
    if (paths.length) {
      ctx.setLineDash(review ? [] : [3, 7]);
      const routeColors = ["#167967b0", "#5069a4c0", "#b2602999", "#9b517a9c"];
      paths.forEach((path, i) => {
        if (path.length > 1) line(path, review ? routeColors[i % routeColors.length] : "#3c7f725e", review ? 3.1 : 2);
      });
      ctx.setLineDash([]);
      if ((review ?? teaching)?.chain > 1) {
        for (const path of (review ?? teaching).chainPaths) if (path.length > 1) {
          line(path, "#ffffd3", 6);
          line(path, "#b57521", 3.1);
        }
      }
    }
    if (routePreview?.length) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      const colors = ["#176f66b0", "#6d4c99b0", "#b76429b0", "#345d9bb0"];
      routePreview.forEach(({ points, accent }, index) => {
        if (points.length < 2) return;
        ctx.setLineDash(accent === "left" ? [] : accent === "right" ? [7, 6] : accent ? [] : [5, 5]);
        line(points, "#fffae9eb", accent ? 7 : 5);
        line(points, accentColors[accent] ?? colors[index % colors.length], accent ? 4.8 : 2.8);
      });
      ctx.restore();
      for (const { end } of routePreview) {
        if (!end) continue;
        dot(end.x, end.y, 8.5, "#fffaf1");
        dot(end.x, end.y, 6, end.gold ? "#ae7325" : "#674799");
        dot(end.x - 1.3, end.y - 1.6, 1.65, end.gold ? "#fff1ae" : "#e5d6ff");
      }
    }
    if (placementLink) {
      const [from, to] = placementLink.map(index => slots[index]);
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const direction = [Math.cos(angle), Math.sin(angle)];
      const tip = [to.x - direction[0] * 28, to.y - direction[1] * 28];
      ctx.save();
      ctx.setLineDash([5, 7]);
      line([[from.x, from.y], tip], "#fff8d4", 8);
      line([[from.x, from.y], tip], "#23624d", 4);
      ctx.setLineDash([]);
      const arms = [-.6, .6].map(offset => [
        tip[0] - Math.cos(angle + offset) * 14, tip[1] - Math.sin(angle + offset) * 14
      ]);
      line([arms[0], tip, arms[1]], "#23624d", 4);
      ctx.restore();
    }
    const deviceScale = map.nodeRadius ? map.nodeRadius / 22 : 1;
    const chamberBySlot = new Map();
    for (const [item, chamber] of chambers ?? []) chamberBySlot.set(item.index, chamber);
    slots.forEach(({ x, y }, i) => {
      if (i === starter) return;
      if (layout[i]) device(layout[i], x, y, held[i] || reserve[i]?.length || 0, moving === i, impacts.get(i) || 0, deviceScale, chamberBySlot.get(i));
      else if (suggested === i && selected) device(selected, x, y, 0, true, 0, deviceScale);
      else if (!map.nodeRadius) dot(x, y, 3, "#a1825356");
    });
    if (teaching?.chain > 1) {
      teaching.chainRoute.forEach(({ slot }, index) => {
        if (layout[slot] === teaching.layout[slot]) drawStep(map.slots[slot], index + 1);
      });
    }
    if (placementLink) {
      placementLink.forEach((index, step) => drawStep(slots[index], step + 1));
    }
    if (review?.hits) {
      ctx.font = "900 12px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const steps = new Map();
      if (review.chain > 1) review.chainRoute.forEach(({ slot }, index) => {
        steps.set(String(slot), [...(steps.get(String(slot)) ?? []), index + 1]);
      });
      for (const [index, count] of Object.entries(review.hits)) {
        const { x, y } = slots[index];
        dot(x + 17, y - 17, 11, "#fff6ce");
        dot(x + 17, y - 17, 9, steps.has(index) ? "#976125" : "#176759");
        ctx.fillStyle = "#fffef3";
        ctx.fillText(count, x + 17, y - 17);
        if (steps.has(index)) {
          const sequence = steps.get(index).join("·");
          const width = Math.max(17, ctx.measureText(sequence).width + 9);
          box(x - width / 2, y + 15, width, 14, 5, "#fff3bd", "#a77132");
          ctx.fillStyle = "#5f3e25";
          ctx.fillText(sequence, x, y + 22);
        }
      }
    }
    if (idle && !map.launchers) drawBall({ x: center, y: 25, radius: 9.5, type: "parcel" }, false, skins.ball, now);
    for (const ball of balls) {
      if (ball.guided || simTick < ball.passUntil) drawAssist(ball, now, animate);
      drawBall(ball, animate, skins.ball, now, ballAccents?.get(ball.id));
      const stamps = ballPostage?.get(ball.id);
      if (stamps) PostalDispatch.paintCount(ctx, ball.x + ball.radius + 7, ball.y - 9, stamps);
    }
    for (const effect of effects) drawFeedback(effect, now, skins.fx);
    ctx.restore();
  };
}
