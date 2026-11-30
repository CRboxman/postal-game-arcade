"use strict";

const {get,load,save,audioReady,tone,audioControl}=Play;
const surface=get("counter");
const pen=surface.getContext("2d");
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
const herbs = {
  black:{name:"红茶",color:"#a64d36"},
  oolong:{name:"乌龙",color:"#bb8655"},
  green:{name:"绿茶",color:"#81a26b"}
};
const accents={
  osmanthus:{name:"桂花",color:"#e5ae55"},
  citrus:{name:"橙露",color:"#e98b46"},
  mint:{name:"薄荷",color:"#6d9d85"}
};
const station=[
  {name:"山雾站", label:"第一天", description:"浓淡与杯量各自决定。"},
  {name:"石桥站", label:"第二天", description:"冰热和配料开始影响订单。"},
  {name:"灯河站", label:"第三天", description:"熟客回访，部分下单要求已改变。"}
];
const orders=[
  [
    {guest:0,name:"淡香乌龙",base:"oolong",bud:"osmanthus",signature:true,temperature:"warm", strength:.32,volume:.9,patience:43},
    {guest:1,name:"半杯浓红",base:"black",bud:"",temperature:"warm",strength:.84,volume:.49,patience:42},
    {guest:2,name:"橙露冷绿",base:"green",bud:"citrus",temperature:"iced",strength:.50,volume:.75,patience:38}
  ],
  [
    {guest:3,name:"清凉绿茶",base:"green",bud:"mint",signature:true,temperature:"iced",strength:.38,volume:.91,patience:39},
    {guest:0,name:"今日想喝厚一点",base:"oolong",bud:"osmanthus",temperature:"warm",strength:.71,volume:.76,patience:38},
    {guest:4,name:"橙红热饮",base:"black",bud:"citrus",temperature:"warm",strength:.62,volume:.91,patience:35}
  ],
  [
    {guest:5,name:"半杯红茶",base:"black",bud:"osmanthus",signature:true,temperature:"warm",strength:.55,volume:.52,patience:34},
    {guest:2,name:"轻一点，多倒一点",base:"green",bud:"citrus",temperature:"iced",strength:.31,volume:.94,patience:31},
    {guest:6,name:"纯乌龙冷杯",base:"oolong",bud:"",temperature:"iced",strength:.77,volume:.67,patience:30}
  ]
];
const visitors=["雾站邮差","背琴旅客","山路测绘员","河边卖花人","骑车邮商","灯塔守夜人","早班乘务员"];
const maxStrength=1.4;
const maxVolume=1.15;
const canvasSize={width:0,height:0};
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function text(id,value){const node=get(id); if(node.textContent!==value)node.textContent=value;}
let day=0, orderIndex=0, mode="menu", pausedFrom="work", time=0, lastTick=0, uiClock=0;
let held=null, shift, tea, delivery;
let profile=load("mist-stop-progress",{});
if(!profile||typeof profile!=="object"||Array.isArray(profile))profile={};
profile={
  coins:clamp(Number(profile.coins)||0,0,1000000),
  unlocked:clamp(Math.floor(Number(profile.unlocked)||0),0,2),
  theme:clamp(Math.floor(Number(profile.theme)||0),0,2),
  themes:Array.isArray(profile.themes)?[0,...profile.themes.filter(v=>v===1||v===2)]:[0],
  best:Array.isArray(profile.best)?profile.best.slice(0,3):[],
  stamps:Array.isArray(profile.stamps)?profile.stamps.filter(x=>[0,3,5].includes(x)):[]
};
const themeCost=[0,27,51];
const themeNames=["原木车窗","松叶绿帘","灯河铜边"];
const dayButtons=station.map((stop,i)=>{
  const button=document.createElement("button");
  button.type="button";
  button.textContent=stop.label;
  button.addEventListener("click",()=>chooseDay(i));
  get("days-choice").append(button);
  return button;
});
const materialButtons=[];
function addMaterials(node,items,group){
  for(const [key,entry] of Object.entries(items)){
    const button=document.createElement("button");
    button.type="button";
    button.dataset[group]=key;
    button.style.setProperty("--chip",entry.color);
    const icon=document.createElement("b");
    icon.setAttribute("aria-hidden","true");
    const label=document.createElement("span");
    label.textContent=entry.name;
    button.append(icon,label);
    button.addEventListener("click",()=>group==="base"?pickTea(key):pickFlavor(key));
    node.append(button);
    materialButtons.push(button);
  }
}
addMaterials(get("teas"),herbs,"base");
addMaterials(get("flavors"),accents,"bud");
audioControl(get("sound"));

function order(){return orders[day][orderIndex];}
function freshTea(){
  return {base:"oolong", selected:false, bud:"", temperature:"warm",strength:0,volume:0,tip:0};
}
function freshShift(){
  return {happy:0,coins:0,waste:0,ingredients:0,elapsed:0,settled:false,checks:[],stamps:[]};
}
function fit(){
  const box=surface.getBoundingClientRect();
  const scale=Math.min(devicePixelRatio||1,1.75);
  const width=Math.round(box.width*scale),height=Math.round(box.height*scale);
  if(width<1||height<1||(width===canvasSize.width&&height===canvasSize.height))return;
  surface.width=width;surface.height=height;canvasSize.width=width;canvasSize.height=height;
}
new ResizeObserver(fit).observe(surface);
fit();

function cupMl(v){return Math.round(v*22)*10;}
function ticket(){
  const o=order();
  const steep=o.strength<.42?"清淡":o.strength>=.68?"浓":"中等浓度";
  const cup=o.volume<.60?"半杯":o.volume>=.88?"满杯":"七分杯";
  const accent=o.signature?"原味可交":o.bud?accents[o.bud].name:"无配料";
  text("guest-name",visitors[o.guest]);text("ticket-no",String(orderIndex+1).padStart(2,"0"));
  text("ticket-title",o.name);
  text("ticket-notes",herbs[o.base].name+" · "+steep+" · "+cup+" · "+accent+" · "+(o.temperature==="iced"?"冰":"热"));
  get("ticket-option").hidden=!o.signature;
  text("ticket-option",o.signature?accents[o.bud].name+"招牌 · 料费 3 · "+(profile.stamps.includes(o.guest)?"已收印":"91 分收印"):"");
  get("str-target").style.left=(o.strength/maxStrength*100)+"%";
  get("vol-target").style.left=(o.volume/maxVolume*100)+"%";
}
function setFeel(notification=""){
  const node=get("feel");
  node.textContent=notification;node.hidden=!notification;
}
function menuStats(){
  const saved=profile.best[day];
  const summary=Number.isFinite(saved)?" · 最高 "+saved+"/3 单满意":"";
  text("day-copy",station[day].description+summary+" · 招牌印 "+profile.stamps.length+"/3");
  const shop=get("theme");
  const next=(profile.theme+1)%themeNames.length;
  const owned=profile.themes.includes(next);
  shop.hidden=profile.coins<themeCost[1]&&!profile.themes.includes(1);
  shop.disabled=!owned&&profile.coins<themeCost[next];
  shop.textContent=owned?"切换至"+themeNames[next]:"购买"+themeNames[next]+" · "+themeCost[next]+" 茶币";
  get("theme-default").hidden=profile.theme===0||next===0;
}
function chooseDay(i){
  if(i>profile.unlocked)return;
  day=i;orderIndex=0;tea=freshTea();
  dayButtons.forEach((button,j)=>{
    button.disabled=j>profile.unlocked;
    button.setAttribute("aria-pressed",String(j===day));
    button.setAttribute("aria-label",station[j].label+(j>profile.unlocked?"，完成前一天解锁":""));
  });
  ticket();menuStats();update();
}
function update(){
  const inWork=mode==="work";
  text("shift-label",station[day].name);
  const remaining=mode==="work"?Math.max(0,Math.ceil(order().patience-shift.elapsed)):null;
  text("order-count","订单 "+(orderIndex+1)+"/3"+(remaining===null?"":" · "+remaining+"秒"));
  text("till-label","余额 "+profile.coins+(shift?.coins&&mode!=="result"&&mode!=="menu"?" ＋"+shift.coins:""));
  text("strength",Math.round(tea.strength*100)+"%");
  text("volume",cupMl(tea.volume)+" ml");
  get("str-bar").style.transform="scaleX("+tea.strength/maxStrength+")";
  get("vol-bar").style.transform="scaleX("+tea.volume/maxVolume+")";
  get("state-readout").hidden=mode==="menu";
  get("pause").disabled=!["work","paused","delivery"].includes(mode);
  get("pause").textContent=mode==="paused"?"▶":"Ⅱ";
  get("pause").setAttribute("aria-label",mode==="paused"?"继续":"暂停");
  for(const btn of materialButtons){
    const base=btn.dataset.base;
    btn.disabled=!inWork||held!==null||(base&&(tea.strength>.04||tea.volume>0));
    btn.setAttribute("aria-pressed",String(base?tea.selected&&tea.base===base:tea.bud===btn.dataset.bud));
  }
  get("steep").disabled=!inWork||!tea.selected||tea.volume>0||held?.key==="pour";
  get("pour").disabled=!inWork||tea.strength<.09||held?.key==="steep";
  get("serve").disabled=!inWork||held!==null||tea.volume<.11;
  get("discard").disabled=!inWork||held!==null||(!tea.selected&&tea.volume===0&&!tea.bud&&tea.temperature==="warm");
  get("temperature").disabled=!inWork||held!==null;
  get("temperature").setAttribute("aria-pressed",String(tea.temperature==="iced"));
  text("temperature",tea.temperature==="iced"?"冰杯":"热杯");
  get("steep").setAttribute("aria-pressed",String(held?.key==="steep"));
  get("pour").setAttribute("aria-pressed",String(held?.key==="pour"));
}
function firstOrder(){
  tea=freshTea();
  delivery=null;
  shift.elapsed=0;
  setFeel();
  ticket();
  get("ticket").hidden=false;
  text("method","选底茶，长按泡茶；刻度线是订单目标。");
  tone([[330,.25],[523,.3,.11]],.04);
  update();
}
function start(){
  audioReady();
  orderIndex=0;
  shift=freshShift();
  mode="work";
  uiClock=0;
  get("lobby").hidden=true;
  get("modal").hidden=true;
  firstOrder();
}
function pickTea(key){
  if(mode!=="work"||held||tea.strength>.04||tea.volume>0)return;
  audioReady();tea.base=key;tea.selected=true;
  text("method","按住滤篮，达到目标浓度后放手。");
  tone([[516,.18]],.033);update();
}
function pickFlavor(key){
  if(mode!=="work"||held)return;
  audioReady();tea.bud=tea.bud===key?"":key;
  text("method",tea.bud?accents[tea.bud].name+"已备好。":"配料已移除。");
  tone([[429,.20],[659,.16,.07]],.036);update();
}
function changeTemperature(){
  if(mode!=="work"||held)return;
  tea.temperature=tea.temperature==="warm"?"iced":"warm";
  audioReady();
  text("method",tea.temperature==="iced"?"加冰会改变顾客对冷热的评价。":"已选热杯。");
  tone(tea.temperature==="iced"?[[860,.15],[678,.23,.08]]:[[365,.2]],.034);update();
}
function abandonCup(){
  if(mode!=="work"||held)return;
  const used=tea.strength>.06||tea.volume>0;
  if(used){shift.waste+=2;shift.elapsed+=1.7;}
  tea=freshTea();
  text("method",used?"换杯耗 2 茶币和少量时间。":"空杯已备好。");
  audioReady();tone([[192,.16]],.038);update();
}
function beginHold(key,id){
  if(mode!=="work"||held||get(key).disabled)return false;
  audioReady();held={key,id};
  tone(key==="steep"?[[205,.26],[320,.3,.1]]:[[392,.24],[613,.2,.08]],.038);
  text("method",key==="steep"?"松手停止萃取。":"松手就会断流，可以短按补量。");
  update();
  return true;
}
function endHold(id,quiet=false){
  if(!held||held.id!==id)return;
  const old=held.key;
  held=null;
  if(!quiet) {
    tone(old==="steep"?[[430,.19]]:[[698,.18]],.035);
    text("method",old==="steep"?"浓度留在壶里。现在可以按住倒茶。":"已断流；可少量补杯或交杯。");
  }
  update();
}
for(const key of ["steep","pour"]){
  const button=get(key);
  button.addEventListener("pointerdown",event=>{
    if(event.button!==0 || !beginHold(key,event.pointerId))return;
    button.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  button.addEventListener("pointerup",event=>endHold(event.pointerId));
  button.addEventListener("pointercancel",event=>endHold(event.pointerId,true));
  button.addEventListener("lostpointercapture",event=>endHold(event.pointerId,true));
  button.addEventListener("keydown",event=>{
    if(event.code!=="Space"&&event.code!=="Enter")return;
    event.preventDefault();if(!event.repeat)beginHold(key,"key-"+event.code);
  });
  button.addEventListener("keyup",event=>{
    if(event.code!=="Space"&&event.code!=="Enter")return;
    event.preventDefault();endHold("key-"+event.code);
  });
}

surface.addEventListener("pointerdown",event=>{
  if(event.button!==0||mode!=="work")return;
  const bounds=surface.getBoundingClientRect();
  const x=(event.clientX-bounds.left)*400/bounds.width;
  const y=(event.clientY-bounds.top)*620/bounds.height;
  const tool=y>=295&&y<=393 ? (x<=113?"steep":x>=303?"pour":null) : null;
  if(tool&&beginHold(tool,event.pointerId)){
    surface.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
});
surface.addEventListener("pointerup",event=>endHold(event.pointerId));
surface.addEventListener("pointercancel",event=>endHold(event.pointerId,true));
surface.addEventListener("lostpointercapture",event=>endHold(event.pointerId,true));

function evaluate(o,timeout){
  if(timeout)return {score:0,price:0,ingredientCost:0,stamp:null,happy:false,note:"旅客已离站，订单没有交付。"};
  let score=100;
  const reasons=[];
  if(tea.base!==o.base){score-=25;reasons.push("底茶不符");}
  const standard=o.signature&&!tea.bud;
  if(tea.bud!==o.bud&&!standard){score-=18;reasons.push(o.bud?"花香有出入":"加了不需要的料");}
  if(tea.temperature!==o.temperature){score-=18;reasons.push("冰热不符");}
  const deltaStrength=tea.strength-o.strength;
  const deltaVolume=tea.volume-o.volume;
  score-=Math.round(Math.max(0,Math.abs(deltaStrength)-.08)*62);
  score-=Math.round(Math.max(0,Math.abs(deltaVolume)-.069)*69);
  if(Math.abs(deltaStrength)>.14)reasons.push(deltaStrength>0?"偏浓":"偏淡");
  if(Math.abs(deltaVolume)>.126)reasons.push(deltaVolume>0?"杯量偏多":"杯量偏少");
  score=clamp(score,0,standard?90:100);
  const quick=shift.elapsed<=o.patience*.43;
  const happy=score>=75;
  const tip=score>=91?4:happy&&quick?2:0;
  const ingredientCost=o.signature&&tea.bud?3:0;
  const stamp=o.signature&&tea.bud===o.bud&&score>=91?o.guest:null;
  return {score,happy,ingredientCost,stamp,price:happy?8+tip:score>=55?4:0,
    note:(reasons.length?reasons.join("、"):standard?"原味合宜":"正合口味")+" · "+score+" 分"+(tip?" · 小费 "+tip:"")+
      (ingredientCost?" · 料费 "+ingredientCost:"")+(stamp!==null?" · 招牌印":"")};
}
function serve(timeout=false){
  if(mode!=="work"||(!timeout&&(held||tea.volume<.11)))return;
  if(held)endHold(held.id,true);
  const outcome=evaluate(order(),timeout);
  mode="delivery";
  get("ticket").hidden=false;
  delivery={elapsed:0,...outcome,timeout,posted:false};
  text("method",timeout?"本单未交付。":"杯子从茶案递出。");
  if(!timeout)tone([[520,.21],[750,.26,.13]],.053);
  update();
}
function showResult(){
  if(shift.settled)return;
  shift.settled=true;
  const net=shift.coins-shift.waste-shift.ingredients;
  const priorStamps=profile.stamps.length;
  profile.stamps=[...new Set([...profile.stamps,...shift.stamps])];
  profile.coins=Math.max(0,profile.coins+net);
  if(!Number.isFinite(profile.best[day])||shift.happy>profile.best[day])profile.best[day]=shift.happy;
  if(shift.happy>=2&&day<2)profile.unlocked=Math.max(profile.unlocked,day+1);
  save("mist-stop-progress",profile);
  mode="result";
  get("ticket").hidden=true;
  setFeel();
  text("modal-top",station[day].name+" · 今日收据");
  text("modal-title",shift.happy>=2?"营业完成":"明日再开一班");
  text("modal-copy",shift.happy+"/3 单满意 · 收入 "+shift.coins+" 茶币 · 料费 "+shift.ingredients+
    " · 重做损耗 "+shift.waste+" · 净额 "+net+"。");
  const detail=get("modal-detail");
  detail.hidden=false;
  const newStamps=profile.stamps.length-priorStamps;
  detail.textContent=shift.checks.map(n=>n.score+"分").join(" · ")+(newStamps?"。新增 "+newStamps+" 枚招牌印":"")+
    (shift.happy>=2&&day<2?"。下一站路线解锁。":"。");
  text("modal-primary",shift.happy>=2&&day<2?"前往下一站":"重新营业");
  get("modal-primary").onclick=()=>{
    if(shift.happy>=2&&day<2)chooseDay(day+1);
    start();
  };
  text("modal-secondary","回到茶车");
  get("modal-secondary").onclick=returnMenu;
  get("modal").hidden=false;
  get("modal-primary").focus({preventScroll:true});
  tone(shift.happy>=2?[[335,.32],[528,.36,.13],[710,.42,.23]]:[[310,.3],[215,.4,.16]],.046);
  update();
}
function returnMenu(){
  if(held)endHold(held.id,true);
  mode="menu";
  shift=freshShift();
  delivery=null;
  get("modal").hidden=true;
  get("lobby").hidden=false;
  get("ticket").hidden=false;
  setFeel();
  chooseDay(day);
  get("start").focus({preventScroll:true});
}
function togglePause(forced=false){
  if(mode==="paused"&&!forced){
    mode=pausedFrom;get("modal").hidden=true;update();return;
  }
  if(!["work","delivery"].includes(mode))return;
  if(held)endHold(held.id,true);
  pausedFrom=mode;mode="paused";
  text("modal-top",station[day].name);
  text("modal-title","暂停营业");
  text("modal-copy","制作动作与旅客计时都已暂停。");
  get("modal-detail").hidden=true;
  text("modal-primary","继续营业");
  get("modal-primary").onclick=()=>togglePause();
  text("modal-secondary","放弃本班，回到茶车");
  get("modal-secondary").onclick=returnMenu;
  get("modal").hidden=false;
  get("modal-primary").focus({preventScroll:true});
  update();
}
function chooseTheme(){
  const next=(profile.theme+1)%themeNames.length;
  if(!profile.themes.includes(next)) {
    if(profile.coins<themeCost[next])return;
    profile.coins-=themeCost[next];
    profile.themes.push(next);
  }
  profile.theme=next;save("mist-stop-progress",profile);
  audioReady();tone([[512,.26],[741,.29,.09]],.042);
  menuStats();update();
}

function tick(dt){
  if (mode==="work") {
    shift.elapsed+=dt;
    if (held?.key==="steep") tea.strength=Math.min(maxStrength,tea.strength+dt*.46);
    if (held?.key==="pour") tea.volume=Math.min(maxVolume,tea.volume+dt*.53);
    tea.tip=clamp(tea.tip+(held?.key==="pour"?1:-1)*dt*6,0,1);
    if (shift.elapsed>=order().patience) serve(true);
  }
  if(mode==="delivery"){
    delivery.elapsed+=dt;
    const elapsed=delivery.elapsed;
    if(!delivery.posted&&elapsed>=.78) {
      setFeel(delivery.note+(delivery.price?"，入账 "+delivery.price+" 茶币":""));
      shift.checks.push({score:delivery.score});
      shift.coins+=delivery.price;
      shift.ingredients+=delivery.ingredientCost;
      if(delivery.stamp!==null)shift.stamps.push(delivery.stamp);
      if(delivery.happy)shift.happy++;
      delivery.posted=true;
      tone(delivery.happy?[[498,.23],[750,.3,.12]]:[[260,.29]],.043);
      update();
    }
    if(elapsed>=2.2) {
      if(orderIndex>=orders[day].length-1)showResult();
      else{orderIndex++;mode="work";firstOrder();}
    }
  }
  uiClock+=dt;
  if(uiClock>=.092&&mode==="work"){
    update();uiClock=0;
  }
}

function render(){
  if(!canvasSize.width||typeof TeaStage==="undefined")return;
  pen.setTransform(canvasSize.width/400,0,0,canvasSize.height/620,0,0);
  const visual=delivery;
  TeaStage.draw(pen,400,620,{time,day,guest:order().guest,strength:tea.strength,
    volume:tea.volume,steeping:held?.key==="steep",pouring:held?.key==="pour",
    tip:tea.tip,bud:tea.bud,base:tea.base,selected:tea.selected,temperature:tea.temperature,
    delivery:visual?.timeout?0:clamp((visual?.elapsed||0)/.76,0,1),
    reaction:visual?.posted?(visual.happy?1:-1):0,
    payment:visual?.price&&visual.posted?clamp((visual.elapsed-.78)/.74,.001,1):0,
    theme:profile.theme, reducedMotion:reduceMotion});
}
function loop(timestamp){
  const dt=lastTick?Math.min(.05,(timestamp-lastTick)/1000):0;
  lastTick=timestamp;
  if(!document.hidden&&mode!=="paused"){
    time+=dt;tick(dt);render();
  }
  requestAnimationFrame(loop);
}
get("start").onclick=start;
get("theme").onclick=chooseTheme;
get("theme-default").onclick=()=>{
  profile.theme=0;
  save("mist-stop-progress",profile);
  menuStats();update();
};
get("serve").onclick=()=>serve();
get("discard").onclick=abandonCup;
get("temperature").onclick=changeTemperature;
get("pause").onclick=()=>togglePause();
document.addEventListener("visibilitychange",()=>{if(document.hidden)togglePause(true);});
window.addEventListener("blur",()=>togglePause(true));
document.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();togglePause();}});
shift=freshShift();chooseDay(0);requestAnimationFrame(loop);
