'use strict';
const $=s=>document.querySelector(s),cnv=$('#map');
let hoverCell=null;
let index=0,stage,layout=new Map(),history=[],tool='straight',phase='planning',trains=[],clockTime=0,journeyClock=0,previous=0,marker=null,spark=null,arrivals=[],mistakes=0,clears=[],slotsKey=new Set(),hintCount=0;
const savePrefix='hillrail.workshop.v1.';
try{if(!localStorage.getItem(savePrefix+'schema')){for(const suffix of ['draft',...contractData.map((_,i)=>'stars.'+i)]){const legacy=localStorage.getItem('hillrail.'+suffix);if(legacy!==null)localStorage.setItem(savePrefix+suffix,legacy)}localStorage.setItem(savePrefix+'schema','1')}}catch{}
try{clears=contractData.map((_,i)=>Number(localStorage.getItem(savePrefix+'stars.'+i))||0)}catch{}
const isSlot=(x,y)=>slotsKey.has(key(x,y));
const arms=p=>[p.rot,(p.rot+(p.type==='bend'?1:2))%4];
function say(s){$('#msg').textContent=s}
function readDraft(){try{return (localStorage.getItem(savePrefix+'draft')||'').split('|')}catch{return []}}
function saveDraft(){if(phase==='won')return;const cells=[...layout].map(([k,p])=>k+':'+(p.type==='bend'?'b':'s')+':'+p.rot).join('/');try{localStorage.setItem(savePrefix+'draft',[index,mistakes,hintCount,cells].join('|'))}catch{}}
function load(i){
 index=i;stage=makeContract(i);slotsKey=new Set(stage.slots.map(p=>key(...p)));layout=new Map();history=[];phase='planning';trains=[];arrivals=[];mistakes=0;marker=null;spark=null;hintCount=0;tool='straight';
 const parent=$('#targets');parent.replaceChildren();for(const [x,y] of stage.slots){const b=document.createElement('button');b.className='cell';b.dataset.cell=key(x,y);b.onclick=()=>place(x,y);b.onpointerenter=b.onfocus=()=>{hoverCell=key(x,y)};b.onpointerleave=b.onblur=()=>{hoverCell=null};parent.append(b)}
 const draft=readDraft();let resumed=false;
 if(draft.length===4&&+draft[0]===i){mistakes=Math.max(0,Number(draft[1])||0);hintCount=Math.max(0,Number(draft[2])||0);for(const item of draft[3].split('/')){const [k,type,rot]=item.split(':');if(slotsKey.has(k)&&['b','s'].includes(type)&&/^\d$/.test(rot)&&+rot<(type==='b'?4:2))layout.set(k,{type:type==='b'?'bend':'straight',rot:+rot})}resumed=layout.size>0}
 say(resumed?'已回到上次的施工现场，已铺轨段保持原状。':stage.instruction);ui();renderMap();
}
function renderMap(){RailWorld.draw();fixTargets()}
function fixTargets(){
 for(const b of $('#targets').children){const [x,y]=b.dataset.cell.split(',').map(Number),p=RailWorld.project(x,y);b.style.left=p[0]+'px';b.style.top=p[1]+'px';b.style.width=Math.max(44,RailWorld.tile*.78)+'px';b.style.height=Math.max(42,RailWorld.tile*.56)+'px'}
}
function place(x,y){
 if(phase!=='planning')return;const k=key(x,y),old=layout.get(k);if(tool==='erase'&&!old)return;
 history.push({k,old:old?{...old}:null});if(tool==='erase')layout.delete(k);else if(old&&old.type===tool)layout.set(k,{type:tool,rot:(old.rot+1)%(tool==='straight'?2:4)});else layout.set(k,{type:tool,rot:0});
 spark={cell:[x,y],time:clockTime};marker=null;
 say(tool==='erase'?'轨道已拆下。':old&&old.type===tool?'轨道已转动，检查两端能否相接。':'轨道扣合。再点此地块可以旋转。');ui();saveDraft();
}
function ui(){
 $('#chapter').textContent=stage.chapter;$('#badge').textContent='合同 '+(index+1)+' / '+contractData.length;$('#name').textContent=stage.name;$('#quota').textContent=index===5?'用轨 '+layout.size+' · 目标 3':'已铺 '+layout.size+' 段';
 $('#order').textContent=stage.paths.map((_,i)=>arrivals.includes(i)?'✓'+(i+1):['①','②','③'][i]).join(' → ');$('#legend').textContent=({planning:'黄框 · 可铺设',running:'● 列车试跑',paused:'Ⅱ 已暂停',failed:'! 故障定位',won:'✓ 合同完成'})[phase];
 $('#run').textContent=({planning:'▶　发车试跑',running:'Ⅱ　暂停试跑',paused:'▶　继续试跑',failed:'↶　返回铺设 · 保留布局',won:index===5?'▤　查看线路册':'→　下一份合同'})[phase];
 $('#hint').disabled=phase!=='planning';$('#undo').disabled=phase!=='planning'||!history.length;
 document.querySelectorAll('[data-tool]').forEach(b=>{b.disabled=phase!=='planning';b.setAttribute('aria-pressed',String(b.dataset.tool===tool))});
 for(const b of $('#targets').children){const c=layout.get(b.dataset.cell);b.disabled=phase!=='planning';b.setAttribute('aria-label','工位 '+b.dataset.cell+' '+(c?(c.type==='bend'?'弯轨':'直轨')+' '+arms(c).map(i=>'北东南西'[i]).join('接'):'空槽'))}
}
function output(cell,entry){
 const k=key(...cell),tile=stage.network.get(k);if(!tile)return -1;
 if(slotsKey.has(k)){const p=layout.get(k);if(!p)return -1;const cc=arms(p);return cc[0]===entry?cc[1]:cc[1]===entry?cc[0]:-1}
 if(tile.exits.has(entry))return tile.exits.get(entry);
 if(tile.arms.size===2&&tile.arms.has(entry))return [...tile.arms].find(d=>d!==entry);
 return -1;
}
function start(){
 arrivals=[];journeyClock=0;marker=null;trains=stage.paths.map((p,id)=>{const d=direction(p[0],p[1]);return {id,cell:[...p[0]],entry:(d+2)%4,exit:d,pos:.5,steps:0,done:false,route:[]}});phase='running';say('试跑中。车顶号码要按站台次序接入。');ui();
}
function fail(cell,reason){phase='failed';mistakes++;marker=[...cell];saveDraft();say(reason+' 返回铺设后保留现场，只须修正相关地块。');ui()}
function park(t){
 if(t.id!==arrivals.length){fail(t.cell,(t.id+1)+' 号抢先进站，应先收 '+(arrivals.length+1)+' 号。');return}
 t.done=true;t.parkedAt=journeyClock;arrivals.push(t.id);spark={cell:t.cell,time:clockTime};
 say(arrivals.length===stage.paths.length?'末班车正在沿接车股减速，轮组停稳后交付。':(t.id+1)+' 号已获准进站，站台等待下一辆。');ui();
}
function completeDelivery(){phase='won';const stars=index===5&&layout.size<=3?3:mistakes||hintCount?1:2;clears[index]=Math.max(clears[index]||0,stars);try{localStorage.setItem(savePrefix+'stars.'+index,String(clears[index]));if(+readDraft()[0]===index)localStorage.removeItem(savePrefix+'draft')}catch{}say(stars===3?'三段合轨完成三车交付，获得节材路章。':stars===2?'一次交付成功，获得金色路章。':'全部车辆按序进站。独立无故障试跑可得金色路章。');ui()}

function step(dt){
 if(phase!=='running')return;journeyClock+=dt;for(const t of trains){if(t.done&&!t.settled&&journeyClock-t.parkedAt>=RailWorld.arrivalDuration())t.settled=true;}if(trains.length&&trains.every(t=>t.settled)){completeDelivery();return}const transitions=[];
 for(const t of trains){if(t.done)continue;t.pos+=dt*.96;if(t.pos>=.63&&key(...t.cell)!==key(...stage.goal)){const d=delta[t.exit],next=[t.cell[0]+d[0],t.cell[1]+d[1]];if(key(...next)!==key(...stage.goal)&&output(next,(t.exit+2)%4)<0){t.pos=.63;const within=next[0]>=0&&next[0]<=4&&next[1]>=0&&next[1]<=5;fail(within?next:t.cell,(t.id+1)+' 号停在轨头，前方缺轨或接头方向不合。');return}}
 if(key(...t.cell)===key(...stage.goal)&&t.pos>=.50){t.pos=.50;park(t);if(phase!=='running')return;continue}
 if(t.pos>=1){const d=delta[t.exit];transitions.push({t,from:key(...t.cell),next:[t.cell[0]+d[0],t.cell[1]+d[1]],entry:(t.exit+2)%4})}}
 for(let i=0;i<transitions.length;i++){const a=transitions[i];for(let j=i+1;j<transitions.length;j++){const b=transitions[j],ak=key(...a.next),bk=key(...b.next);if(ak===bk||(ak===b.from&&bk===a.from)){fail(a.next,'两辆车同时占用同一段线路。');return}}}
 for(const a of transitions){const t=a.t,nextExit=output(a.next,a.entry);
  t.route.push({cell:[...t.cell],entry:t.entry,exit:t.exit});t.cell=a.next;t.entry=a.entry;t.pos-=1;t.steps++;t.exit=nextExit<0?(t.entry+2)%4:nextExit;if(t.steps>50){fail(t.cell,'列车反复回到同一段线路。');return}}

}
function runAction(){
 if(phase==='planning')start();else if(phase==='failed'){phase='planning';trains=[];arrivals=[];say('方案已保留。调整标记附近轨段，重新试跑。');ui()}else if(phase==='running'){phase='paused';say('列车已停稳，继续从原位置出发。');ui()}else if(phase==='paused'){phase='running';say('继续试跑。');ui()}else if(index<5)load(index+1);else showContracts();
}
function showContracts(){if(phase==='running')runAction();saveDraft();const list=$('#contracts-list');list.replaceChildren();contractData.forEach((c,i)=>{const b=document.createElement('button');b.textContent=(clears[i]?(clears[i]===3?'◆ ':clears[i]===2?'★ ':'✓ '):'○ ')+String(i+1).padStart(2,'0')+'　'+c[0]+'　· '+c[1];b.onclick=()=>{$('#book').close();load(i)};list.append(b)});$('#book').showModal()}
$('#contracts').onclick=showContracts;$('#close').onclick=()=>$('#book').close();$('#run').onclick=runAction;
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;ui()});
$('#undo').onclick=()=>{if(!history.length)return;const {k,old}=history.pop();old?layout.set(k,old):layout.delete(k);marker=null;say('已撤销上一次铺设。');ui();saveDraft()};
$('#hint').onclick=()=>{hintCount++;const missing=stage.slots.find(p=>!layout.has(key(...p)));marker=missing||stage.slots[0];say(missing?'标记处还有空槽。先比较相邻轨头，再挑直轨或弯轨。':'确认每辆车来向与接头吻合，再比较通往站台的步数。');ui()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='running')runAction()});
function frame(ms){const dt=previous?Math.min((ms-previous)/1000,.06):0;previous=ms;clockTime+=dt;step(dt);renderMap();requestAnimationFrame(frame)}
document.querySelector('header a').addEventListener('click',saveDraft);
document.addEventListener('keydown',e=>{
 if($('#book').open||e.altKey||e.metaKey||e.ctrlKey)return;
 if(['1','2','3'].includes(e.key)&&phase==='planning'){const btn=document.querySelectorAll('[data-tool]')[Number(e.key)-1];btn.click();e.preventDefault()}
 if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){runAction();e.preventDefault()}
 const cells=[...$('#targets').children],c=cells.indexOf(document.activeElement);
 if(e.key.startsWith('Arrow')&&cells.length&&phase==='planning'){const back=e.key==='ArrowLeft'||e.key==='ArrowUp';cells[(Math.max(-1,c)+(back?-1:1)+cells.length)%cells.length].focus();e.preventDefault()}
});
window.addEventListener('pagehide',saveDraft);
const pending=readDraft(),firstOpen=clears.findIndex(v=>!v);load(pending.length===4&&contractData[+pending[0]]?+pending[0]:firstOpen>=0?firstOpen:0);requestAnimationFrame(frame);
