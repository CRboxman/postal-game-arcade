'use strict';
const cardMini=new Map();
const skies=[
 ['#8397aa','#f7d899','#a4bdac','#708998','#484263','#56657c'],
 ['#69938c','#e2d7a1','#a8b99b','#679787','#344b5d','#506c65'],
 ['#a98391','#ffca85','#cfabb0','#997a91','#4e3c59','#6e516a']
];
function outline(x,y,msg,color,size){c.font='800 '+size+'px "PingFang SC",sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#282c44';c.lineWidth=3.2;c.strokeText(msg,x,y);c.fillStyle=color;c.fillText(msg,x,y)}
function landscape(w,h,p){
 c.fillStyle=p[0];c.fillRect(0,0,w,h);const sx=w*.72,sy=h*.26,r=Math.min(w,h)*.15;disc(c,sx,sy,r,r,p[1]);for(let j=0;j<28;j++){const x=(j*79+8)%w,y=(j*97+12)%(h*.6);if((x-sx)**2+(y-sy)**2>r*r){c.fillStyle='#fee9ba';c.fillRect(x,y,j%4?1:2,j%4?1:2)}}
 for(let k=0;k<2;k++){let d='M-10 '+h;for(let x=-8,j=0;x<w+25;x+=20,j++){const y=h*(.4+k*.17)-(1+Math.sin(j*1.1+k))*h*.10;d+=' L'+x+' '+y}d+=' L'+(w+20)+' '+(h+20)+'Z';cut(c,d,p[2+k],null)}
 for(const [xx,s] of [[w*.06,1],[w*.93,.74]]){c.save();c.translate(xx,h*.6);const f=Math.min(w,h)/300*s;c.scale(f,f);cut(c,'M-23 10 L-23-20 L-16-22 L-17-29 Q-19-38-7-46 Q-3-51 0-57 Q4-49 12-44 Q22-36 17-29 L17-23 L23-19 L23 14Z',p[4],null);for(let q=-12;q<14;q+=9)cut(c,'M'+q+' 0 v-10 q2-6 5 0 v10Z',p[1],null);c.restore()}
 if(state.enc===0){for(const [x,sc] of [[w*.12,.8],[w*.86,.6]]){c.save();c.translate(x,h*.56);c.scale(sc,sc);cut(c,'M-10 3 L-7-1 Q-8-12-1-13 Q6-13 6-1 L9 3Z','#b49a77',p[4],1.3);disc(c,0,4,2,2,'#e9c692');c.restore()}}
 if(state.enc===1){for(const side of [-1,1]){c.save();c.translate(side<0?w*.05:w*.94,h*.65);c.scale(side,.9);
 for(let j=0;j<5;j++){const dx=(j-2)*6;c.beginPath();c.moveTo(dx+3,4);c.quadraticCurveTo(dx+Math.sin(anim*.7+j)*4,-9,dx-3,-19-j%3*7);c.strokeStyle='#506965';c.lineWidth=2;c.stroke();disc(c,dx-3,-19-j%3*7,2.5,5,'#b99b76')}c.restore()}}
 if(state.enc===2){disc(c,sx-3,sy-2,r*.82,r*.82,'#725778');for(let j=0;j<12;j++){const a=j*Math.PI/6+.08;lineArt(c,sx+Math.cos(a)*(r+3),sy+Math.sin(a)*(r+3),sx+Math.cos(a)*(r+7),sy+Math.sin(a)*(r+7),'#efd3a1',1.4)}}
 const y=h*.72;cut(c,'M0 '+y+' Q'+w*.50+' '+(y-h*.17)+' '+w+' '+y+' L'+w+' '+h+' L0 '+h+'Z',p[5],p[4],2);for(let j=0;j<5;j++){c.beginPath();c.ellipse(w*.5,h*1.38,w*(.5+j*.16),h*(.58+j*.035),0,0,Math.PI*2);c.strokeStyle='#d8c7a566';c.lineWidth=j===2?2:1;c.stroke()}
}
function allyPuppet(g,id,t,flinch){
 const char=members[id],m=char.color;
 g.save();g.rotate(flinch*.22);const breath=Math.sin(t*2+id)*1.2;g.translate(0,breath);
 if(id===0){cut(g,'M-12 2 Q-22 11-25 26 L-11 21 L-14 29 L0 24 L14 28 L11 17 L17 20 L13 2Z','#b56c89');cut(g,'M-9-1 Q1-4 11 0 L14 20 L-12 20Z',m);cut(g,'M-18-15 Q-18-31 0-32 Q17-32 16-15 L11-4 Q-2 4-13-5Z','#ffce98');cut(g,'M-22-18 L-18-27 L-9-32 L-5-39 L1-34 L13-37 L17-27 L22-23 L11-15 L7-20 L-5-14 L-3-20 L-15-13Z','#614f71');g.save();g.translate(15,9);g.rotate(.24);cut(g,'M-2-28 L2-33 L3 5 L-2 12Z','#f9d58e');cut(g,'M-6-21 L6-22 L8-18 L-5-17Z','#c36a83');g.restore()}
 if(id===1){cut(g,'M-19 0 L-11-7 L10-7 L20 3 L17 24 L-15 24Z',m);cut(g,'M-15-6 Q-22-16-16-26 Q-11-37 1-36 Q18-36 18-17 L14-5Z','#9ac3be');cut(g,'M-16-17 L17-18 L14-6 Q0-2-13-7Z','#465e71');cut(g,'M-5-35 L-9-43 L2-41 L8-32Z','#f4b271');cut(g,'M-21-1 Q-10 0-5 3 L-6 16 Q-13 24-21 22 Q-29 15-29 4Z','#c9d9aa');cut(g,'M-22 5 L-14 9 L-21 17Z','#71978d',null)}
 if(id===2){cut(g,'M-14 0 Q-23 7-25 17 L-15 14 L-20 26 L-3 20 L9 26 L13 16 L19 20 L15 1Z','#dd925e');cut(g,'M-16-12 Q-17-28-3-32 Q9-34 16-23 L15-11 L8-3 L-9-3Z','#f4c698');cut(g,'M-19-17 Q-20-34-7-37 L-9-43 L2-38 L10-41 L12-34 Q22-29 18-15 L9-20 L2-18 L-5-14 L-5-20Z','#94596c');cut(g,'M-16 7 L1 2 L12 6 L6 12 L-15 16Z',m);cut(g,'M14-8 Q33 7 12 22 L16 15 Q26 6 12-5Z','#e7c07a');lineArt(g,13,-6,13,20,'#e2d8ba',1.2)}
 for(const xx of [-7,7]){disc(g,xx,-13,id===1?2:2.3,2.7,id===1?'#ffde92':ink);cut(g,'M'+(xx-3)+' 20 l6 0 l3 7 l-11 0Z','#57506a',ink,1.5)}
 g.restore()
}
function lineArt(g,x,y,u,v,col,width){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=width;g.stroke()}
function spellCard(g,id){
 const lookup={stab:'blade',shield:'wall',swap:'prism',pulse:'spark',heavy:'comet',parry:'wall',flank:'fang',ember:'nova',ward:'veil'};
 cardArt(g,lookup[id]);if(id==='swap'||id==='flank'){g.save();g.setTransform(1,0,0,1,0,0);g.translate(76,28);cut(g,'M-31-6 L12-6 L9-15 L28-2 L13 9 L15 3 L-31 3Z','#fff0aa',ink,2);cut(g,'M29 12 L-11 12 L-9 6 L-25 17 L-9 26 L-11 20 L29 20Z','#9fd7c4',ink,1.6);g.restore()}
}
function renderStage(){
 const rect=board.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,2);if(board.width!==Math.round(w*d)||board.height!==Math.round(h*d)){board.width=Math.round(w*d);board.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);const p=skies[state.enc];landscape(w,h,p);
 const positions=[.20,.50,.80].map(x=>[w*x,h*.77]),foePos=[w*(.5+(bossLane()-1)*.135),h*.30],as=Math.min(w*.20/55,h*.25/72,1.3),bs=Math.min(w*.65/154,h*.50/104,1.9),act=state.action,u=act?act.age/act.len:0,impact=act&&u>HIT_AT&&u<.86?Math.sin((u-HIT_AT)/(.86-HIT_AT)*Math.PI):0,th=forecast(),used=act?.actor;
 for(let j=0;j<3;j++){const [x,y]=positions[j];disc(c,x,y+as*22,w*.115,as*7,'#35354770');if(th.targets.includes(j)&&state.phase==='fight'){c.beginPath();c.moveTo(...foePos);c.quadraticCurveTo((x+foePos[0])*.5+18,(y+foePos[1])*.5,x,y-9);c.setLineDash([3,6]);c.strokeStyle='#ffdbacba';c.lineWidth=1.3;c.stroke();c.setLineDash([])}}
 const fade=state.phase==='reward'||state.phase==='won';c.save();c.globalAlpha=fade?.33:1;c.translate(foePos[0]+(act?.kind==='card'&&act.damage?impact*7:0),foePos[1]+Math.sin(anim*1.8)*1.6+(act?.kind==='enemy'?Math.sin(Math.min(u/.5,1)*Math.PI)*10:0));c.rotate(act?.kind==='card'&&act.damage?impact*.09:0);c.scale(bs,bs);[owlPuppet,serpentPuppet,regentPuppet][state.enc](c,anim,impact*.6);c.restore();
 for(let lane=0;lane<3;lane++){
  let id=state.line[lane],x=positions[lane][0],y=positions[lane][1],flinch=0;
  if(act?.swapPair&&u<.66){const [a,b]=act.swapPair;if(lane===a||lane===b){const t=Math.min(1,u/.58),other=lane===a?b:a;const before=act.before[lane];id=before;x=positions[lane][0]*(1-t)+positions[other][0]*t;y-=Math.sin(t*Math.PI)*12}}
  if(act?.kind==='card'&&act.damage&&id===used){const pulse=(u<HIT_AT?Math.sin(u/HIT_AT*Math.PI*.5):Math.max(0,1-(u-HIT_AT)/.27));x+=(foePos[0]-x)*.17*pulse;y-=(y-foePos[1])*.33*pulse}
  if(act?.kind==='enemy'&&act.targets.includes(lane)){flinch=impact*.8;y+=impact*5}
  c.save();c.translate(x,y);c.scale(as,as);allyPuppet(c,id,anim,flinch);c.restore();
  if(state.shields[id]>0){c.beginPath();c.ellipse(x,y-as*4,as*23,as*33,0,Math.PI*.02,Math.PI*.98,true);c.strokeStyle='#b4f3db';c.lineWidth=2.8;c.stroke()}
  const chosen=state.selected>=0&&state.phase==='fight',threatened=th.targets.includes(lane),b=document.querySelectorAll('.actor')[lane],name=members[state.line[lane]].name;let ly=Math.min(h-11,positions[lane][1]+as*28+8);
  disc(c,positions[lane][0],ly,Math.min(43,w*.125),9.9,chosen?'#ffe2a3':'#354155',chosen?'#46374b':'#b6b8aa',1.5);
  c.fillStyle=chosen?'#43384a':'#fff0c8';c.font='bold 11px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(name+' · '+(members[state.line[lane]].armor+state.shields[state.line[lane]])+'盾',positions[lane][0],ly);
  if(chosen){const sp=state.hand[state.selected].id,fx=calc(sp,lane),preview=fx.swap?(fx.power?'换防 · 打'+fx.power:'换至'+sides[fx.swap[1]]+'位'):(fx.power?'打 '+fx.power:'加 '+fx.block+' 盾');outline(positions[lane][0],positions[lane][1]-as*40-2,preview,'#fff0ac',12)}
  if(threatened&&!chosen){outline(positions[lane][0]-as*19,positions[lane][1]-as*33,'!', '#ffb397',14)}
  b.style.left=positions[lane][0]+'px';b.style.top=(positions[lane][1]-as*4)+'px';b.style.width=w*.26+'px';b.style.height=Math.max(50,as*72)+'px';
 }
 if(act){let from,to;if(act.kind==='card'){from=positions[act.lane];to=act.damage?foePos:positions[act.swapPair?act.swapPair[1]:act.lane]}else{from=foePos;to=positions[act.targets[0]]}
  if(act.kind==='card'&&u<.37){
   const k=Math.min(1,u/.34),sx=w*(.17+act.sourceIndex*.33),sy=h+15,xx=sx*(1-k)+from[0]*k,yy=sy*(1-k)+(from[1]-16)*k;
   if(!cardMini.has(act.card)){const el=document.createElement('canvas');el.width=150;el.height=63;spellCard(el.getContext('2d'),act.card);cardMini.set(act.card,el)}
   c.save();c.translate(xx,yy);c.rotate(-.2+k*.27);const sc=1-k*.45;c.scale(sc,sc);c.fillStyle='#ffeabe';c.strokeStyle=ink;c.lineWidth=2;c.fillRect(-21,-21,42,45);c.strokeRect(-21,-21,42,45);c.drawImage(cardMini.get(act.card),-20,-20,40,26);c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.font='bold 10px sans-serif';c.fillText(spells[act.card].name,0,15);c.restore()
  }
  if(u<=HIT_AT&&u>.08){const t=Math.min(1,(u-.08)/(HIT_AT-.08)),x=from[0]+(to[0]-from[0])*t,y=from[1]+(to[1]-from[1])*t-Math.sin(t*Math.PI)*25;c.save();c.translate(x,y);c.rotate(t*4);cut(c,'M0-9 L3-3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3-3Z',act.kind==='enemy'?'#ffa387':'#ffdf91',ink,1.6);c.restore()}
  if(act.kind==='enemy'&&act.targets.length>1&&u>.08&&u<=HIT_AT){const t=(u-.08)/(HIT_AT-.08);for(const lane of act.targets.slice(1)){const aim=positions[lane],xx=from[0]+(aim[0]-from[0])*t,yy=from[1]+(aim[1]-from[1])*t-Math.sin(t*Math.PI)*25;disc(c,xx,yy,5,5,'#ffae85',ink,2)}}
  if(act.reflected&&u>=HIT_AT&&u<=RETURN_AT){const t=(u-HIT_AT)/(RETURN_AT-HIT_AT),x=to[0]+(foePos[0]-to[0])*t,y=to[1]+(foePos[1]-to[1])*t-Math.sin(t*Math.PI)*12;disc(c,x,y,6,4,'#c0f2cd',ink,1.4)}
  if(act.returnHit)outline(foePos[0]+18,foePos[1]-18,'反击 −'+act.reflected,'#c9f6c9',15);
  if(u>=HIT_AT&&u<.95){const t=(u-HIT_AT)/(.95-HIT_AT);c.save();c.translate(to[0],to[1]);for(let i=0;i<8;i++){c.rotate(Math.PI/4);lineArt(c,0,-9-t*13,0,-15-t*18,'#ffdd97',2.5)}c.restore();outline(to[0]+18,to[1]-18-t*8,act.caption||'', '#ffe6a0',15)}
 }
}
