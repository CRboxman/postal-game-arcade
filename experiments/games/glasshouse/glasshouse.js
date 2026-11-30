"use strict";

const {get, load, save, audioReady, tone, audioControl} = Play;
const species = {
  fern:{label:"蕨", name:"银脉蕨", moisture:1, growth:2, terrain:"soil", color:"#c5efa3",
    hint:"入土。湿度至少 1 时生长，成熟后为上下左右的兰花遮荫。"},
  orchid:{label:"兰", name:"霞兰", moisture:2, growth:2, terrain:"soil", color:"#f6b3d4",
    hint:"入土。需湿度至少 2，且上下左右有成熟的蕨。"},
  lily:{label:"莲", name:"星睡莲", moisture:2, growth:2, terrain:"pool", color:"#f8edb8",
    hint:"种在水池。需湿度至少 2，开花后给相邻地块补湿。"}
};
const waterTool = {name:"浇水",hint:"中心湿度补满至 4，相邻四格补 2。每次工具动作推进一天。"};
const seasons = {
  cloud:{label:"薄云",symbol:"☁",loss:1}, hot:{label:"晴热",symbol:"☀",loss:2}, mist:{label:"凝露",symbol:"◆",loss:0}
};
const rooms = [
  {title:"苔光厅", copy:"先培育蕨和兰。原有一株成熟蕨类。", days:11, supply:{water:5,fern:2,orchid:2,lily:0},
   floor:[".....","....#",".....","#....","....."], planted:[[12,"fern"]], goal:{fern:2,orchid:1}, sky:["cloud","cloud","mist","cloud"]},
  {title:"镜池廊", copy:"让睡莲与兰花开在一起。晴热天蒸发更快。", days:16, supply:{water:7,fern:2,orchid:3,lily:3},
   floor:["..#..",".~~..",".....","..~~.","..#.."], planted:[[12,"fern"]], goal:{fern:2,orchid:2,lily:2}, sky:["cloud","cloud","mist","hot","cloud","mist"]},
  {title:"旱季阁", copy:"岩石截断漫灌，晴热更密集。借成年睡莲保湿。", days:20, supply:{water:8,fern:4,orchid:3,lily:3},
   floor:[".#..~",".~#..",".....","..#~.","~..#."], planted:[[6,"lily"]], goal:{fern:3,orchid:2,lily:2}, sky:["cloud","mist","hot","cloud","hot","mist"]}
];
const toolOrder = ["water","fern","orchid","lily"];
const alphabet = "ABCDE";
const weatherIcons = get("weather-icon");
const toolButtons = [...document.querySelectorAll("[data-tool]")];
const neighbors = Array.from({length:25},(_,i) => {
  const row=Math.floor(i/5), column=i%5;
  return [[row-1,column],[row+1,column],[row,column-1],[row,column+1]]
    .filter(([r,c])=>r>=0&&r<5&&c>=0&&c<5).map(([r,c])=>r*5+c);
});
let selected=0;
let room=rooms[0];
let session;
let mode="menu";
let tool="water";
let history=[];
let selectionButtons;
let goalWidgets={};
let visibleResult;
let hover = null;
let records=load("glasshouse-best",{});
if (!records || typeof records!=="object" || Array.isArray(records)) records={};
audioControl(get("sound"));

function newSession(template) {
  const spaces=template.floor.join("").split("").map(ch => ({
    terrain:ch==="~"?"pool":ch==="#"?"stone":"soil", moisture:ch==="~"?1:0, plant:null, progress:0
  }));
  for (const [index,plant] of template.planted) {
    spaces[index].plant=plant;
    spaces[index].progress=species[plant].growth;
  }
  return {spaces, supply:{...template.supply}, day:0};
}

function weather(day) { return seasons[room.sky[day % room.sky.length]]; }
function mature(space) { return space.plant && space.progress>=species[space.plant].growth; }
function shaded(index) {
  return neighbors[index].some(n=>session.spaces[n].plant==="fern"&&mature(session.spaces[n]));
}
function counts() {
  const total={fern:0,orchid:0,lily:0};
  for (const space of session.spaces) if (mature(space)) total[space.plant]++;
  return total;
}
function goalMet(grown) { return Object.entries(room.goal).every(([kind,amount])=>grown[kind]>=amount); }
function nearEnough(space,definition,index,shade) {
  return space.moisture>=definition.moisture && (space.plant!=="orchid" || shade[index]);
}
function message(copy, alert=false) {
  const banner=get("message");
  banner.textContent=copy;
  banner.classList.toggle("alert",alert);
}

const plots = Array.from({length:25},(_,i) => {
  const button=document.createElement("button");
  button.type="button";
  button.className="plot";
  const icon=document.createElement("canvas");
  icon.width=72;icon.height=72;
  icon.setAttribute("aria-hidden","true");
  const moisture=document.createElement("span");
  moisture.className="moist";
  moisture.setAttribute("aria-hidden","true");
  for(let n=0;n<4;n++) moisture.append(document.createElement("i"));
  const stage=document.createElement("span");
  stage.className="stage";
  stage.setAttribute("aria-hidden","true");
  button.append(icon,moisture,stage);
  button.onclick=()=>act(i);
  button.onpointerenter=event=>{if(event.pointerType==="mouse"){hover=i;showCoverage();}};
  button.onpointerleave=()=>{hover=null;showCoverage();};
  button.onfocus=()=>{if(button.matches(":focus-visible")){hover=i;showCoverage();}};
  button.onblur=()=>{hover=null;showCoverage();};
  get("garden").append(button);
  return {button,icon,moisture,stage};
});

function showCoverage() {
  const irrigating=tool==="water"&&hover!==null&&mode==="play"&&session.spaces[hover].terrain!=="stone";
  plots.forEach(({button},i)=>button.classList.toggle("cover",irrigating && session.spaces[i].terrain!=="stone" && (i===hover||neighbors[hover].includes(i))));
}

function renderGoals() {
  const grown=counts();
  for (const [kind,target] of Object.entries(room.goal)) {
    const widget=goalWidgets[kind];
    widget.value.textContent=grown[kind]+"/"+target;
    widget.root.setAttribute("aria-label",species[kind].name+" "+grown[kind]+"/"+target);
    widget.root.classList.toggle("complete",grown[kind]>=target);
  }
}
function buildGoals() {
  get("goals").replaceChildren();
  goalWidgets={};
  for (const kind of Object.keys(room.goal)) {
    const root=document.createElement("div");
    root.className="goal";
    const canvas=document.createElement("canvas");
    canvas.width=56;
    canvas.height=56;
    canvas.setAttribute("aria-hidden","true");
    const value=document.createElement("b");
    root.append(canvas,value);
    get("goals").append(root);
    goalWidgets[kind]={root,value};
    drawIcon(canvas,kind,2);
  }
}

function plotLabel(space,i) {
  const ground={stone:"岩石",pool:"水池",soil:"土床"}[space.terrain];
  const plant=space.plant ? "，"+species[space.plant].name+(mature(space)?"已成熟":"生长 "+space.progress+"/2") : "，空地";
  const water=space.terrain==="stone"?"":"，湿度 "+space.moisture;
  return alphabet[i%5]+(1+Math.floor(i/5))+" "+ground+plant+water+(shaded(i)?"，有蕨荫":"");
}
function render() {
  get("room-name").textContent=room.title;
  get("days").textContent="余 "+(room.days-session.day)+" 次";
  const sky=weather(session.day);
  get("forecast").textContent="下次 "+sky.label+" · 蒸发 "+sky.loss;
  get("weather").classList.toggle("hot",sky.loss===2);
  weatherIcons.textContent=sky.symbol;
  renderGoals();
  plots.forEach(({button,icon,moisture,stage},i)=>{
    const space=session.spaces[i];
    button.className="plot "+space.terrain;
    button.classList.toggle("wet",space.moisture>0);
    button.classList.toggle("shade",shaded(i));
    button.classList.toggle("bloom",Boolean(mature(space)));
    button.disabled=mode!=="play";
    button.setAttribute("aria-label",plotLabel(space,i));
    moisture.hidden=space.terrain==="stone";
    [...moisture.children].forEach((dot,j)=>dot.hidden=j>=space.moisture);
    stage.hidden=!space.plant;
    stage.textContent=mature(space)?"✦":space.progress+"/2";
    drawIcon(icon,space.terrain==="stone"?"stone":space.plant||space.terrain,space.progress,i);
  });
  toolButtons.forEach(button=>{
    const kind=button.dataset.tool;
    button.disabled=mode!=="play";
    button.setAttribute("aria-pressed",String(kind===tool));
    button.setAttribute("aria-label",(kind==="water"?"浇水":species[kind].name)+"，剩余 "+session.supply[kind]);
    button.querySelector("b").textContent=session.supply[kind];
  });
  get("wait").disabled=mode!=="play";
  get("undo").disabled=mode!=="play"||history.length===0;
  get("pause").disabled=mode!=="play"&&mode!=="paused";
  get("pause").setAttribute("aria-label",mode==="paused"?"继续":"暂停");
  get("pause").textContent=mode==="paused"?"▶":"Ⅱ";
  get("tool-detail").textContent=tool==="water"?waterTool.hint:species[tool].hint;
  showCoverage();
}
function chooseRoom(i) {
  selected=i;
  room=rooms[i];
  session=newSession(room);
  history=[];
  selectionButtons.forEach((button,j)=>button.setAttribute("aria-pressed",String(i===j)));
  get("room-detail").textContent=room.copy+(Number.isFinite(records[room.title])?" 最佳："+records[room.title]+" 次动作。":"");
  buildGoals();
  render();
}
selectionButtons=rooms.map((scenario,i)=>{
  const button=document.createElement("button");
  button.type="button";
  button.textContent=scenario.title;
  button.onclick=()=>chooseRoom(i);
  get("rooms").append(button);
  return button;
});

function selectTool(kind) {
  if (mode!=="play") return;
  audioReady();
  tool=kind;
  toolButtons.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.tool===tool)));
  get("tool-detail").textContent=kind==="water"?waterTool.hint:species[kind].hint;
  message(kind==="water"?"点一个地块，给它和相邻格浇水。":"已选 "+species[kind].name+"。点一块空地播种。");
  tone([[384,.14]],.03);
  showCoverage();
}

function actionError(space) {
  if (space.terrain==="stone") return "岩石不能种植或吸水。";
  if (session.supply[tool]<=0) return tool==="water"?"水壶已空。":"这种种子用完了。";
  if (tool==="water") return "";
  if (space.plant) return "这个地块已有植物。";
  if (space.terrain!==species[tool].terrain) return tool==="lily"?"睡莲只能种进水池。":"这颗种子要种进土床。";
  return "";
}
function restore(snapshot) {
  session=snapshot;
  mode="play";
  get("modal").hidden=true;
  render();
  message("已撤销。水、种子和植物状态均已恢复。");
  tone([[490,.19],[320,.2,.07]]);
}
function rewind() {
  if (!history.length || (mode!=="play"&&mode!=="result")) return;
  clearTimeout(visibleResult);
  restore(history.pop());
}
function copySession() {
  return {
    day:session.day,supply:{...session.supply},
    spaces:session.spaces.map(space=>({...space}))
  };
}
function irrigate(index) {
  session.spaces[index].moisture=4;
  for (const i of neighbors[index]) {
    const cell=session.spaces[i];
    if (cell.terrain!=="stone") cell.moisture=Math.min(4,cell.moisture+2);
  }
}
function advance() {
  const shade=session.spaces.map((_,idx)=>shaded(idx));
  const blossomed=[];
  const sky=weather(session.day);
  session.day++;
  for (const [i,space] of session.spaces.entries()) {
    if (space.plant && !mature(space)) {
      const definition=species[space.plant];
      if (nearEnough(space,definition,i,shade)) {
        space.progress++;
        if (mature(space)) blossomed.push(i);
      }
    }
    if (space.terrain!=="stone") space.moisture=Math.max(space.terrain==="pool"?1:0,space.moisture-sky.loss);
  }
  for (const [i,space] of session.spaces.entries()) {
    if (space.plant!=="lily" || !mature(space)) continue;
    for (const neighbor of neighbors[i]) {
      const bed=session.spaces[neighbor];
      if (bed.terrain!=="stone") bed.moisture=Math.max(bed.moisture,1);
    }
  }
  return blossomed;
}
function afterAction(blossomed,space,i) {
  if (blossomed.length) {
    const names=blossomed.map(n=>species[session.spaces[n].plant].name);
    message(names.join("、")+"成熟了！");
    blossomed.forEach(n=>particles(n,species[session.spaces[n].plant].color,10));
    tone([[520,.3],[656,.28,.09],[783,.41,.17]],.055);
  } else if (i===null) {
    message("又过了一天。植物会按湿度和荫蔽继续生长。");
    tone([[410,.21],[540,.19,.09]],.034);
  } else if (tool==="water") {
    message("水汽沿相邻格散开。");
    particles(i,"#a9f3e7",6);
    tone([[470,.19],[614,.21,.05]],.04);
  } else if (tool==="orchid"&&!shaded(i)) {
    message("霞兰已入土，还缺相邻的成熟蕨类。");
    tone([[315,.18],[430,.2,.08]],.04);
  } else if (space.moisture<species[tool].moisture&&!space.progress) {
    message(species[tool].name+"已播种，下一步记得补水。");
    tone([[315,.18],[430,.2,.08]],.04);
  } else {
    message(species[tool].name+"已播种。");
    tone([[315,.18],[430,.2,.08]],.04);
  }
}
function act(i) {
  if (mode!=="play") return;
  const space=session.spaces[i];
  const invalid=actionError(space);
  if (invalid) {
    message(invalid,true);
    tone([[220,.15]],.034);
    return;
  }
  audioReady();
  history.push(copySession());
  session.supply[tool]--;
  if (tool==="water") irrigate(i);
  else space.plant=tool;
  commitDay(i);
}
function waitOneDay() {
  if (mode!=="play") return;
  audioReady();
  history.push(copySession());
  commitDay(null);
}
function commitDay(i) {
  const blossomed=advance();
  afterAction(blossomed,i===null?null:session.spaces[i],i);
  const grown=counts();
  const done=goalMet(grown);
  if (done || session.day>=room.days) {
    mode="settling";
    visibleResult=window.setTimeout(()=>result(done,grown),done?730:180);
  }
  render();
}
function result(won,grown) {
  mode="result";
  get("modal-eyebrow").textContent=room.title+" · 培育笔记";
  get("modal-title").textContent=won?"满室花开":"培育期已结束";
  const needs=Object.entries(room.goal).filter(([kind,n])=>grown[kind]<n)
    .map(([kind,n])=>species[kind].name+" "+(n-grown[kind])+" 株");
  get("modal-text").textContent=won?"植株已开齐，温室恢复了生机。":"仍缺 "+needs.join("、")+"。可以撤销最后一步，或重新安排种植。";
  const note=get("result-note");
  note.hidden=!won;
  if (won) {
    const best=!Number.isFinite(records[room.title])||session.day<records[room.title];
    if (best) {
      records[room.title]=session.day;
      save("glasshouse-best",records);
    }
    note.textContent=(best?"新纪录 · ":"本轮 · ")+session.day+" 次行动";
  }
  get("modal-primary").textContent=won&&selected<rooms.length-1?"进入下一间温室":"重开本间";
  get("modal-primary").onclick=()=>{if(won&&selected<rooms.length-1)chooseRoom(selected+1);start();};
  get("modal-undo").hidden=won;
  get("modal").hidden=false;
  render();
  get("modal-primary").focus({preventScroll:true});
  tone(won?[[392,.45],[494,.43,.17],[659,.58,.26]]:[[330,.3],[220,.42,.2]]);
}
function start() {
  audioReady();
  clearTimeout(visibleResult);
  session=newSession(room);
  history=[];
  mode="play";
  tool="water";
  get("modal").hidden=true;
  get("lobby").hidden=true;
  message("先选种子播种，再浇水促进生长。");
  render();
  get("garden").querySelector("button").focus({preventScroll:true});
  tone([[328,.3],[493,.44,.16]]);
}
function pause(force=false) {
  if (mode==="paused"&&!force) {
    mode="play";
    get("modal").hidden=true;
    render();
    toolButtons.find(button=>button.dataset.tool===tool).focus({preventScroll:true});
    return;
  }
  if(mode!=="play")return;
  mode="paused";
  get("modal-eyebrow").textContent=room.title;
  get("modal-title").textContent="暂停培育";
  get("modal-text").textContent="继续后回到本次培育进度。";
  get("result-note").hidden=true;
  get("modal-undo").hidden=true;
  get("modal-primary").textContent="继续培育";
  get("modal-primary").onclick=()=>pause();
  get("modal").hidden=false;
  render();
  get("modal-primary").focus({preventScroll:true});
}
function close() {
  clearTimeout(visibleResult);
  mode="menu";
  tool="water";
  get("modal").hidden=true;
  get("lobby").hidden=false;
  chooseRoom(selected);
  message("先选工具，再点地块。");
  get("start").focus({preventScroll:true});
}
get("start").onclick=start;
get("pause").onclick=()=>pause();
get("wait").onclick=waitOneDay;
get("undo").onclick=()=>{rewind();toolButtons.find(button=>button.dataset.tool===tool).focus({preventScroll:true});};
get("modal-undo").onclick=()=>{rewind();toolButtons.find(button=>button.dataset.tool===tool).focus({preventScroll:true});};
get("modal-back").onclick=close;
toolButtons.forEach(button=>{
  const kind=button.dataset.tool;
  button.onclick=()=>selectTool(kind);
  drawIcon(button.querySelector("canvas"),kind,2);
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&(mode==="play"||mode==="paused")){pause();return;}
  if(mode!=="play")return;
  const idx=["1","2","3","4"].indexOf(event.key);
  if(idx>=0)selectTool(toolOrder[idx]);
  if(event.key==="5")waitOneDay();
  if(event.key.toLowerCase()==="z"&&event.shiftKey===false){event.preventDefault();rewind();}
  const current=plots.findIndex(({button})=>button===document.activeElement);
  const delta={ArrowUp:-5,ArrowDown:5,ArrowLeft:-1,ArrowRight:1}[event.key];
  if(current>=0&&delta&&neighbors[current].includes(current+delta)){
    event.preventDefault();
    plots[current+delta].button.focus({preventScroll:true});
  }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause(true);});

function particles(i,color,count) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const effects=get("effects");
  const area=effects.getBoundingClientRect(), box=plots[i].button.getBoundingClientRect();
  const x=box.x-area.x+box.width/2, y=box.y-area.y+box.height/2;
  for (let k=0;k<count;k++) {
    const petal=document.createElement("i");
    petal.className="petal";
    petal.style.left=x+"px";
    petal.style.top=y+"px";
    petal.style.setProperty("--px",(-50+Math.random()*100).toFixed(1)+"px");
    petal.style.setProperty("--py",(-35-Math.random()*75).toFixed(1)+"px");
    petal.style.setProperty("--rot",(70+Math.random()*220).toFixed(0)+"deg");
    petal.style.setProperty("--color",color);
    petal.addEventListener("animationend",()=>petal.remove(),{once:true});
    effects.append(petal);
  }
}
function droplet(ctx,x,y,s) {
  const dawn=ctx.createLinearGradient(x-s,y-s,x+s,y+s);
  dawn.addColorStop(0,"#f2ffeb");dawn.addColorStop(.28,"#c1f4e6");
  dawn.addColorStop(.65,"#59bda5");dawn.addColorStop(1,"#206a70");
  ctx.beginPath();ctx.moveTo(x,y-s);
  ctx.bezierCurveTo(x-s*.1,y-s*.47,x-s*.83,y-s*.02,x-s*.76,y+s*.36);
  ctx.bezierCurveTo(x-s*.64,y+s*1.17,x+s*.68,y+s*1.17,x+s*.76,y+s*.34);
  ctx.bezierCurveTo(x+s*.81,y-s*.04,x+s*.15,y-s*.66,x,y-s);
  ctx.closePath();ctx.fillStyle=dawn;ctx.fill();ctx.strokeStyle="#e9fff6";ctx.lineWidth=1;ctx.stroke();
}
function leaf(ctx,x,y,angle,length,width,colors) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const tint=ctx.createLinearGradient(0,-width,0,width);
  tint.addColorStop(0,colors[0]);tint.addColorStop(.5,colors[1]);tint.addColorStop(1,colors[2]);
  ctx.fillStyle=tint;ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(length*.25,-width,length*.8,-width*.64,length,0);
  ctx.bezierCurveTo(length*.68,width*.66,length*.26,width,0,0);
  ctx.fill();
  ctx.strokeStyle="#fff3bc58";ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(1,0);ctx.quadraticCurveTo(length*.6,.8,length*.92,0);ctx.stroke();
  ctx.restore();
}
function petalShape(ctx,x,y,a,len,width,colors,alpha=1) {
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha=alpha;
  const g=ctx.createLinearGradient(0,0,len,0);
  g.addColorStop(0,colors[0]);g.addColorStop(.55,colors[1]);g.addColorStop(1,colors[2]);
  ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(-2,0);
  ctx.bezierCurveTo(len*.24,-width,len*.89,-width*.9,len,0);
  ctx.bezierCurveTo(len*.8,width*.89,len*.17,width,-2,0);
  ctx.fill();ctx.strokeStyle=colors[2]+"9a";ctx.lineWidth=.7;ctx.stroke();
  ctx.restore();
}
function stem(ctx,x,y,topX,topY) {
  ctx.strokeStyle="#b2b96d";ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x,y);
  ctx.quadraticCurveTo(x-6,y-14,topX,topY);ctx.stroke();
}
function baseShadow(ctx) {
  const shade=ctx.createRadialGradient(36,53,3,36,53,27);
  shade.addColorStop(0,"#07130ad8");shade.addColorStop(1,"#06130a00");
  ctx.save();ctx.scale(1,.57);
  ctx.fillStyle=shade;
  ctx.beginPath();ctx.ellipse(36,91,28,19,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function iconFern(ctx,stage,variation) {
  baseShadow(ctx);
  const greens=["#f3e8a2","#83b863","#335d49"];
  for (let frond=0;frond<(stage===2?5:3);frond++) {
    ctx.save();ctx.translate(36,55);ctx.rotate((-1.05+frond*(stage===2?.53:1.03))+(variation%4-1.5)*.06);
    const length=(stage===2?39:25)-(frond%2)*6;
    const path=(p)=>Math.sin(p*2.3)*4;
    ctx.strokeStyle="#d6e9a6";ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(0,1);ctx.quadraticCurveTo(2,-length*.5,path(1),-length);ctx.stroke();
    for(let j=1;j<8;j++) {
      const p=j/8, x=path(p)*p, y=-length*p, l=(1-p)*10+2;
      leaf(ctx,x,y,-2.4,l,1.9+(1-p),greens);
      leaf(ctx,x,y,-.73,l,1.9+(1-p),greens);
    }
    leaf(ctx,path(.93),-length*.94,-1.62,6,2,greens);
    ctx.restore();
  }
}
function iconOrchid(ctx,stage,variation) {
  baseShadow(ctx);
  const x=38+(variation%5-2)*1.2;
  stem(ctx,36,59,x,stage===2?24:33);
  leaf(ctx,36,55,-2.64,24,7,["#bada81","#568950","#284936"]);
  leaf(ctx,37,53,-.49,24,7,["#bada81","#639958","#305743"]);
  if (stage<2) {
    petalShape(ctx,x,35,-1.42,17,9,["#84355b","#c5789e","#f6bfd4"]);
    return;
  }
  for (const ring of [{x, y:25, scale:1}, {x:x-17,y:37,scale:.63}]) {
    for (let j=0;j<5;j++) {
      petalShape(ctx,ring.x,ring.y,j*1.256-.26,(j%2===1?15:17)*ring.scale,9*ring.scale,["#783c77","#d875ab","#ffdab9"]);
    }
    petalShape(ctx,ring.x,ring.y,1.47,11*ring.scale,6*ring.scale,["#642f58","#a74a79","#f5a8b9"]);
    ctx.fillStyle="#ffe9a2";ctx.beginPath();ctx.arc(ring.x,ring.y-1,2.7*ring.scale,0,Math.PI*2);ctx.fill();
  }
}
function iconLily(ctx,stage) {
  const ellipse=ctx.createRadialGradient(32,43,2,32,43,26);
  ellipse.addColorStop(0,"#c9e889");ellipse.addColorStop(.65,"#63996a");ellipse.addColorStop(1,"#2f6260");
  ctx.fillStyle=ellipse;
  ctx.beginPath();ctx.moveTo(0+35,45);ctx.ellipse(35,46,26,17,0,.4,6.02);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#d3e4a378";ctx.lineWidth=1;ctx.stroke();
  for(let i=0;i<5;i++){
    const a=.52+i*1.1;
    ctx.beginPath();ctx.moveTo(35,45);ctx.lineTo(35+Math.cos(a)*24,46+Math.sin(a)*16);ctx.stroke();
  }
  if(stage<2) {
    petalShape(ctx,40,41,-1.45,17,8,["#796571","#d2aead","#fff1b6"]);
    return;
  }
  for(let n=0;n<8;n++) petalShape(ctx,38,39,n*.79+.22,21,7.6,["#534b81","#a191b5","#f1d7dc"],.91);
  for(let n=0;n<7;n++) petalShape(ctx,38,38,n*.90-.27,15,6.2,["#bf70a0","#f7c9c1","#fff7d4"]);
  const sun=ctx.createRadialGradient(37,37,1,38,38,5);
  sun.addColorStop(0,"#fff9bd");sun.addColorStop(1,"#f09a53");
  ctx.fillStyle=sun;ctx.beginPath();ctx.arc(38,38,5,0,Math.PI*2);ctx.fill();
}
function iconRock(ctx,idx) {
  baseShadow(ctx);
  const h=idx%4-2;
  const colors=ctx.createLinearGradient(22,18,55,57);
  colors.addColorStop(0,"#d1c6a0");colors.addColorStop(.44,"#89917b");colors.addColorStop(1,"#383e37");
  ctx.fillStyle=colors;ctx.beginPath();
  ctx.moveTo(11,50);ctx.lineTo(19,32+h);ctx.lineTo(32,23+h);ctx.lineTo(49,27);ctx.lineTo(59,47);
  ctx.lineTo(50,56);ctx.lineTo(24,58);ctx.closePath();ctx.fill();ctx.strokeStyle="#a8aa8c";ctx.stroke();
  ctx.strokeStyle="#404b3a";ctx.beginPath();ctx.moveTo(17,48);ctx.lineTo(29,43);ctx.lineTo(38,31);ctx.lineTo(49,33);ctx.stroke();
  leaf(ctx,26,54,-2.65,11,4,["#cbe383","#71935b","#465a3b"]);
  leaf(ctx,28,54,-.63,14,5,["#dce98b","#829953","#405c41"]);
}
function drawIcon(canvas,kind,stage=0,idx=0) {
  const pen=canvas.getContext("2d");
  pen.setTransform(canvas.width/72,0,0,canvas.height/72,0,0);
  pen.clearRect(0,0,72,72);
  if (kind==="water") { droplet(pen,35,34,20); return; }
  if (kind==="stone") { iconRock(pen,idx);return; }
  if (kind==="pool") {
    pen.strokeStyle="#c0e9bb8c";pen.lineWidth=1;pen.beginPath();pen.ellipse(35,37,18,10,0,0,Math.PI*2);pen.stroke();
    pen.beginPath();pen.ellipse(35,37,10,5,0,.4,4.58);pen.stroke();return;
  }
  if (!species[kind]) return;
  if (stage===0) {
    baseShadow(pen);stem(pen,35,52,36,38);
    leaf(pen,36,43,-2.27,13,5,["#e8e2a0","#a4b365","#557654"]);
    leaf(pen,35,43,-.78,13,5,["#eef0ac","#b7c77a","#64864e"]);
    return;
  }
  if (kind==="fern") iconFern(pen,stage,idx);
  if (kind==="orchid") iconOrchid(pen,stage,idx);
  if (kind==="lily") iconLily(pen,stage);
}
chooseRoom(0);
