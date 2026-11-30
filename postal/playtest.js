"use strict";

function createPlaytest(levels, now = () => performance.now()) {
  const started = now();
  const elapsed = () => Math.round(now() - started);
  const events = [];
  const progress = new Map(levels.map(({ id, name, tutorial }) => [id, {
    id, name, guided: !!tutorial, visits: 0, throws: 0, failures: 0,
    retries: 0, changesWithoutHint: 0, hints: 0, cleared: false
  }]));
  let level = null;
  let current = null;
  let previous = null;
  let hinted = false;
  let ending = null;

  function enter(id) {
    if (ending || !progress.has(id) || current) return;
    if (level?.id !== id) {
      previous = null;
      hinted = false;
    }
    level = progress.get(id);
    level.visits++;
    events.push({ kind: "enter", at: elapsed(), level: id, visit: level.visits });
  }

  function hint() {
    if (ending || !level || current) return;
    level.hints++;
    hinted = true;
    events.push({ kind: "hint", at: elapsed(), level: level.id });
  }

  function launch({ aim, layout }) {
    if (ending || !level || current) return;
    const at = elapsed();
    const setup = { aim, layout: { ...layout } };
    let retry = null;
    if (previous && !previous.clear) {
      const old = previous.setup;
      const slots = Object.keys(layout);
      const layoutChanged = slots.length !== Object.keys(old.layout).length
        || slots.some(slot => layout[slot] !== old.layout[slot]);
      retry = { afterMs: at - previous.at, aimChanged: aim !== old.aim, layoutChanged, hintOpened: hinted };
      if (!level.guided) {
        level.retries++;
        if ((retry.aimChanged || layoutChanged) && !hinted) level.changesWithoutHint++;
      }
    }
    current = { kind: "launch", at, level: level.id, shot: ++level.throws, setup, retry };
    events.push(current);
    hinted = false;
  }

  function settle({ clear, steps }) {
    if (ending || !current) return;
    const at = elapsed();
    events.push({
      kind: "settle", at, level: level.id, shot: current.shot, clear,
      missed: steps.filter(step => !step.done).map(step => step.label)
    });
    if (clear) level.cleared = true;
    else level.failures++;
    previous = { at, clear, setup: current.setup };
    current = null;
  }

  function end(status) {
    if (ending) return;
    ending = { kind: "end", at: elapsed(), level: level?.id ?? null, status, interruptedShot: current?.shot ?? null };
    events.push(ending);
  }

  function report(notes = "") {
    return { status: ending?.status ?? "active", durationMs: ending?.at ?? elapsed(),
      levels: [...progress.values()].map(item => ({ ...item })), events: events.slice(), notes: notes.trim() };
  }

  return { enter, hint, launch, settle, end, report };
}

if (typeof module !== "undefined") module.exports = createPlaytest;
