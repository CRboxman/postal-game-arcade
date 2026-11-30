'use strict';
const $=s=>document.querySelector(s),board=$('#board'),c=board.getContext('2d');
const members=[{name:'星使',power:3,armor:0,color:'#b49cbb'},{name:'铜卫',power:2,armor:3,color:'#79b5ad'},{name:'弦手',power:4,armor:0,color:'#c98c78'}],sides=['左','中','右'];
const foes=[
 {name:'铜羽司晨',place:'曙钟高台',hp:13,intents:[[[0],4,0],[[2],4,2],[[1],5,1]]},
 {name:'双环灵蛇',place:'潮汐回廊',hp:19,intents:[[[2],5,0],[[0],5,2],[[1],6,1]]},
 {name:'蚀冠执仪者',place:'落日天庭',hp:25,intents:[[[0,2],4,1],[[1],7,1],[[2],6,2]]}
];
const spells={
 stab:{name:'突刺',cost:1,desc:'以成员战力出击'},
 shield:{name:'庇护',cost:1,desc:'指定成员 +5盾'},
 swap:{name:'换防',cost:1,desc:'与主受击位互换'},
 pulse:{name:'双星弹',cost:1,desc:'打3点 · 同列+2'},
 heavy:{name:'崩星',cost:2,desc:'打6点 · 同列+2'},
 parry:{name:'镜盾',cost:1,desc:'加4盾 · 中击反4'},
 flank:{name:'掠步',cost:1,desc:'换入危位 · 打4'},
 ember:{name:'裂日',cost:1,desc:'打5点 · 同列+2'},
 ward:{name:'回潮',cost:1,desc:'加6盾 · 回复2'}
};
const initial=['shield','stab','swap','pulse','heavy','shield','stab','swap','pulse'],choices=[['parry','flank'],['ember','ward']];
const HIT_AT=.52,RETURN_AT=.80;
let state,anim=0,last=0,archive=[],storedBest=0;
try{archive=(localStorage.getItem('astropact.routes')||'').split(',').filter(Boolean);storedBest=Number(localStorage.getItem('astropact.best'))||0}catch{}
const foe=()=>foes[state.enc],forecast=()=>{const [targets,power,lane]=foe().intents[(state.turn-1)%3];return {targets,power,lane}},bossLane=()=>forecast().lane;
function tell(t){$('#msg').textContent=t}
function shuffle(a){for(let j=a.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[a[j],a[k]]=[a[k],a[j]]}return a}
function savepoint(){
 try{if(state.phase==='reward')return;if(state.phase==='fight'&&state.enc>0)localStorage.setItem('astropact.camp',[state.enc,state.hp,...state.drafts].join(','));else localStorage.removeItem('astropact.camp')}catch{}
}
function start(restore=false){
 let enc=0,hp=20,drafts=[];
 if(restore)try{const a=(localStorage.getItem('astropact.camp')||'').split(',');if((+a[0]===1||+a[0]===2)&&+a[1]>0&&+a[1]<=20&&a.slice(2).length===+a[0]&&a.slice(2).every((id,j)=>choices[j].includes(id))){enc=+a[0];hp=+a[1];drafts=a.slice(2)}}catch{}
 state={enc,hp,drafts,deck:[...initial,...drafts],phase:'fight',action:null};battle(enc?drafts.at(-1):null);if(enc)tell('从守卫前的营地继续，起手带着上次取得的契约。');savepoint();
}
function battle(bonus){
 state.phase='fight';state.enemy=foe().hp;state.line=[0,1,2];state.shields=[0,0,0];state.riposte=[0,0,0];state.turn=0;state.action=null;state.discard=[];
 if(state.enc===0)state.draw=[...initial.slice(0,3),...shuffle(initial.slice(3))];else{const deck=[...state.deck],opening=state.enc===1?[bonus,'stab','shield']:[bonus,'swap','pulse'];for(const id of opening)deck.splice(deck.indexOf(id),1);state.draw=[...opening,...shuffle(deck)]}
 newTurn();tell(state.enc===0?'左位将受击。选庇护，再点左位；也可用换防调入铜卫。':state.enc===1?'蛇甲削弱异列攻击。观察守位，选择谁出击。':'日蚀会同时扫过两翼，留意中位蓄力重击。');
}
function newTurn(){state.turn++;state.energy=2;state.selected=-1;state.hand=[];for(let i=0;i<3;i++){if(!state.draw.length)state.draw=shuffle(state.discard.splice(0));if(state.draw.length)state.hand.push({id:state.draw.shift(),used:false})}sync()}
function info(title,paras){
 $('#dtitle').textContent=title;$('#dtext').replaceChildren();for(const s of paras){const p=document.createElement('p');p.textContent=s;$('#dtext').append(p)}$('#info').showModal()
}
$('#manual').onclick=()=>info('星台手册',['每回合 2 能量，点牌再点成员。每一轮预兆锁定地面站位，调换成员能改变本次受伤。','星使战力 3，铜卫战力 2、自带 3 盾，弦手战力 4。突刺及掠步同列 +1，星弹等按牌面同列 +2；灵蛇对异列攻击另减 2。','受击先消耗额外盾，再扣除铜卫固有护甲，最后消耗全队命火。余盾跨回合；换防将护盾随成员搬移。','换防与主预告位置的人交换；选中主预告成员则与相邻成员交换。战后恢复 3 命火，选择的新契下战起手必得。','键盘 1–3 选牌，Q/W/E 选择左中右成员。奖励后自动保存至下一场的战前营地。']);
$('#deck').onclick=()=>info('随行契约',['抽牌 '+state.draw.length+' · 弃牌 '+state.discard.length+' · 牌组 '+state.deck.length+' 张',...[...new Set(state.deck)].map(id=>spells[id].name+' ×'+state.deck.filter(v=>v===id).length+'　'+spells[id].desc),'已通关奖励路线 '+archive.length+'/4 · 最佳剩余命火 '+storedBest]);
$('#close').onclick=()=>$('#info').close();
function card(id,fn,used=false,disabled=false,selected=false){
 const s=spells[id],b=document.createElement('button');b.className='card'+(used?' spent':'');const img=document.createElement('canvas');img.width=150;img.height=63;img.setAttribute('aria-hidden','true');spellCard(img.getContext('2d'),id);b.append(img);
 for(const [tag,cls,txt] of [['span','cost','◆ '+s.cost],['strong','',s.name],['span','detail',used?'已施放':s.desc]]){const e=document.createElement(tag);e.className=cls;e.textContent=txt;b.append(e)}
 b.disabled=disabled||used;b.setAttribute('aria-pressed',String(selected));b.setAttribute('aria-label',s.name+'，费用'+s.cost+'，'+s.desc);b.onclick=fn;return b
}
function sync(){
 const fight=state.phase==='fight',t=forecast(),busy=Boolean(state.action);
 $('#chap').textContent='第'+['一','二','三'][state.enc]+'庭 · '+foe().place;$('#steps').textContent=[0,1,2].map(i=>i<state.enc?'◆':i===state.enc?'◈':'◇').join(' ');$('#foe').textContent=foe().name;$('#ehp').textContent=state.enemy+' / '+foe().hp;
 const enemyLife=$('#enemy-life');enemyLife.max=foe().hp;enemyLife.value=state.enemy;
 $('#forecast').textContent=fight?'击'+t.targets.map(k=>sides[k]).join('、')+'位 '+t.power+' · 守卫在'+sides[t.lane]+'列':state.phase==='lost'?'命火熄灭':'守卫退场';
 $('#hp').textContent='♥ 命火 '+state.hp+'/20';$('#energy').textContent='◆ 能量 '+state.energy+'/2';$('#deck').textContent='回合 '+state.turn+' ▤';
 const allies=$('#allies');if(!allies.childElementCount){for(let i=0;i<3;i++){const b=document.createElement('button');b.className='actor';b.onclick=()=>castAt(i);allies.append(b)}}
 [...allies.children].forEach((b,i)=>{const id=state.line[i];b.disabled=!fight||busy;b.setAttribute('aria-label',sides[i]+'位 '+members[id].name+'，防护 '+(members[id].armor+state.shields[id]))});
 const hand=$('#hand');hand.hidden=!fight;hand.replaceChildren();state.hand.forEach((slot,i)=>{hand.append(card(slot.id,()=>select(i),slot.used,busy||spells[slot.id].cost>state.energy,i===state.selected))});
 $('#prizes').hidden=state.phase!=='reward';$('#prizes').replaceChildren();if(state.phase==='reward')choices[state.enc].forEach(id=>$('#prizes').append(card(id,()=>pick(id))));
 $('#banner').hidden=fight;$('#banner').textContent=state.phase==='reward'?'守卫已退 · 择一新契':state.phase==='won'?'三星同盟 · 远征完成':'试炼终止 · 命火熄灭';
 $('#end').hidden=state.phase==='reward';$('#end').disabled=busy;$('#end').textContent=fight?(busy?'动作结算中…':'结束回合　→'):state.phase==='won'?'再启远征 · 试另一条契约路线':'重新启程';
}
function select(i){if(state.phase!=='fight'||state.action)return;const s=state.hand[i];if(!s||s.used||spells[s.id].cost>state.energy)return;state.selected=state.selected===i?-1:i;tell(state.selected>=0?spells[s.id].name+'已选。'+spells[s.id].desc+'，点要行动的成员。':'手牌已放回。');sync()}
function calc(id,lane){
 const who=state.line[lane],th=forecast(),primary=th.targets[0],swap=(id==='swap'||id==='flank')?[lane,lane===primary?(primary+1)%3:primary]:null;
 let power=({stab:members[who].power,pulse:3,heavy:6,flank:4,ember:5})[id]||0;const dealtAt=swap?swap[1]:lane;
 if(power){power+=dealtAt===th.lane?(['pulse','heavy','ember'].includes(id)?2:1):0;if(state.enc===1&&dealtAt!==th.lane)power=Math.max(1,power-2)}
 const block=({shield:5,parry:4,ward:6})[id]||0;return {who,swap,power,block};
}
function castAt(lane){
 if(state.phase!=='fight'||state.action)return;if(state.selected<0){tell('先选下方一张契牌，再点要行动的成员。');return}
 const sourceIndex=state.selected,slot=state.hand[sourceIndex],id=slot.id,e=calc(id,lane);if(slot.used||state.energy<spells[id].cost)return;
 slot.used=true;state.energy-=spells[id].cost;state.selected=-1;
 state.action={kind:'card',age:0,len:.94,sourceIndex,resolve:false,card:id,actor:e.who,lane,damage:e.power,block:e.block,swapPair:e.swap,before:[...state.line],caption:e.power?'−'+e.power:e.block?'盾 +'+e.block:'换位',targets:[]};
 tell(members[e.who].name+'施放'+spells[id].name+'。');sync();
}
function endTurn(){
 if(state.action)return;if(state.phase==='won'||state.phase==='lost'){start();return}if(state.phase!=='fight')return;
 const t=forecast();state.selected=-1;state.action={kind:'enemy',age:0,len:.88,resolve:false,targets:[...t.targets],power:t.power,caption:'',damage:0};tell(foe().name+'向'+t.targets.map(i=>sides[i]).join('、')+'位出击！');sync()
}
function apply(a){
 if(a.kind==='card'){if(a.swapPair){const [i,j]=a.swapPair;[state.line[i],state.line[j]]=[state.line[j],state.line[i]]}state.enemy=Math.max(0,state.enemy-a.damage);state.shields[a.actor]=Math.min(12,state.shields[a.actor]+a.block);if(a.card==='parry')state.riposte[a.actor]=4;if(a.card==='ward')state.hp=Math.min(20,state.hp+2);
 tell(a.swapPair?members[a.actor].name+'已到'+sides[a.swapPair[1]]+'位。'+(a.damage?'协击造成 '+a.damage+' 伤害。':'预告仍瞄准原地面位置。'):a.damage?members[a.actor].name+'命中守卫，打击 '+a.damage+'。':members[a.actor].name+'增加 '+a.block+' 点护盾。');
 }else{let total=0,reflected=0;const pieces=[];a.lossByLane={};for(const i of a.targets){const id=state.line[i],used=Math.min(a.power,state.shields[id]);state.shields[id]-=used;const loss=Math.max(0,a.power-used-members[id].armor);a.lossByLane[i]=loss;total+=loss;reflected+=state.riposte[id];state.riposte[id]=0;pieces.push(sides[i]+'位'+members[id].name+(loss?'失去 '+loss:'挡住攻击'))}state.hp=Math.max(0,state.hp-total);a.reflected=reflected;a.caption=total?'命火 −'+total:'格挡';tell(pieces.join('，')+(reflected?'，镜盾开始反射':'')+'。')}
 sync()
}
function endAction(a){
 state.action=null;
 if(state.hp<=0){state.phase='lost';tell('命火耗尽。看看预告，试试让铜卫调进即将受击的位置。');savepoint();sync();return}
 if(state.enemy<=0){
  if(state.enc===2){state.phase='won';const signature=state.drafts.join('+');if(!archive.includes(signature))archive.push(signature);storedBest=Math.max(storedBest,state.hp);try{localStorage.setItem('astropact.routes',archive.join(','));localStorage.setItem('astropact.best',String(storedBest))}catch{}tell('命火 '+state.hp+' · 已记录 '+archive.length+'/4 条新契路线。')}
  else{state.phase='reward';state.hp=Math.min(20,state.hp+3);tell('命火恢复 3。选一张加入牌组，下一战起手必得。')}
  savepoint();sync();return;
 }
 if(a.kind==='enemy'){state.hand.forEach(s=>state.discard.push(s.id));newTurn()}else sync();
}
function pick(id){if(state.phase!=='reward'||!choices[state.enc].includes(id))return;state.drafts.push(id);state.deck.push(id);state.enc++;battle(id);savepoint()}
$('#end').onclick=endTurn;document.addEventListener('keydown',e=>{if(e.repeat||$('#info').open)return;const k=e.key.toLowerCase();if(['1','2','3'].includes(k))select(+k-1);if(['q','w','e'].includes(k))castAt('qwe'.indexOf(k))});
function frame(ms){const dt=last?Math.min((ms-last)/1000,.06):0;last=ms;if(!document.hidden&&!$('#info').open){anim+=dt;const a=state.action;if(a){a.age+=dt;if(!a.resolve&&a.age>=a.len*HIT_AT){a.resolve=true;apply(a)}if(a.reflected&&!a.returnHit&&a.age>=a.len*RETURN_AT){a.returnHit=true;state.enemy=Math.max(0,state.enemy-a.reflected);tell('镜盾反击命中，守卫失去 '+a.reflected+' 生命。');sync()}if(a.age>=a.len)endAction(a)}}renderStage();requestAnimationFrame(frame)}
start(true);requestAnimationFrame(frame);
