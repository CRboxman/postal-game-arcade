"use strict";

function makeCampaignStage(shell, atmosphere, motion) {
  const hits = {
    peg: ["#a79af6", .23], score: ["#ffbe8b", .51], spring: ["#ae8dff", .54],
    split: ["#84e3cc", .63], chime: ["#83f6d5", .68], encore: ["#c5b3ff", 1],
    gold: ["#ffd275", .96], crate: ["#ffac7b", .83], link: ["#eb91c9", .76]
  };
  let pulse = null;
  let current = "";
  let tint = "";

  function expose(value, color) {
    const energy = value.toFixed(3);
    if (energy !== current) {
      current = energy;
      atmosphere.style.setProperty("--stage-energy", energy);
      shell.style.setProperty("--stage-energy", energy);
    }
    if (color && color !== tint) {
      tint = color;
      atmosphere.style.setProperty("--stage-hit", tint);
      shell.style.setProperty("--stage-hit", tint);
    }
  }

  function reset() {
    pulse = null;
    expose(0);
  }

  function theme(name) {
    reset();
    atmosphere.hidden = !name;
    if (name) {
      atmosphere.dataset.theme = name;
      shell.dataset.stage = name;
    } else {
      delete shell.dataset.stage;
    }
  }

  function strike(event, now, gold, linked) {
    if (motion.matches || (!event.points && !linked && event.kind !== "split")) return;
    const kind = gold ? "gold" : event.kind === "encore" || event.kind === "chime" ? event.kind : linked ? "link"
      : Object.hasOwn(hits, event.kind) ? event.kind : "score";
    const [color, power] = hits[kind];
    const life = power >= .7 ? 600 : power >= .4 ? 405 : 240;
    if (pulse) {
      const age = now - pulse.now;
      if ((age < 80 && power <= pulse.power) || (power <= .23 && age < 155) ||
          (age < 265 && power < pulse.power * .69)) return;
    }
    pulse = { x: event.x, y: event.y, tint: color, power, now, life };
  }

  function frame(now) {
    if (motion.matches || !pulse) {
      expose(0);
      return null;
    }
    const t = Math.max(0, (now - pulse.now) / pulse.life);
    if (t >= 1) {
      reset();
      return null;
    }
    const energy = pulse.power * (1 - t) ** 2 * Math.min(1, .52 + t * 12);
    expose(energy, pulse.tint);
    return { ...pulse, energy, t };
  }

  return { theme, reset, strike, frame };
}
