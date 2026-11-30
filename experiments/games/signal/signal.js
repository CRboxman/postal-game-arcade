'use strict';
const $=s=>document.querySelector(s);
const stations=[
  {name:'灯塔',symbol:'●',color:'#ffbc68'}, {name:'船坞',symbol:'◆',color:'#92e5eb'},
  {name:'邮局',symbol:'▲',color:'#e3a4cf'}, {name:'仓场',symbol:'■',color:'#b6e99b'}
];
const shifts=[
  {name:'初夜试车',time:23*60+40,label:'初夜',seq:[0,2,2,0],gap:4.2,speed:55,open:[0,2],required:3},
  {name:'港区快线',time:24*60+15,label:'深夜',seq:[1,2,0,1,2,0],gap:3.9,speed:61,open:[0,1,2],required:5},
  {name:'黎明联运',time:28*60+50,label:'黎明',seq:[3,1,2,0,3,2,1,0],gap:3.65,speed:66,open:[0,1,2,3],required:7}
];
const W=360,H=335,points={in:[180,-10],a:[180,74],b:[83,172],c:[277,172],p0:[42,270],p1:[121,270],p2:[240,270],p3:[319,270]};
const canvas=$('canvas'),ctx=canvas.getContext('2d'),nav=$('nav');

let idx=0,phase='ready',blades=[0,0,0],trains=[],dispatched=0,correct=0,wrong=0,elapsed=0,nextDeparture=0,scale=1,last=0,ambient=0,notices=[],sounding=false,audio;
let throws=[0,0,0],bladePose=[0,0,0];
let best=[];try{best=[0,1,2].map(i=>Number(localStorage.getItem('nightSignal.best.'+i))||0)}catch{}
const now=new Date(),dayId=now.getFullYear()+'-'+(now.getMonth()+1)+'-'+now.getDate();
let onDaily=false,dailyBest=[];
try{dailyBest=shifts.map((_,i)=>Number(localStorage.getItem('nightSignal.day.'+dayId+'.'+i))||0)}catch{}
const daily=shifts.map((shift,i)=>{
  const seq=[...shift.seq];let seed=now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate()+i*413;
  for(let j=seq.length-1;j>0;j--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const k=seed%(j+1);[seq[k],seq[j]]=[seq[j],seq[k]]}
  return {...shift,seq}
});
const cfg=()=>(onDaily?daily:shifts)[idx];
$('#roster').onclick=()=>{if(phase==='running'||phase==='paused')return;onDaily=!onDaily;setScenario(idx)};
function chirp(freq=650){
  if(!sounding)return;
  try{audio??=new AudioContext();audio.resume();const osc=audio.createOscillator(),volume=audio.createGain();osc.frequency.value=freq;volume.gain.setValueAtTime(.055,audio.currentTime);volume.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);osc.connect(volume).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.17)}catch{}
}
function branches(node){
  if(node==='in')return ['a'];
  if(node==='a')return ['b','c'];
  if(node==='b')return idx===0?['p0']:['p0','p1'];
  return idx===2?['p2','p3']:['p2'];
}
const switchIndex=node=>'abc'.indexOf(node);
function destination(node){return branches(node)[branches(node).length===1?0:blades[switchIndex(node)]]}
function curve(start,end,t){
  const [x,y]=points[start],[u,v]=points[end];
  return [x+(u-x)*t*t*(3-2*t),y+(v-y)*t];
}
function note(text){$('#log').textContent=text}
function stationName(i){return stations[i].symbol+' '+stations[i].name}
function setScenario(i){
  idx=i;phase='ready';blades=[0,0,0];bladePose=[0,0,0];throws=[0,0,0];trains=[];notices=[];dispatched=correct=wrong=elapsed=nextDeparture=0;scale=1;
  note((onDaily?'今日本港排班已更新。':'')+'点金色道岔改变亮轨。将车头符号送到同符号站台，送对 '+cfg().required+' 趟即可交班。');
  makeSwitches();update();
}
function makeSwitches(){
  const box=$('#switches');box.replaceChildren();
  ['a','b','c'].forEach((node,i)=>{
    if(branches(node).length<2)return;
    const el=document.createElement('button');el.className='lever';el.dataset.node=node;el.style.left=points[node][0]/W*100+'%';el.style.top=points[node][1]/H*100+'%';
    el.onclick=()=>flip(i);box.append(el);
  });paintSwitches();
}
function paintSwitches(){
  document.querySelectorAll('.lever').forEach(el=>{const i=switchIndex(el.dataset.node),dir=blades[i]?'右':'左';el.innerHTML='<b>'+(i+1)+(blades[i]?'↘':'↙')+'</b>';el.setAttribute('aria-label','道岔 '+(i+1)+'，当前向'+dir+'，点按切换')});
}
function flip(i){
  if(['won','lost','paused'].includes(phase)||branches('abc'[i]).length<2)return;
  blades[i]^=1;throws[i]=1;paintSwitches();chirp(350+i*70);
}
function update(){
  const s=cfg(),done=phase==='won'||phase==='lost';
  [...nav.children].forEach((b,i)=>{b.setAttribute('aria-current',String(i===idx));b.disabled=phase==='running'||phase==='paused';b.textContent=['Ⅰ','Ⅱ','Ⅲ'][i]+' '+shifts[i].label +((onDaily?dailyBest:best)[i]>=shifts[i].seq.length?' ★':'')});
  $('#roster').disabled=phase==='running'||phase==='paused';$('#roster').setAttribute('aria-pressed',String(onDaily));$('#roster').textContent=onDaily?'返回常规班 ⇄':'今日班表 ⇄';
  $('#shift').textContent=(onDaily?'今日 · ':'')+s.name;$('#fault').textContent='误送 '+wrong+' / 2';$('#status').textContent=({ready:'等待接班',running:'线路运行中',paused:'调度暂停',won:correct===s.seq.length?'完美交班 ★':'交班成功',lost:'班次中止'})[phase];
  $('#count').textContent=correct+' / '+s.seq.length;
  $('#go').textContent=({ready:'▶  接班发车',running:'Ⅱ  暂停调度',paused:'▶  继续调度',lost:'↺  重开本班',won:idx===2?'↺  再值一班':'→  下一班次'})[phase];
  $('#speed').textContent=scale+'×';$('#speed').disabled=done;
  const queue=$('#queue');queue.replaceChildren();s.seq.slice(dispatched,dispatched+3).forEach(id=>{const st=stations[id],el=document.createElement('span');el.style.color=st.color;el.textContent=stationName(id);queue.append(el)});
  if(!queue.childElementCount)queue.textContent='末班已发';
  const tm=(s.time+Math.floor(elapsed/4))%(24*60);$('#clock').textContent=String(Math.floor(tm/60)).padStart(2,'0')+':'+String(tm%60).padStart(2,'0');
}
function transition(){
  if(phase==='won'){setScenario((idx+1)%3);return}
  if(phase==='lost')setScenario(idx);
  if(phase==='running'){phase='paused';note('列车已停稳。继续后从原位出发。')}
  else {phase='running';note('道岔只影响即将到达它的列车。看清车头符号，再扳动亮轨。')}
  update();
}
$('#go').onclick=transition;$('#speed').onclick=()=>{scale=scale===1?2:1;update()};
$('#audio').onclick=()=>{sounding=!sounding;$('#audio').textContent='声 · '+(sounding?'开':'关');$('#audio').setAttribute('aria-label',sounding?'关闭声音':'打开声音');chirp()};
shifts.forEach((s,i)=>{const b=document.createElement('button');b.onclick=()=>setScenario(i);nav.append(b)});
document.addEventListener('keydown',e=>{if(e.repeat)return;if('123'.includes(e.key)&&e.key.length===1)flip(+e.key-1);if(e.code==='Space'&&!['BUTTON','A'].includes(document.activeElement.tagName)){e.preventDefault();transition()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='running')transition()});
function finish(win){
  phase=win?'won':'lost';
  const records=onDaily?dailyBest:best;if(win&&correct>(records[idx]||0)){records[idx]=correct;try{localStorage.setItem(onDaily?'nightSignal.day.'+dayId+'.'+idx:'nightSignal.best.'+idx,correct)}catch{}}
  note(win?(wrong?'交班完成。全班零误送可获金星。':'全班列车正点抵达，获得零误送金星。'):'两趟列车误入站台。重新接班，优先调整靠近列车的道岔。');update();
}
function arrive(train){
  const id=Number(train.to.slice(1)),ok=id===train.target;
  if(ok)correct++;else wrong++;
  notices.push({id,ok,ttl:1.4});chirp(ok?900:160);
  note(ok?stationName(id)+' 正点抵站。':'误送！'+stationName(train.target)+' 班车驶入了'+stations[id].name+'。');
  if(wrong>=2)finish(false);
  else if(correct+wrong===cfg().seq.length)finish(correct>=cfg().required);
  else update();
}
function advance(dt){
  elapsed+=dt;nextDeparture-=dt;
  if(nextDeparture<=0&&dispatched<cfg().seq.length){
    trains.push({from:'in',to:'a',pos:0,target:cfg().seq[dispatched++]});nextDeparture+=cfg().gap;update();
  }
  for(const train of [...trains]){
    const p=points[train.from],q=points[train.to],distance=Math.hypot(q[0]-p[0],q[1]-p[1]);train.pos+=cfg().speed*dt/distance;
    if(train.pos<1)continue;
    if(train.to.startsWith('p')){trains.splice(trains.indexOf(train),1);arrive(train);if(phase!=='running')break}
    else {train.from=train.to;train.to=destination(train.from);train.pos=0}
  }
}
function path(node,end){
  ctx.beginPath();for(let t=0;t<=20;t++){const [x,y]=curve(node,end,t/20);if(t)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
}
function stroke(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function label(txt,x,y,color,size=12,align='center'){
  ctx.font='bold '+size+'px "PingFang SC", sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(txt,x,y);
}
function draw(){
  const dims=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2),pw=Math.round(dims.width*ratio),ph=Math.round(dims.height*ratio);
  if(!pw||!ph)return;if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
  ctx.setTransform(pw/W,0,0,ph/H,0,0);renderYard();
  for(const n of ['in','a','b','c'])for(const d of branches(n))modelRail(n,d,destination(n)===d);
  ['a','b','c'].forEach((node,i)=>{if(branches(node).length===2)turnout(node,i)});
  cfg().open.forEach(stationPlatform);
  if(phase==='ready')modelTrain({from:'in',to:'a',pos:.54,target:cfg().seq[0]});
  trains.forEach(modelTrain);gantries();weather();
  notices.forEach(n=>{const [x,y]=points['p'+n.id];const t=1.4-n.ttl;ctx.save();ctx.globalAlpha=Math.min(1,n.ttl*2);const cl=n.ok?'#a8ffe7':'#ff8f83';ctx.strokeStyle=cl;ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(x,y-3,12+t*22,5+t*10,0,0,Math.PI*2);ctx.stroke();label(n.ok?'✓ 到站':'× 误送',x,y-16-t*9,cl,13);ctx.restore()});
  if(phase==='paused'){ctx.fillStyle='#0c2027d9';ctx.fillRect(68,H*.42,224,40);label('Ⅱ  调度已暂停',180,H*.42+20,'#e4f7e7',20)}
}
function frame(ms){const dt=last?Math.min(.06,(ms-last)/1000):0;last=ms;if(!document.hidden)ambient+=dt;if(phase==='running')advance(dt*scale);if(phase!=='paused')notices=notices.filter(n=>(n.ttl-=dt)>0);for(let i=0;i<3;i++){bladePose[i]+=(blades[i]-bladePose[i])*Math.min(1,dt*13);throws[i]=Math.max(0,throws[i]-dt*1.8)}draw();requestAnimationFrame(frame)}
setScenario(0);requestAnimationFrame(frame);
