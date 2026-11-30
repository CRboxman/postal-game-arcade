'use strict';
const $=s=>document.querySelector(s);
const orbits=[{name:'日',symbol:'☼'},{name:'月',symbol:'☾'},{name:'星',symbol:'✦'}];
const court=[
  {name:'铜羽司晨',chapter:'第一庭 · 曙钟',hp:13,power:[3,3,4],order:[0,2,1]},
  {name:'双环灵蛇',chapter:'第二庭 · 暗河',hp:20,power:[4,5,4],order:[1,2,0]},
  {name:'蚀冠执仪者',chapter:'第三庭 · 长夜',hp:29,power:[5,6,7],order:[2,0,1]}
];
const cards={
  blade:{name:'流曜',icon:'✧',cost:1,damage:3,ward:0,text:'打击 3'},
  wall:{name:'月壁',icon:'☽',cost:1,damage:0,ward:4,text:'留盾 4'},
  spark:{name:'烛星',icon:'✴',cost:1,damage:2,ward:1,text:'打击 2 · 盾 1'},
  comet:{name:'彗击',icon:'☄',cost:2,damage:5,ward:0,text:'打击 5'},
  prism:{name:'镜阵',icon:'◇',cost:1,damage:1,ward:3,text:'打击 1 · 盾 3'},
  fang:{name:'逐日矛',icon:'✺',cost:1,damage:5,ward:0,text:'打击 5'},
  tide:{name:'银潮',icon:'☽',cost:1,damage:2,ward:5,text:'打击 2 · 盾 5'},
  nova:{name:'星落',icon:'✷',cost:2,damage:9,ward:0,text:'打击 9'},
  veil:{name:'回光',icon:'◈',cost:0,damage:1,ward:3,text:'打击 1 · 盾 3'}
};
const boon=[['fang','tide'],['nova','veil']];
const base=['blade','wall','spark','prism','comet','blade','wall','spark'];
const canvas=$('canvas'),ctx=canvas.getContext('2d');
let run,burst=[],tick=0,prior=0,flinch=0,sealLayout=[],lastSize='';
const foe=()=>court[run.enc],threat=()=>({target:foe().order[(run.turn-1)%3],damage:foe().power[(run.turn-1)%3]});
function shuffle(list){
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
  return list;
}
let unlocked=[],opening='spark';
try{unlocked=(localStorage.getItem('orbitCovenant.unlocked')||'').split(',').filter(x=>boon.flat().includes(x));const saved=localStorage.getItem('orbitCovenant.opening');if(unlocked.includes(saved))opening=saved}catch{}
function fresh(){
  run={enc:0,hp:20,deck:[...base],turn:0,lastSeal:-1,wards:[0,0,0],resonances:0,phase:'battle'};
  run.deck[2]=opening;beginEncounter(null);
}
function beginEncounter(newCard){
  run.enemy=foe().hp;run.turn=0;run.wards=[0,0,0];run.lastSeal=-1;run.discard=[];run.phase='battle';flinch=0;burst=[];
  if(run.enc===0)run.draw=[...run.deck.slice(0,3),...shuffle(run.deck.slice(3))];
  else {const remaining=[...run.deck];remaining.splice(remaining.indexOf(newCard),1);run.draw=[newCard,...shuffle(remaining)]}
  newTurn();msg(run.enc===0?'点一张牌，再点星位。沿日 → 月 → 星顺序落印，额外打击 2。':'新契已入手。注意这位守卫的预兆和攻击强度。');
}
function newTurn(){
  run.turn++;run.energy=3;run.selected=-1;run.hand=[];
  for(let i=0;i<3;i++){
    if(!run.draw.length){run.draw=shuffle(run.discard.splice(0))}
    if(run.draw.length)run.hand.push({id:run.draw.shift(),used:false});
  }
  render();
}
function msg(text){$('#hint').textContent=text}
function decorateCard(b,id){const face=document.createElement('canvas');face.className='cardface';face.width=150;face.height=63;face.setAttribute('aria-hidden','true');const g=face.getContext('2d');cardArt(g,id);b.prepend(face)}
function cardInfo(id){const c=cards[id];return '<span class="cost">◈ '+c.cost+'</span><strong>'+c.name+'</strong><span class="desc">'+c.text+'</span>'}
function choose(i){
  if(run.phase!=='battle')return;
  const slot=run.hand[i];if(!slot||slot.used||cards[slot.id].cost>run.energy)return;
  run.selected=run.selected===i?-1:i;
  msg(run.selected<0?'已放回手牌。':cards[slot.id].name+'已选。点星位落印'+(run.lastSeal<0?'，第一枚可自由落位。':'；落在'+orbits[(run.lastSeal+1)%3].name+'位会共鸣。'));
  render();if(run.selected>=0)document.querySelectorAll('.seal')[run.lastSeal<0?threat().target:(run.lastSeal+1)%3].focus({preventScroll:true});
}
function place(i){
  if(run.phase!=='battle')return;
  if(run.selected<0){msg('先点下方一张手牌，再点要落印的星位。');return}
  const slot=run.hand[run.selected],c=cards[slot.id],res=run.lastSeal>=0&&(run.lastSeal+1)%3===i;
  slot.used=true;run.energy-=c.cost;run.wards[i]=Math.min(9,run.wards[i]+c.ward);run.lastSeal=i;run.selected=-1;
  const damage=c.damage+(res?2:0);run.enemy=Math.max(0,run.enemy-damage);if(res)run.resonances++;
  if(damage)flinch=.38;
  burst.push({index:i,life:1,motion:res?'res':'cast',label:res?'共鸣 −'+damage:(damage?'−'+damage:'护盾 +'+c.ward),color:res?'#ffe790':'#d1eded'});
  msg(orbits[i].name+'位'+c.name+'生效'+(res?'，触发共鸣':'')+'。'+(damage?'打击 '+damage+'。':'')+(c.ward?'该位现有 '+run.wards[i]+' 盾。':''));
  if(run.enemy===0){victory();return}render();
}
function enemyAct(){
  const t=threat(),blocked=Math.min(run.wards[t.target],t.damage),hurt=t.damage-blocked;
  run.wards[t.target]-=blocked;run.hp=Math.max(0,run.hp-hurt);
  burst.push({index:t.target,life:1,motion:'strike',label:hurt?'命火 −'+hurt:'完全抵挡',color:hurt?'#ffa58a':'#c0ead9'});
  if(run.hp<=0){run.phase='lost';msg('命火耗尽。下次将月壁落在预兆标注的位置，留住命火。');render();return}
  for(const slot of run.hand)run.discard.push(slot.id);
  newTurn();msg('上一击'+(blocked?'护盾抵消 '+blocked+'，':'')+(hurt?'命火 −'+hurt:'毫发无伤')+'。下一轮预兆已更新。');
}
function victory(){
  if(run.enc===court.length-1){
    run.phase='won';msg('三座守卫尽数退场。本次达成 '+run.resonances+' 次共鸣，剩余 '+run.hp+' 命火。');
    try{const old=Number(localStorage.getItem('orbitCovenant.best'))||0;if(run.hp>old)localStorage.setItem('orbitCovenant.best',String(run.hp))}catch{}
  }else{run.phase='reward';run.hp=Math.min(20,run.hp+3);msg('命火恢复 3。择一张新契加入牌组，下场起手必得。')}
  render();
}
function pick(id){if(run.phase!=='reward'||!boon[run.enc].includes(id))return;if(!unlocked.includes(id)){unlocked.push(id);try{localStorage.setItem('orbitCovenant.unlocked',unlocked.join(','))}catch{}}run.deck.push(id);run.enc++;beginEncounter(id)}
function render(){
  const s=run,combat=s.phase==='battle',f=foe(),t=threat();
  $('#chap').textContent=f.chapter;$('#enemy').textContent=f.name;$('#enemyHP').textContent=s.enemy+' / '+f.hp;$('#ehbar').style.width=s.enemy/f.hp*100+'%';
  $('#journey').replaceChildren();court.forEach((e,i)=>{const el=document.createElement('span');el.className='step '+(i<s.enc?'done':i===s.enc?'current':'');el.innerHTML='<i>'+(['Ⅰ','Ⅱ','Ⅲ'][i])+'</i>';el.title=e.name;$('#journey').append(el)});
  $('#hazard').textContent=combat?orbits[t.target].symbol+' '+orbits[t.target].name+'位 · 来袭 '+t.damage: s.phase==='lost'?'命火熄灭':'守卫已破';$('#life').textContent='♥ 命火 '+s.hp+'/20';$('#energy').textContent='◈ 能量 '+s.energy+'/3';$('#turn').textContent='回合 '+s.turn;
  const seals=$('#seals');if(!seals.childElementCount){orbits.forEach((o,i)=>{const b=document.createElement('button');b.className='seal';b.onclick=()=>place(i);seals.append(b)})}
  [...seals.children].forEach((b,i)=>{const next=s.lastSeal>=0&&(s.lastSeal+1)%3===i;b.className='seal'+(next&&combat?' next':'')+(i===t.target&&combat?' danger':'')+(s.selected>=0&&combat?' armed':'');b.disabled=!combat;b.innerHTML='<b>'+orbits[i].symbol+' '+orbits[i].name+'</b><small>盾 '+s.wards[i]+'</small>';b.setAttribute('aria-label',orbits[i].name+'位，护盾 '+s.wards[i]+(i===t.target?'，预兆来袭':'')+(next?'，共鸣位置':''))});
  const hand=$('#hand');hand.replaceChildren();hand.hidden=!combat;
  s.hand.forEach((slot,i)=>{const c=cards[slot.id],b=document.createElement('button');b.className='card'+(slot.used?' played':'');b.dataset.icon=c.icon;b.dataset.kind=c.ward>c.damage?'ward':c.ward?'mixed':'hit';b.innerHTML=cardInfo(slot.id);decorateCard(b,slot.id);if(slot.used)b.querySelector('.desc').textContent='已落印';b.disabled=slot.used||c.cost>s.energy;b.setAttribute('aria-pressed',String(i===s.selected));b.setAttribute('aria-label',c.name+'，能量 '+c.cost+'，'+c.text+(slot.used?'，已落印':''));b.onclick=()=>choose(i);hand.append(b)});
  const rew=$('#rewards');rew.hidden=s.phase!=='reward';rew.replaceChildren();if(!rew.hidden)boon[s.enc].forEach(id=>{const b=document.createElement('button');b.className='reward';b.innerHTML=cardInfo(id);decorateCard(b,id);b.onclick=()=>pick(id);rew.append(b)});
  $('#banner').hidden=combat;$('#banner').textContent=({reward:'守卫退场 · 择取新契',lost:'试炼终止 · 命火熄灭',won:'三星归位 · 星契已成'})[s.phase]||'';
  $('#end').hidden=s.phase==='reward';$('#end').textContent=combat?'结束回合  →':s.phase==='won'?'✧  再启试炼':'↺  重启试炼';
}
$('#end').onclick=()=>{if(run.phase==='battle')enemyAct();else if(run.phase!=='reward')fresh()};
$('#help').onclick=()=>$('#rules').showModal();$('#close').onclick=()=>$('#rules').close();
$('#pile').onclick=()=>{
  $('#piles').textContent='牌组 '+run.deck.length+' 张 · 牌堆 '+run.draw.length+' · 弃牌 '+run.discard.length;
  const list=$('#cardlist');list.replaceChildren();
  for(const id of new Set(run.deck)){const row=document.createElement('div');row.textContent=cards[id].name+' ×'+run.deck.filter(c=>c===id).length+'　'+cards[id].text;list.append(row)}
  const kit=$('#loadout');kit.replaceChildren();for(const item of ['spark',...unlocked]){const choice=document.createElement('button');choice.textContent=(opening===item?'✓ ':'')+cards[item].name;choice.setAttribute('aria-pressed',String(opening===item));choice.onclick=()=>{opening=item;try{localStorage.setItem('orbitCovenant.opening',item)}catch{};[...kit.children].forEach((v,i)=>{const key=['spark',...unlocked][i];v.textContent=(key===item?'✓ ':'')+cards[key].name;v.setAttribute('aria-pressed',String(key===item))})};kit.append(choice)}
  $('#deck').showModal();
};$('#deckclose').onclick=()=>$('#deck').close();
document.addEventListener('keydown',e=>{if(e.repeat||$('dialog[open]'))return;const k=e.key.toLowerCase();if(['1','2','3'].includes(k)){e.preventDefault();choose(Number(k)-1)}else if(['q','w','e'].includes(k)){e.preventDefault();place(['q','w','e'].indexOf(k))}});
fresh();requestAnimationFrame(paintTheatre);
