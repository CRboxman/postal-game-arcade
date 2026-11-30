"use strict";

function makeFactorySound() {
  let context;
  let enabled = true;
  let lastPin = -Infinity;
  function sync() {
    try { enabled = localStorage.getItem("parcel-works-sound") !== "off"; } catch {}
  }
  sync();

  const sounds = {
    chime: [[528, .15, .063, "triangle"], [1056, .09, .025, "sine", .018]],
    encore: [[523, .13, .043, "triangle"], [659, .16, .047, "triangle", .04],
      [784, .17, .05, "sine", .08], [1047, .16, .034, "sine", .14]],
    place: [[390, .055, .05, "triangle"], [670, .07, .03, "sine", .03]],
    launch: [[165, .08, .035, "triangle"]],
    cannon: [[100, .13, .08, "triangle"], [285, .12, .06, "triangle", .025], [540, .08, .023, "sine", .055]],
    crate: [[165, .08, .075, "triangle"], [330, .043, .045, "square", .024], [236, .095, .036, "triangle", .063]],
    peg: [[720, .031, .022, "sine"]],
    spring: [[210, .07, .075, "triangle"], [510, .1, .046, "sine", .035]],
    split: [[490, .08, .055, "triangle"], [735, .11, .054, "triangle", .055]],
    spawn: [[330, .07, .05, "triangle"], [660, .11, .05, "sine", .06]],
    rush: [[495, .07, .05, "triangle"], [740, .13, .055, "sine", .065]],
    link: [[560, .065, .045, "sine"], [840, .12, .055, "sine", .065]],
    drain: [[275, .10, .06, "triangle"]],
    gold: [[520, .12, .065, "triangle"], [780, .15, .06, "sine", .07], [1040, .16, .05, "sine", .135]]
  };

  function unlock() {
    if (!enabled) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      context ??= new Audio();
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {}
  }

  function play(name) {
    if (!enabled || context?.state !== "running") return;
    const now = context.currentTime;
    if (name === "peg") {
      if (now - lastPin < .1) return;
      lastPin = now;
    }
    for (const [hz, duration, volume, type, delay = 0] of sounds[name]) {
      const from = now + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(hz, from);
      if (name === "peg" || name === "drain") oscillator.frequency.exponentialRampToValueAtTime(hz * .72, from + duration);
      gain.gain.setValueAtTime(.001, from);
      gain.gain.exponentialRampToValueAtTime(volume, from + .008);
      gain.gain.exponentialRampToValueAtTime(.001, from + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(from);
      oscillator.stop(from + duration);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    }
  }

  return {
    get enabled() { return enabled; },
    sync,
    unlock,
    play,
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem("parcel-works-sound", enabled ? "on" : "off"); } catch {}
      if (enabled) {
        unlock();
        play("gold");
      }
    }
  };
}
