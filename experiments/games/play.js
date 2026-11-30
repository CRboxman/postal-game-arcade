"use strict";

const Play = (() => {
  const get = id => document.getElementById(id);
  let audio;
  let muted = false;
  let soundButton;

  function load(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch { return fallback; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function audioReady() {
    if (muted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!audio && Audio) audio = new Audio();
      if (audio?.state === "suspended") audio.resume().catch(() => {});
    } catch {}
  }

  function tone(notes, volume = .055) {
    if (muted || audio?.state !== "running") return;
    const time = audio.currentTime;
    notes.forEach(([frequency, duration, delay = 0, type = "sine"]) => {
      const oscillator = audio.createOscillator();
      const level = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      oscillator.connect(level).connect(audio.destination);
      level.gain.setValueAtTime(.0001, time + delay);
      level.gain.exponentialRampToValueAtTime(volume, time + delay + .018);
      level.gain.exponentialRampToValueAtTime(.0001, time + delay + duration);
      oscillator.start(time + delay);
      oscillator.stop(time + delay + duration + .025);
      oscillator.onended = () => { oscillator.disconnect(); level.disconnect(); };
    });
  }

  function audioControl(button) {
    soundButton = button;
    muted = load("experiments:portrait-lab-muted", false) === true;
    function refresh() {
      soundButton.textContent = muted ? "♪̸" : "♪";
      soundButton.setAttribute("aria-label", muted ? "开启音效" : "静音");
      soundButton.setAttribute("aria-pressed", String(muted));
    }
    refresh();
    button.addEventListener("click", () => {
      muted = !muted;
      save("experiments:portrait-lab-muted", muted);
      audioReady();
      tone([[530,.18]]);
      refresh();
    });
  }

  return { get, load, save, audioReady, tone, audioControl };
})();
