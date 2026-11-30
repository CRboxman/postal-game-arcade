"use strict";

const {get, load, save, audioReady, tone, audioControl} = Play;
const sea = get("sea");
const ctx = sea.getContext("2d");
const W = 400, H = 600;
const dock = {x:200,y:57};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const missions = [
  {name:"浅礁", sub:"珊瑚缓流", cargo:3, air:19, pressure:.95, health:3, speed:0.78, tide:0,
    loot:[[115,169],[274,214],[176,296],[303,385],[101,418],[197,520]],
    hazards:[[225,228,23,45,0.6],[138,378,27,31,1.2],[261,483,32,36,0.9]]},
  {name:"沉船沟", sub:"扰动洋流", cargo:5, air:25, pressure:1.25, health:3, speed:1, tide:19,
    loot:[[94,170],[277,184],[188,265],[335,319],[85,371],[255,417],[149,490],[233,551]],
    hazards:[[150,220,26,56,.98],[244,318,31,42,1.12],[161,419,38,38,.84],[302,492,28,46,1.1],[104,519,25,30,1.29]]},
  {name:"热泉井", sub:"深渊热涌", cargo:6, air:31, pressure:1.65, health:3, speed:1.1, tide:34,
    loot:[[88,185],[295,202],[180,255],[321,301],[80,348],[209,385],[113,465],[321,498],[203,551]],
    hazards:[[138,208,25,63,1.1],[257,260,26,42,1.18],[160,355,36,35,1.3],[271,416,32,50,.94],[151,510,29,56,1.11],[275,524,32,25,1.4]]}
];
const keyset = new Set();
const motes = Array.from({length:72}, (_,i) => ({
  x:(Math.sin(i*27)*197+200), y:(i*109.7)%H, radius: .5+(i%5)*.23, phase:i*.83, speed:(i%7)*3.3+4
}));
let state = "menu";
let selected = 0;
let mission = missions[0];
let run;
let target;
let pointer = null;
let buttons;
let stepAt;
let screenTime = 0;
let resultTime = 0;
let size = {width:0,height:0};
let best = load("undertow-field-score", {});
if (!best || typeof best !== "object" || Array.isArray(best)) best = {};
let logbook = load("undertow-field-log", {});
if (!logbook || typeof logbook !== "object" || Array.isArray(logbook)) logbook = {};
function manifests(name) {
  return Array.isArray(logbook[name]) ? logbook[name].filter(Number.isInteger) : [];
}

audioControl(get("sound"));

function choose(index) {
  selected = index;
  mission = missions[index];
  buttons.forEach((button,i) => button.setAttribute("aria-pressed", String(i === index)));
  const record = best[mission.name];
  get("logbook").textContent = "入库档案 "+manifests(mission.name).length+"/"+mission.loot.length+" · 紫标深水件更稀有";
  get("mission-detail").textContent = mission.sub + " · 定额 " + mission.cargo + " 件 · " + mission.air + " 氧量" +
    (Number.isFinite(record) ? " · 纪录 " + record + " 分" : "");
}

buttons = missions.map((m,i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = m.name;
  button.onclick = () => choose(i);
  get("missions").append(button);
  return button;
});
choose(0);

function freshRun() {
  return {
    ship:{x:dock.x,y:dock.y+31,vx:0,vy:0,heading:Math.PI}, elapsed:0, air:mission.air, health:mission.health,
    cargo:0, value:0, time:0, guide:false, blink:0, shield:0, pulseTimer:0, pingWait:0,
    loot:mission.loot.map(([x,y],i) => ({x,y,id:i,phase:i*.92,taken:false,value:y>350?175:100})),
    hazards:mission.hazards.map(([x,y,r,move,frequency],i) => ({x,y,r,move,frequency,phase:1.1+i*1.38})),
    sparks:[], labels:[], noticeTime:0,wake:[],nextWake:0,chain:[],recoveries:[]
  };
}
run = freshRun();

function hud() {
  const sec = Math.ceil(run.air);
  updateText("oxygen",String(sec));
  updateText("hull",run.health+"/"+mission.health);
  updateText("cargo",run.cargo+"/"+mission.cargo);
  updateText("depth",String(Math.max(0,Math.round((run.ship.y-dock.y)*.71))).padStart(2,"0"));
  updateText("ping-label",run.pingWait > 0 ? "声呐 "+Math.ceil(run.pingWait)+"s" : "防护声呐");
  meter("oxygen",run.air / mission.air, run.air < 12 ? "#ff886d" : "#89ece7");
  meter("hull",run.health / mission.health, "#e4b585");
  meter("cargo",run.cargo / mission.cargo, "#c6ffc9");
  if (state==="play" && run.cargo>=mission.cargo) {
    const distance = Math.hypot(run.ship.x-dock.x,run.ship.y-dock.y);
    const draft = run.chain.reduce((mass,cargo)=>mass+(cargo.value>100?1.9:1),0);
    const ascent = (distance/Math.max(118,165-draft*5.2))*(1+Math.max(0,run.ship.y-dock.y)/H*mission.pressure*.6)+.7;
    updateText("target-copy","直航约 "+Math.ceil(ascent)+" 氧 · 深水件更重");
  }
  get("ping").disabled = state !== "play" || run.pingWait > 0;
  get("jettison").disabled = state !== "play" || !run.chain.length;
}

function updateText(id,value) {
  const node = get(id);
  if (node.textContent !== value) node.textContent = value;
}
function meter(id, ratio, color) {
  const indicator = get(id+"-meter");
  indicator.style.transform = "scaleX("+Math.max(0,Math.min(1,ratio)).toFixed(3)+")";
  indicator.style.setProperty("--fill",color);
}
function clearInput() {
  if (pointer !== null && sea.hasPointerCapture(pointer)) sea.releasePointerCapture(pointer);
  pointer = null;
  target = null;
  keyset.clear();
}
function controls() {
  get("pause").disabled = !["play","paused"].includes(state);
  get("pause").setAttribute("aria-label",state === "paused" ? "继续" : "暂停");
  get("pause").textContent = state === "paused" ? "▶" : "Ⅱ";
  get("guide").disabled = state !== "play";
  get("guide").setAttribute("aria-pressed",String(run.guide));
  hud();
}
function notice(text, danger = false) {
  const box = get("notice");
  box.textContent = text;
  box.classList.toggle("danger",danger);
  box.hidden = false;
  run.noticeTime = 2.7;
}

function start() {
  audioReady();
  clearInput();
  mission = missions[selected];
  run = freshRun();
  state = "play";
  get("lobby").hidden = true;
  get("modal").hidden = true;
  delete get("modal").dataset.result;
  get("target-copy").textContent = "触碰金色残骸可回收";
  notice("回收 "+mission.cargo+" 件，再返回上方回收站");
  tone([[146,.4],[220,.42,.13],[442,.3,.23]]);
  controls();
  sea.focus({preventScroll:true});
}

function finish(won, reason) {
  if (state !== "play") return;
  clearInput();
  state = "result";
  resultTime=0;
  get("modal").dataset.result=won?"win":"loss";
  get("notice").hidden = true;
  get("modal-kicker").textContent = mission.name + " · 潜航报告";
  get("modal-title").textContent = won ? "回收完成" : "任务中断";
  get("modal-text").textContent = reason;
  const grade = get("grade");
  grade.hidden = !won;
  if (won) {
    const score = run.value + Math.round(run.air*2) + run.health*30;
    const record = !Number.isFinite(best[mission.name]) || score > best[mission.name];
    if (record) {
      best[mission.name] = score;
      save("undertow-field-score",best);
    }
    const before=manifests(mission.name);
    const after=[...new Set([...before,...run.loot.filter(item=>item.taken).map(item=>item.id)])];
    if (after.length>before.length) {
      logbook[mission.name]=after;
      save("undertow-field-log",logbook);
    }
    grade.textContent = (record ? "新纪录 " : "本次评分 ") + score +
      " · 入库档案 "+after.length+"/"+mission.loot.length+(after.length>before.length ? "  新增 "+(after.length-before.length) : "");
  }
  get("modal-primary").textContent = won && selected < missions.length-1 ? "前往下一处水域" : "再次下潜";
  get("modal-primary").onclick = () => {
    if (won && selected < missions.length-1) choose(selected+1);
    start();
  };
  get("modal").hidden = false;
  get("modal-primary").focus({preventScroll:true});
  tone(won ? [[330,.32],[494,.35,.14],[660,.6,.28]] : [[180,.35,0,"triangle"],[103,.55,.18,"triangle"]]);
  controls();
}
function pause(force = false) {
  if (state === "paused" && !force) {
    state = "play";
    get("modal").hidden = true;
    controls();
    sea.focus({preventScroll:true});
    return;
  }
  if (state !== "play") return;
  clearInput();
  state = "paused";
  delete get("modal").dataset.result;
  get("modal-kicker").textContent = mission.name;
  get("modal-title").textContent = "暂停潜航";
  get("modal-text").textContent = "艇已停住，氧气计时暂停。";
  get("grade").hidden = true;
  get("modal-primary").textContent = "继续潜航";
  get("modal-primary").onclick = () => pause();
  get("modal").hidden = false;
  controls();
  get("modal-primary").focus({preventScroll:true});
}
function returnToMenu() {
  clearInput();
  state = "menu";
  get("modal").hidden = true;
  get("notice").hidden = true;
  get("lobby").hidden = false;
  choose(selected);
  run = freshRun();
  get("target-copy").textContent = "选择潜航水域";
  controls();
  get("start").focus({preventScroll:true});
}
function toggleGuide() {
  if (state !== "play") return;
  run.guide = !run.guide;
  get("guide").setAttribute("aria-pressed",String(run.guide));
  if (run.guide) notice("沿青色虚线驶向上方回收站");
  tone([[510,.23]]);
}
function pulse() {
  if (state !== "play" || run.pingWait > 0) return;
  audioReady();
  run.shield = 2.2;
  run.pulseTimer = .9;
  run.pingWait = 7;
  notice("防护已启动 · 2 秒");
  tone([[510,.45,0,"sine"],[258,.56,.09,"triangle"]]);
  hud();
}
get("start").onclick = start;
get("pause").onclick = () => pause();
get("modal-back").onclick = returnToMenu;
get("guide").onclick = toggleGuide;
get("ping").onclick = pulse;
get("jettison").onclick = jettison;
function jettison() {
  if (state!=="play" || !run.chain.length) return;
  const link=run.chain.pop();
  const item=run.loot[link.id];
  item.taken=false;
  item.x=link.x;item.y=link.y;
  item.releasedUntil=run.time+1.05;
  run.cargo--;
  run.value-=item.value;
  if(run.cargo<mission.cargo)get("target-copy").textContent="取回足够货物再进站";
  burst(link.x,link.y,"#f2d8ac",10);
  notice("松开末端货物 · 已减轻负重");
  tone([[560,.2],[220,.3,.08]],.044);
  hud();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });

function position(event) {
  const bounds = sea.getBoundingClientRect();
  return {
    x:Math.max(16,Math.min(W-16,(event.clientX-bounds.left)*W/bounds.width)),
    y:Math.max(24,Math.min(H-18,(event.clientY-bounds.top)*H/bounds.height))
  };
}
sea.addEventListener("pointerdown", event => {
  if (state !== "play" || pointer !== null || event.button !== 0) return;
  event.preventDefault();
  audioReady();
  pointer = event.pointerId;
  sea.setPointerCapture(pointer);
  target = position(event);
});
sea.addEventListener("pointermove", event => {
  if (event.pointerId === pointer && state === "play") target = position(event);
});
sea.addEventListener("pointerup", event => {
  if (event.pointerId !== pointer) return;
  pointer = null;
});
function cancelPointer(event) {
  if (event.pointerId !== pointer) return;
  pointer = null;
  target = null;
}
sea.addEventListener("pointercancel",cancelPointer);
sea.addEventListener("lostpointercapture",cancelPointer);
const steerKeys = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyW","KeyA","KeyS","KeyD"]);
document.addEventListener("keydown",event => {
  if (event.key === "Escape" && ["play","paused"].includes(state)) { pause(); return; }
  if (state !== "play" || event.target.closest("button,a")) return;
  if (steerKeys.has(event.code)) {
    if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault(); keyset.add(event.code); target = null;
    }
  }
  if (event.code === "Space") { event.preventDefault(); pulse(); }
  if (event.code === "KeyX" && !event.repeat) jettison();
});
document.addEventListener("keyup",event => keyset.delete(event.code));
window.addEventListener("blur",() => pause(true));

function fit() {
  const box = sea.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1,2);
  const width = Math.round(box.width*ratio), height = Math.round(box.height*ratio);
  if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) {
    sea.width = width;
    sea.height = height;
    size = {width,height};
  }
}
new ResizeObserver(fit).observe(sea);
fit();

function hazardAt(hazard,t) {
  return {
    x:hazard.x+Math.sin(t*hazard.frequency*mission.speed+hazard.phase)*hazard.move,
    y:hazard.y+Math.cos(t*.71+hazard.phase)*13
  };
}
const near = (x,y,point) => Math.hypot(x-point.x,y-point.y);
const key = (first,second) => keyset.has(first) || keyset.has(second);
function cap(value,minimum,maximum) { return Math.max(minimum,Math.min(maximum,value)); }

function burst(x,y,color,count,label) {
  const strength = reducedMotion ? Math.ceil(count/3) : count;
  for (let i=0;i<strength;i++) {
    const a = Math.random()*Math.PI*2, v = 16+Math.random()*110, life = .33+Math.random()*.56;
    run.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,max:life,color,r:1+Math.random()*2});
  }
  if (label) run.labels.push({x,y,life:1.15,label,color});
}

function simulate(dt) {
  const s = run.ship;
  run.time += dt;
  const depth = Math.max(0,s.y-dock.y) / (H-dock.y);
  const airUse = 1 + depth*mission.pressure;
  run.air = Math.max(0,run.air-dt*airUse);
  run.pingWait = Math.max(0,run.pingWait-dt);
  run.pulseTimer = Math.max(0,run.pulseTimer-dt);
  run.shield = Math.max(0,run.shield-dt);
  run.blink = Math.max(0,run.blink-dt);
  run.noticeTime -= dt;
  if (run.noticeTime <= 0 && !get("notice").hidden) get("notice").hidden = true;
  if (run.air === 0) {
    finish(false,"氧气耗尽。本趟货物未送达，尝试缩短潜航路线或更早返航。");
    return;
  }
  let dx = Number(key("ArrowRight","KeyD")) - Number(key("ArrowLeft","KeyA"));
  let dy = Number(key("ArrowDown","KeyS")) - Number(key("ArrowUp","KeyW"));
  let power = 1;
  if (!dx && !dy && target) {
    dx = target.x - s.x;
    dy = target.y - s.y;
    const remaining = Math.hypot(dx,dy);
    power = cap(remaining/27,0,1);
    if (remaining < 3 && pointer === null) target = null;
  }
  const len = Math.hypot(dx,dy) || 1;
  const flow = Math.sin(s.y*.019 + run.time*.85)*mission.tide;
  const cargoMass=run.chain.reduce((sum,cargo)=>sum+(cargo.value>100?1.9:1),0);
  const velocity = 169-Math.min(57,cargoMass*5.2);
  const damping = 1-Math.exp(-9*dt);
  s.vx += (dx/len*velocity*power + flow - s.vx)*damping;
  s.vy += (dy/len*velocity*power - s.vy)*damping;
  s.y = cap(s.y+s.vy*dt,25,H-19);
  const [left,right]=UndertowStage.hullBounds(s.y,selected);
  s.x = cap(s.x+s.vx*dt,left,right);
  if (Math.hypot(s.vx,s.vy) > 12) {
    const direction = Math.atan2(s.vy,s.vx)-Math.PI/2;
    s.heading += Math.atan2(Math.sin(direction-s.heading),Math.cos(direction-s.heading))*damping;
  }
  if (run.time>=run.nextWake) {
    run.nextWake=run.time+.042;
    if (Math.hypot(s.vx,s.vy)>39) run.wake.push({x:s.x,y:s.y,a:s.heading,t:run.time});
  }
  while(run.wake.length && run.time-run.wake[0].t>.93)run.wake.shift();
  run.recoveries=run.recoveries.filter(fx=>run.time-fx.t<.58);
  let anchor=s;
  for(const link of run.chain) {
    const distance=Math.hypot(anchor.x-link.x,anchor.y-link.y);
    const span=anchor===s?33:18;
    if(distance>span){
      const ease=(distance-span)/distance*(1-Math.exp(-17*dt));
      link.x+=(anchor.x-link.x)*ease;
      link.y+=(anchor.y-link.y)*ease;
    }
    const [safeLeft,safeRight]=UndertowStage.hullBounds(link.y,selected);
    link.x=cap(link.x,safeLeft,safeRight);
    anchor=link;
  }
  for (const item of run.loot) {
    if (item.taken || item.releasedUntil > run.time || near(s.x,s.y,item)>26) continue;
    item.taken = true;
    run.cargo++;
    run.value += item.value;
    const color=item.value>100?"#f9b6f7":"#ffe7a4";
    run.chain.push({id:item.id,x:item.x,y:item.y,color,value:item.value});
    run.recoveries.push({x:item.x,y:item.y,t:run.time,color});
    burst(item.x,item.y,item.value>100?"#f9b6f7":"#ffe7a4",23,item.value>100?"+1 深水":"+1");
    tone([[520,.21],[780,.22,.07],[1040,.16,.13]],.045);
    if (run.cargo === mission.cargo) {
      run.guide = true;
      get("guide").setAttribute("aria-pressed","true");
      get("target-copy").textContent = "达标 · 返航或继续探索";
      notice("定额达成 · 可返航或继续收集");
      tone([[392,.24],[587,.32,.13],[784,.42,.26]]);
    }
  }
  for (const hazard of run.hazards) {
    const center = hazardAt(hazard,run.time);
    if (run.shield || run.blink || near(s.x,s.y,center)>hazard.r+7) continue;
    run.health--;
    run.blink = 1.05;
    burst(s.x,s.y,"#ff926e",27,"−1");
    notice("船体受损 · 绕开红色热流",true);
    tone([[128,.25,0,"sawtooth"]],.035);
    if (run.health <= 0) {
      finish(false,"船体耐久归零。本趟货物未送达，声呐可短时穿越热流。");
      return;
    }
  }
  if (run.cargo >= mission.cargo && near(s.x,s.y,dock) < 29) {
    finish(true,"带回 "+run.cargo+" 件货物，剩余 "+Math.ceil(run.air)+" 秒氧气。");
    return;
  }
  for (const spark of run.sparks) { spark.life-=dt; spark.x+=spark.vx*dt; spark.y+=spark.vy*dt-12*dt; }
  run.sparks = run.sparks.filter(spark => spark.life>0);
  for (const text of run.labels) { text.life-=dt; text.y-=31*dt; }
  run.labels = run.labels.filter(text => text.life>0);
  if (run.time-run.elapsed > .10) { hud(); run.elapsed = run.time; }
}

function circle(x,y,r) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
}
function ellipse(x,y,rx,ry) {
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
}
function line(x,y,nextX,nextY) {
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(nextX,nextY);
  ctx.stroke();
}
function label(text,x,y,color,align="center",font="700 10px ui-monospace,monospace") {
  ctx.font=font;
  ctx.textAlign=align;
  ctx.textBaseline="middle";
  ctx.fillStyle=color;
  ctx.fillText(text,x,y);
}

function drawWater(t) {
  const wash = ctx.createLinearGradient(0,0,0,H);
  wash.addColorStop(0,"#64f5ff0c");
  wash.addColorStop(.45,selected === 2 ? "#4c262320" : "#17575b18");
  wash.addColorStop(1,selected === 2 ? "#481f2d65" : "#040d2560");
  ctx.fillStyle=wash; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle="#c6ffee21";
  for (let y=85;y<H;y+=35) {
    const emphasis = y%70===15;
    line(5,y,emphasis?19:11,y);
    if (emphasis) label(String(Math.round((y-dock.y)*.71)),22,y,"#b5e9df87","left","700 8px ui-monospace");
  }
  if (mission.tide) {
    ctx.save();
    ctx.lineWidth=1.15;
    for (let i=0;i<16;i++) {
      const y=(i*53+t*13)%H, x=(i*77+Math.sin(y*.019+t*.85)*37)%W;
      ctx.strokeStyle=selected===2 ? "#efa1952f" : "#8ce7eb32";
      line(x,y,x+Math.sin(y*.019+t*.85)*26,y-3);
    }
    ctx.restore();
  }
  ctx.fillStyle="#97f8ed";
  for (const m of motes) {
    const y=((m.y-t*m.speed)%H+H)%H;
    const x=m.x+Math.sin(t*.43+m.phase)*11;
    ctx.globalAlpha=.12+.16*(Math.sin(t+m.phase)*.5+.5);
    circle(x,y,m.radius); ctx.fill();
  }
  ctx.globalAlpha=1;
}

function drawCargo(t) {
  if (!run.chain.length) return;
  const unloading=state==="result"&&get("modal").dataset.result==="win";
  if(unloading&&reducedMotion)return;
  let parent=run.ship;
  ctx.save();
  for(let i=0;i<run.chain.length;i++){
    const link=run.chain[i];
    const amount=unloading?cap((resultTime-i*.055)/.69,0,1):0;
    if(amount>=1)continue;
    const x=link.x+(dock.x-link.x)*amount;
    const y=link.y+(dock.y-link.y)*amount;
    ctx.strokeStyle="#151c28";ctx.lineWidth=3;
    line(parent.x,parent.y,x,y);ctx.strokeStyle="#e2bb766c";ctx.lineWidth=.8;
    line(parent.x,parent.y,x,y);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(y-parent.y,x-parent.x)-Math.PI*.5);
    ctx.fillStyle=link.value>100?"#b1639c":"#b8894f";
    ctx.beginPath();ctx.roundRect(-5,-7,10,14,2);ctx.fill();
    ctx.strokeStyle=link.color;ctx.lineWidth=1;ctx.stroke();
    ctx.strokeStyle="#593c55";line(-4,-2,4,-2);line(-4,2,4,2);
    ctx.restore();parent={x,y};
  }
  ctx.restore();
}
function drawDock(t) {
  ctx.save();
  ctx.translate(dock.x,dock.y);
  ctx.lineJoin="round";
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    ctx.fillStyle="#24394d";ctx.strokeStyle="#789eb0";ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(23,2);ctx.lineTo(50,2);ctx.lineTo(58,16);ctx.lineTo(41,21);ctx.lineTo(27,12);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#3b6977";ctx.fillRect(27,-11,23,14);ctx.fillRect(33,-21,7,12);
    ctx.strokeStyle="#a9bd9f";ctx.lineWidth=1;line(31,-8,46,-8);line(31,-4,46,-4);
    ctx.fillStyle="#d2eb97";ctx.fillRect(49,4,4,2);ctx.fillRect(40,10,4,2);
    ctx.restore();
  }
  const ready = run.cargo >= mission.cargo;
  const ring = ready ? "#a5ffe2" : "#a5deed";
  const glow=ctx.createRadialGradient(0,0,3,0,0,63);
  glow.addColorStop(0,ready?"#a2ffb550":"#7dddf533"); glow.addColorStop(1,"#a0ffe400");
  ctx.fillStyle=glow; ctx.fillRect(-64,-64,128,128);
  ctx.lineWidth=2; ctx.strokeStyle=ring;
  ctx.setLineDash([4,5]);
  circle(0,0,33+Math.sin(t*2)*2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle="#668c8a"; ctx.lineWidth=3;
  ctx.beginPath(); ctx.roundRect(-26,-12,52,22,6); ctx.stroke();
  ctx.fillStyle="#172c33"; ctx.fill();
  ctx.fillStyle="#091c29";ctx.fillRect(-15,-11,30,19);
  ctx.strokeStyle="#83a6b2";ctx.lineWidth=.8;line(-11,7,11,7);
  line(-11,-9,-11,6);line(11,-9,11,6);
  ctx.fillStyle="#dde9b6";
  for (const x of [-21,21]) { circle(x,-5,3); ctx.fill(); }
  ctx.strokeStyle="#72a1a2"; line(0,-12,0,-26); line(-16,-26,16,-26);
  label("回收站",0,2,"#e3fff0","center","700 11px system-ui");
  ctx.restore();
}

function drawArtifact(item,t) {
  if (item.taken) return;
  const bob = Math.sin(t*2+item.phase)*3;
  ctx.save(); ctx.translate(item.x,item.y+bob);
  const glow=ctx.createRadialGradient(0,0,1,0,0,28);
  const rare=item.value>100;
  glow.addColorStop(0,rare?"#dcadf687":"#ffda8d80"); glow.addColorStop(1,"#ffba6a00");
  ctx.fillStyle=glow; ctx.fillRect(-28,-28,56,56);
  ctx.strokeStyle=rare?"#fad1feb2":"#ffde9b71"; ctx.lineWidth=1;
  circle(0,0,18+Math.sin(t*3+item.phase)*2); ctx.stroke();
  ctx.rotate(.41+item.phase*.26+Math.sin(t+item.phase)*.16);
  const colors=ctx.createLinearGradient(-11,-11,12,12);
  colors.addColorStop(0,"#fff5cb"); colors.addColorStop(.28,"#eac283"); colors.addColorStop(.62,"#ae7651"); colors.addColorStop(1,"#563c38");
  ctx.fillStyle=colors;
  ctx.beginPath(); ctx.roundRect(-10,-12,20,24,4); ctx.fill();
  ctx.strokeStyle=rare?"#ffe2fe":"#ffecac"; ctx.stroke();
  ctx.strokeStyle="#744d33"; ctx.lineWidth=2; line(-8,-4,8,-4); line(-8,4,8,4);
  ctx.fillStyle=rare?"#ffd1e8":"#d2ffcd"; ctx.fillRect(-3,-1,6,2);
  if (rare) {
    ctx.rotate(-( .41+item.phase*.26+Math.sin(t+item.phase)*.16 ));
    label("✧",0,24,"#ffd7ff","center","700 13px system-ui");
  }
  ctx.restore();
}

function drawHazard(hazard,t) {
  const {x,y}=hazardAt(hazard,t);
  const r=hazard.r;
  UndertowStage.thermal(ctx,x,y,r,t,hazard.phase,selected);
  ctx.save(); ctx.translate(x,y);
  const hot=selected===2 ? "#ff839279" : "#ff926b77";
  const glow=ctx.createRadialGradient(0,0,2,0,0,r+14);
  glow.addColorStop(0,hot); glow.addColorStop(.63,"#e4624232"); glow.addColorStop(1,"#d34f2b00");
  ctx.fillStyle=glow; ctx.fillRect(-r-14,-r-14,r*2+28,r*2+28);
  ctx.strokeStyle="#ffad91a8"; ctx.lineWidth=1.2; ctx.setLineDash([4,4]);
  circle(0,0,r); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle="#ffb1849b";
  for (let ring=1;ring<=2;ring++) {
    ctx.beginPath();
    const progress=(t*.35+ring*.32)%1;
    ctx.arc(0,0,(.29+progress*.63)*r,t*1.2+ring,t*1.2+ring+2.2);
    ctx.stroke();
  }
  ctx.lineWidth=1.6; ctx.strokeStyle="#fff0c1";
  ctx.beginPath();ctx.moveTo(-r*.83,r*.21);ctx.lineTo(-r*.63,r*.42);ctx.lineTo(-r*.44,r*.17);ctx.stroke();
  ctx.restore();
}

function drawSub(t) {
  const s=run.ship;
  ctx.save();
  ctx.translate(s.x,s.y);
  if (run.shield>0) {
    ctx.strokeStyle="#bdfff1c7";ctx.lineWidth=2; circle(0,0,25+Math.sin(t*12)*1.5);ctx.stroke();
    ctx.fillStyle="#51ffe317";circle(0,0,25);ctx.fill();
  }
  if (run.pulseTimer>0) {
    const progress=1-run.pulseTimer/.9;
    ctx.strokeStyle="rgba(169,255,240,"+((1-progress)*.64)+")";
    ctx.lineWidth=3-progress*2; circle(0,0,27+progress*148); ctx.stroke();
  }
  ctx.rotate(s.heading);
  if (run.blink>0 && !reducedMotion) ctx.globalAlpha=.57+Math.sin(t*31)**2*.43;
  const beam=ctx.createLinearGradient(0,10,0,105);
  beam.addColorStop(0,"#f9ffe187"); beam.addColorStop(.4,"#9ef3db35"); beam.addColorStop(1,"#6bffdc00");
  ctx.fillStyle=beam; ctx.beginPath();ctx.moveTo(-9,9);ctx.lineTo(9,9);ctx.lineTo(48,101);ctx.lineTo(-48,101);ctx.fill();
  ctx.lineWidth=1;
  for (let i=0;i<9;i++) {
    const l=(i*.165+t*.82)%1, x=Math.sin(i*63+t)*12*l, y=-16-l*33;
    ctx.strokeStyle="rgba(192,255,247,"+(.55*(1-l))+")";
    circle(x,y,1+l*3);ctx.stroke();
  }
  const metal=ctx.createLinearGradient(-17,-13,18,18);
  metal.addColorStop(0,"#fff2c4"); metal.addColorStop(.29,"#e3ba7b");metal.addColorStop(.62,"#aa6745");metal.addColorStop(1,"#503d40");
  ctx.fillStyle="#233e4a"; ctx.strokeStyle="#eac681";
  for(const side of [-1,1]){
    ctx.beginPath();ctx.roundRect(side*13-4,-12,8,22,3);ctx.fill();ctx.stroke();
    ctx.fillStyle="#85e8da";ctx.fillRect(side*13-2,-12,4,3);ctx.fillStyle="#233e4a";
  }
  ctx.fillStyle=metal;
  ctx.beginPath();ctx.moveTo(-11,11);ctx.lineTo(-13,-5);ctx.lineTo(-7,-19);ctx.lineTo(7,-19);
  ctx.lineTo(13,-5);ctx.lineTo(11,11);ctx.quadraticCurveTo(10,18,0,21);ctx.quadraticCurveTo(-10,18,-11,11);
  ctx.fill();ctx.stroke();
  ctx.strokeStyle="#533d36";ctx.lineWidth=1;
  line(-10,-3,-6,13);line(10,-3,6,13);
  ctx.fillStyle="#fbea90";ctx.fillRect(-11,11,3,5);ctx.fillRect(8,11,3,5);
  ctx.fillStyle="#564a4a";ctx.fillRect(-6,-18,12,4);ctx.fillStyle="#bcb8ac";ctx.fillRect(-3,-17,6,2);
  ctx.strokeStyle="#442421";ctx.lineWidth=2;
  line(-8,7,8,7);line(-7,-9,7,-9);
  ctx.fillStyle="#132d3a";ellipse(0,6,7,8);ctx.fill();
  const glass=ctx.createRadialGradient(-2,8,1,0,6,8);
  glass.addColorStop(0,"#b5fff3");glass.addColorStop(.47,"#5cd4c6");glass.addColorStop(1,"#14636b");
  ctx.strokeStyle="#f6e3b8";ctx.lineWidth=1.2;
  ctx.fillStyle=glass;ellipse(0,6,5.6,6.7);ctx.fill();ctx.stroke();
  ctx.fillStyle="#fbffe5";circle(0,17,2.5);ctx.fill();
  ctx.restore();
}

function render() {
  if (!size.width || !size.height) return;
  ctx.setTransform(size.width/W,0,0,size.height/H,0,0);
  ctx.clearRect(0,0,W,H);
  const t=state==="menu" ? screenTime : state==="result" ? run.time+resultTime*.7 : run.time;
  UndertowStage.background(ctx,W,H,t,selected);
  drawWater(t);
  if (state==="play" && run.guide) {
    const s=run.ship;
    ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle="#a8ffe4ad";ctx.setLineDash([6,7]);ctx.lineDashOffset=-t*29;
    line(s.x,s.y,dock.x,dock.y+24);ctx.restore();
  }
  drawDock(t);
  run.hazards.forEach(hazard=>drawHazard(hazard,t));
  run.loot.forEach(item=>drawArtifact(item,t));
  if (state==="play" && target && near(run.ship.x,run.ship.y,target)>12) {
    ctx.strokeStyle="#c5fff194";ctx.lineWidth=1;
    circle(target.x,target.y,12);ctx.stroke();
    line(target.x-5,target.y,target.x+5,target.y);
    line(target.x,target.y-5,target.x,target.y+5);
  }
  if (!reducedMotion) UndertowStage.wake(ctx,run.wake,Math.max(t,run.time));
  drawCargo(t);
  for(const fx of run.recoveries)UndertowStage.flare(ctx,fx,run.ship,t);
  drawSub(t);
  if (!reducedMotion) UndertowStage.foreground(ctx,t,selected,run.ship.x);
  if(state==="result"&&get("modal").dataset.result==="win")UndertowStage.departure(ctx,dock.x,dock.y,t,resultTime);
  for (const spark of run.sparks) {
    ctx.globalAlpha=spark.life/spark.max;
    ctx.fillStyle=spark.color;
    circle(spark.x,spark.y,spark.r);ctx.fill();
  }
  for (const text of run.labels) {
    ctx.globalAlpha=Math.min(1,text.life*2);
    label(text.label,text.x,text.y,text.color,"center","700 16px ui-monospace");
  }
  ctx.globalAlpha=1;
}
function frame(now) {
  const dt = stepAt ? Math.min(.045,(now-stepAt)/1000) : 0;
  stepAt = now;
  if (!document.hidden) {
    if (state==="play") simulate(dt);
    if (state==="menu" && !reducedMotion) screenTime+=dt;
    if (state==="result" && !reducedMotion) resultTime+=dt;
    render();
  }
  requestAnimationFrame(frame);
}
controls();
requestAnimationFrame(frame);
