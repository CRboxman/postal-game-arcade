'use strict';

const quietStage=matchMedia('(prefers-reduced-motion: reduce)');
const courtImages=['court','aqueduct','eclipse'].map(name=>{
  const image=new Image();
  image.src='assets/'+name+'.webp';
  return image;
});
const stageAtlas=new Image();stageAtlas.src='assets/combat-poses.webp';
const actorsByLane=[];
const stageColors=[
  {sky:'#dca66c',floor:'#ba8960',danger:'#ed866f',air:'#e9ba85'},
  {sky:'#84c3ae',floor:'#7dbaaa',danger:'#e89270',air:'#9bcdb1'},
  {sky:'#dc8975',floor:'#c47b67',danger:'#ffa181',air:'#e6a489'}
];
const cardMarks={
  stab:['V','#6e343e','#f3c58d'],
  shield:['S','#285457','#bce0bf'],
  swap:['R','#4b3c68','#e5cfa6'],
  pulse:['X','#4b3c68','#efd5ab'],
  heavy:['V','#7a4439','#f8d39d'],
  parry:['S','#2c5c5a','#c1dfb5'],
  flank:['R','#764536','#f2ca9a'],
  ember:['X','#873e3f','#ffcd93'],
  ward:['S','#35544d','#c6dfb4']
};

function fillDisk(g,x,y,r,color) {
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
}
function halo(g,x,y,r,color,alpha=1) {
  const f=g.createRadialGradient(x,y,r*.07,x,y,r);
  f.addColorStop(0,color);f.addColorStop(1,'#0000');
  g.save();g.globalAlpha=alpha;g.fillStyle=f;
  g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
function trace(g,x,y,x2,y2,color,width=1) {
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
}
function tintGlow(g,x,y,r,color,alpha) {
  g.save();g.globalCompositeOperation='screen';halo(g,x,y,r,color,alpha);g.restore();
}
function ellipse(g,x,y,rx,ry,color,stroke,width=1) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(color){g.fillStyle=color;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function strokeText(g,text,x,y,color,size=13,background='#101321') {
  g.font='800 '+size+'px "PingFang SC",sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=3.5;
  g.strokeStyle=background;g.strokeText(text,x,y);
  g.fillStyle=color;g.fillText(text,x,y);
}
function clamp01(v) {return Math.max(0,Math.min(1,v));}
function elapsed(u,start,end){return clamp01((u-start)/(end-start));}
function smooth(u){return u*u*(3-2*u);}

function spellCard(g,id) {
  const [shape,surface,light]=cardMarks[id]||cardMarks.stab;
  const w=g.canvas.width,h=g.canvas.height;
  g.clearRect(0,0,w,h);
  g.fillStyle='#241a32';g.fillRect(0,0,w,h);
  g.fillStyle=surface;g.fillRect(3,3,w-6,h-6);
  g.strokeStyle=light+'75';g.lineWidth=1.3;g.strokeRect(6,6,w-12,h-12);
  for(let i=0;i<30;i++){
    const x=(i*53)%w,y=(i*29)%h;
    g.fillStyle=i%3===0?'#ffe1aa36':'#23112940';
    g.fillRect(x,y,i%4+1,1);
  }
  g.save();g.translate(w*.55,h*.51);g.scale(h/55,h/55);
  g.lineCap='round';g.lineJoin='round';
  ellipse(g,0,0,24,24,'#231a2bb9',light+'a1',1.05);
  for(const x of [-46,46]){
    trace(g,x-9,0,x+9,0,light+'91',1.2);
    diamond(g,x,0,3.3,light);
  }
  const paths={
    S:'M-19 -11 L-2 -21 L17 -11 L15 5 Q12 17 0 22 Q-17 16-19 2Z M-8 -4 L-2 2 L8 -10',
    R:'M-21 -7 L14 -7 M8 -14 L16 -7 L8 0 M21 7 L-14 7 M-8 0 L-16 7 L-8 14',
    X:'M0 -22 L5 -6 L21 0 L6 5 L0 22 L-5 5 L-20 0 L-6 -5 Z M-14 -13 L14 13 M14 -13 L-14 13',
    V:'M-15 17 L5 -7 L22 -20 L15 -3 L-9 19Z M-14 9 L-5 19 M-14 17 L-21 23'
  };
  const emblem=new Path2D(paths[shape]);
  g.strokeStyle='#20152b';g.lineWidth=6.7;g.stroke(emblem);
  g.strokeStyle=light;g.lineWidth=3.25;g.stroke(emblem);
  g.restore();
}

function diamond(g,x,y,size,color){
  g.beginPath();g.moveTo(x,y-size);g.lineTo(x+size*.78,y);
  g.lineTo(x,y+size);g.lineTo(x-size*.78,y);g.closePath();
  g.fillStyle=color;g.fill();
}

function backdrop(g,w,h,theme,actionStrength) {
  g.fillStyle='#221b31';g.fillRect(0,0,w,h);
  const courtImage=courtImages[state.enc];
  if(courtImage.naturalWidth){
    const scale=Math.max(w/courtImage.width,h/courtImage.height);
    const dw=courtImage.width*scale,dh=courtImage.height*scale;
    g.drawImage(courtImage,(w-dw)*.5,(h-dh)*.42,dw,dh);
  }
  const shadow=g.createLinearGradient(0,0,0,h);
  shadow.addColorStop(0,'#24182c10');shadow.addColorStop(.56,'#21172b00');
  shadow.addColorStop(1,'#17111c83');
  g.fillStyle=shadow;g.fillRect(0,0,w,h);
  if(actionStrength>.03)tintGlow(g,w*.5,h*.49,w*.39,theme.sky,actionStrength*.13);
  g.save();
  for(const x of [14,w-14]){
    diamond(g,x,14,3.4,theme.floor+'b0');
    diamond(g,x,h-14,3.4,theme.floor+'b0');
  }
  g.restore();
}

function getPose(g,name,x,floor,bodyHeight,facing=1,style={}) {
  const row=combatPoses[name];
  if(!row)return [x,floor-bodyHeight*.68];
  const [sx,sy,sw,sh,footX,footY,body,tipX,tipY]=row;
  const scale=bodyHeight/body;
  if(style.draw!==false&&stageAtlas.naturalWidth){
    g.save();g.globalAlpha=style.opacity??1;
    g.translate(x,floor);g.scale(facing,1);
    if(style.tilt)g.rotate(style.tilt*facing);
    g.drawImage(stageAtlas,sx,sy,sw,sh,-footX*scale,-footY*scale,sw*scale,sh*scale);
    g.restore();
  }
  if(tipX===undefined)return [x+facing*bodyHeight*.16,floor-bodyHeight*.62];
  return [x+(tipX-footX)*scale*facing,floor+(tipY-footY)*scale];
}

function courtRune(g,x,y,rx,active,selected,theme) {
  const hue=active?theme.danger:theme.floor;
  const pulse=quietStage.matches?.75:.64+.12*Math.sin(anim*5);
  ellipse(g,x,y+1,rx,rx*.27,'#171224',hue+(active?'ee':'c4'),active?2.2:1.15);
  ellipse(g,x,y-1,rx*.82,rx*.19,active?hue+'3d':'#51425990',hue+'a0',1);
  if(active){
    for(const offset of [-1,1]){
      const bx=x+offset*(rx*.82);
      diamond(g,bx,y-7,3.5+pulse,hue);
      trace(g,bx,y-12,bx,y-18,hue+'80',1.2);
    }
  }
  if(selected) {
    trace(g,x-rx*.64,y+8,x+rx*.64,y+8,'#f1ca8d',1.35);
    diamond(g,x,y+8,3.3,'#f1ca8d');
  }
}

function shieldFx(g,x,y,h,intensity) {
  const rx=h*.38,ry=h*.45,edge=intensity>0?'#ceedd0':'#97cfb1';
  g.save();g.translate(x,y);
  g.beginPath();
  g.moveTo(-rx,-ry*.48);g.quadraticCurveTo(0,-ry*.98,rx,-ry*.48);
  g.quadraticCurveTo(rx*.86,ry*.39,0,ry*.82);
  g.quadraticCurveTo(-rx*.86,ry*.39,-rx,-ry*.48);g.closePath();
  g.fillStyle='#21534d64';g.fill();
  g.strokeStyle='#171526';g.lineWidth=6;g.stroke();
  g.strokeStyle=edge;g.lineWidth=2+intensity*2;g.stroke();
  trace(g,-rx*.60,0,-rx*.20,ry*.35,edge+'b0',1.6);
  trace(g,rx*.59,0,rx*.20,ry*.35,edge+'b0',1.6);
  diamond(g,0,-ry*.46,4.0,edge);
  g.restore();
}

function allyPose(id,act,u,underAttack,brace) {
  const set=['mage','guard','bow'][id];
  if(act?.kind==='card'&&act.actor===id&&act.swapPair&&u<.63&&id===2)return 'bow-dash';
  if(act?.kind==='card'&&act.actor===id&&act.damage){
    if(id===2){
      if(u<.08)return 'bow-idle';
      if(u<.19)return 'bow-aim';
      if(u<.28)return 'bow-draw';
      if(u<.52)return 'bow-release';
      if(u<.73)return 'bow-follow';
    }
    if(id!==2){
      if(u<.11)return set+'-idle';
      if(u<.29)return id===0?'mage-aim':'guard-block';
      if(u<.69)return id===0?'mage-fire':'guard-swing';
    }
  }
  if(underAttack&&u>.49&&u<.77&&!brace)return set+'-hurt';
  if(brace)return id===0?'mage-aim':id===1?'guard-block':'bow-guard';
  return set+'-idle';
}

function strikeFlight(g,start,end,u,isArrow,theme,foe=false) {
  const f=elapsed(u,foe?.32:.29,HIT_AT);
  const vx=end[0]-start[0],vy=end[1]-start[1],arc=foe?12:-12;
  const interpolate=(f)=>[
    start[0]+vx*f,
    start[1]+vy*f+Math.sin(f*Math.PI)*arc
  ];
  const [x,y]=interpolate(f);
  const [tailX,tailY]=interpolate(Math.max(0,f-(quietStage.matches?.07:.25)));
  const edge=foe?theme.danger:isArrow?'#fff09c':'#a9d1b1';
  g.save();g.globalCompositeOperation='screen';
  trace(g,tailX,tailY,x,y,edge+'50',isArrow?7:11);
  trace(g,tailX,tailY,x,y,edge+'d7',isArrow?1.9:3.1);
  halo(g,x,y,isArrow?11:22,edge,isArrow?.61:.77);g.restore();
  if(isArrow){
    const ang=Math.atan2(y-tailY,x-tailX);
    g.save();g.translate(x,y);g.rotate(ang);
    trace(g,-13,0,5,0,'#fff4be',1.75);
    g.fillStyle='#ffd480';
    g.fill(new Path2D('M7 0 L-1 -3 L0 0 L-1 3Z'));
    g.restore();
  }else{
    fillDisk(g,x,y,foe?4.5:5.2,'#fff2c9');
  }
}

function guardianAttack(g,key,start,end,u,lane,theme){
  if(key==='owl'){
    strikeFlight(g,start,end,u,false,theme,true);
    return;
  }
  const t=clamp01(elapsed(u,.32,HIT_AT));
  const [sx,sy]=start,[ex,ey]=end;
  g.save();
  g.globalCompositeOperation='screen';
  if(key==='serpent'){
    for(const side of [-1,1]){
      const point=(f)=>[sx+(ex-sx)*f+side*Math.sin(f*Math.PI*2.5)*19*(1-f),sy+(ey-sy)*f-side*Math.sin(f*Math.PI)*13];
      const tail=Math.max(0,t-(quietStage.matches?.10:.36));
      g.beginPath();
      g.moveTo(...point(tail));
      for(let i=1;i<=12;i++)g.lineTo(...point(tail+(t-tail)*i/12));
      g.strokeStyle=side===1?'#a9dcc8':'#6bafac';g.lineWidth=side===1?2.6:1.6;
      g.stroke();
      const [x,y]=point(t);
      tintGlow(g,x,y,15,side===1?'#80c1a8':'#78aeaa',.65);
    }
  }else{
    const y=ey-(ey-sy)*((1-t)**2)-Math.sin(Math.PI*t)*45;
    const charge=clamp01((t-.1)*1.27);
    const span=(8+charge*24)*(1-t*.79);
    ellipse(g,ex,ey+26,span+8,5,null,theme.danger+'da',1.3);
    tintGlow(g,ex,y,span+7,theme.danger,.68);
    trace(g,ex,y-52,ex,y,theme.danger+'a0',Math.max(3,span*.36));
    trace(g,ex,y-33,ex,y,'#fce0c9',2);
    if(!quietStage.matches&&lane!==1){
      trace(g,ex+(lane===0?-13:13),y-28,ex,y-1,theme.danger+'86',1.8);
    }
    fillDisk(g,ex,y,3.4,'#fff1cf');
  }
  g.restore();
}

function hitFx(g,x,y,p,palette,style) {
  const f=clamp01(p),shield=style==='shield';
  g.save();g.globalAlpha=(1-f)**1.17;
  if(!quietStage.matches){
    for(let j=0;j<9;j++){
      const angle=j*2.399+(shield?.4:1.08)+f*.28;
      const r=(shield?24:38)*(f+.12)*(1+(j%3)*.16);
      const sx=x+Math.cos(angle)*r,sy=y+Math.sin(angle)*r*.69;
      diamond(g,sx,sy,(3+j%3)*(1-f*.65),j%3===0?'#fff0c3':palette);
    }
  }
  ellipse(g,x,y,7+f*27,5+f*20,null,palette,(1-f)*2.5+.7);
  diamond(g,x,y,(shield?9:14)*(1-f)+1,palette);
  diamond(g,x,y,(shield?5:8)*(1-f)+1,'#fff1c9');
  g.restore();
}

function renderStage(){
  const rect=board.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(!w||!h)return;
  const d=Math.min(devicePixelRatio||1,2),nw=Math.round(w*d),nh=Math.round(h*d);
  if(board.width!==nw||board.height!==nh){board.width=nw;board.height=nh;}
  c.setTransform(nw/w,0,0,nh/h,0,0);
  const theme=stageColors[state.enc],act=state.action,u=act?act.age/act.len:0,th=forecast();
  const impact=act&&u>=HIT_AT&&u<.82?Math.sin(elapsed(u,HIT_AT,.82)*Math.PI):0;
  const apes=[.20,.50,.80].map(v=>[w*v,h*.855]);
  const tall=Math.min(120,w*.31,h*.35);
  const monsterBody=Math.min(196,h*.36,w*.43);
  const bossX=w*(.5+(th.lane-1)*.165);
  const bossFloor=h*.53;
  const bossKeys=['owl','serpent','regent'];
  const key=bossKeys[state.enc];
  const bossHit=act?.kind==='card'&&act.damage;
  const bossMode=bossHit&&u>.52&&u<.83?'hurt':act?.kind==='enemy'&&u>.14&&u<.59?'lunge':'idle';
  const lunge=bossMode==='lunge'&&!quietStage.matches?Math.sin(elapsed(u,.14,.59)*Math.PI)*h*.058:0;
  const hitDisplacement=bossHit?impact*7:0;
  backdrop(c,w,h,theme,impact);
  const by=bossFloor+lunge-hitDisplacement+(quietStage.matches?0:Math.sin(anim*1.7)*3);

  ellipse(c,bossX,bossFloor+8,monsterBody*.49,Math.max(7,monsterBody*.047),'#101421a9');
  const enemyCharge=act?.kind==='enemy'&&u>0&&u<HIT_AT?Math.sin(u/HIT_AT*Math.PI):0;
  tintGlow(c,bossX,bossFloor-monsterBody*.44,monsterBody*.65,theme.sky,.10+impact*.10+enemyCharge*.10);
  const reward=state.phase==='reward'||state.phase==='won';
  getPose(c,key+'-'+bossMode,bossX+hitDisplacement,by,monsterBody,1,{tilt:bossHit?impact*.025:0,opacity:reward?.34:1});
  const bossContact=[bossX+hitDisplacement,by-monsterBody*.55];
  for(const [lane,[x,y]] of apes.entries()){
    courtRune(c,x,y+4,Math.min(w*.136,51),th.targets.includes(lane)&&state.phase==='fight',state.selected>=0,theme);
  }

  for(let lane=0;lane<3;lane++){
    let id=state.line[lane],x=apes[lane][0],y=apes[lane][1];
    if(act?.swapPair&&u<.69){
      const [a,b]=act.swapPair;
      if(lane===a||lane===b){
        const k=smooth(elapsed(u,.09,.64)),other=lane===a?b:a;
        id=act.before[lane];x=x+(apes[other][0]-x)*k;
        y-=Math.sin(k*Math.PI)*(lane===a?23:11);
        if(!quietStage.matches&&k>.12&&k<.97){
          const span=19*Math.sin(k*Math.PI);
          tintGlow(c,x,y-tall*.53,span+19,theme.floor,.32);
          trace(c,x+(lane===a?-span:span),y+4,x,y,theme.floor+'b0',2.7);
        }
      }
    }
    const underAttack=act?.kind==='enemy'&&act.targets.includes(lane);
    const wholeGuard=underAttack&&(act.resolve?(act.lossByLane?.[lane]===0):state.shields[id]+members[id].armor>=act.power);
    if(underAttack&&!wholeGuard&&!quietStage.matches){x+=(x-bossX)*.043*impact;y+=3.2*impact;}
    const mirrors=bossX-x<0?-1:1;
    const used=act?.kind==='card'&&act.actor===id;
    const height=tall*(id===1?.96:1);
    const pose=allyPose(id,act,u,underAttack,wholeGuard);
    ellipse(c,x,y+4,height*.23,Math.max(5,height*.056),'#070c13b9');
    getPose(c,pose,x,y,height,mirrors,{tilt:underAttack&&!wholeGuard?impact*.09:0});
    if(state.shields[id]>0||wholeGuard&&u>.15||used&&act.block&&u>.27){
      shieldFx(c,x,y-height*.54,height,wholeGuard?impact:0);
    }
    const xSlot=apes[lane][0],ySlot=apes[lane][1];
    const actor=actorsByLane[lane]||(actorsByLane[lane]=document.querySelector('#allies').children[lane]);
    if(actor){
      actor.style.left=xSlot+'px';
      actor.style.top=(ySlot-height*.49)+'px';
      actor.style.width=w*.29+'px';
      actor.style.height=Math.max(48,height+4)+'px';
    }
    const warning=th.targets.includes(lane)&&state.phase==='fight';
    const chosen=state.selected>=0&&state.phase==='fight';
    const yy=Math.min(h-10,ySlot+21);
    ellipse(c,xSlot,yy,Math.min(w*.133,53),9.2,chosen?'#d0ab75':'#231a2e',warning?theme.danger+'bb':'#ba927878',.8);
    const current=state.line[lane],shield=state.shields[current]+members[current].armor;
    c.fillStyle=chosen?'#171327':'#fff1c9';c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+(w<315?9.5:10.5)+'px system-ui';
    c.fillText(members[current].name+' · '+shield+'盾',xSlot,yy);
    if(chosen){
      const effect=calc(state.hand[state.selected].id,lane);
      const preview=effect.swap?(effect.power?'换位 · '+effect.power:'换位'):(effect.power?'打击 '+effect.power:'护盾 +'+effect.block);
      strokeText(c,preview,xSlot,ySlot-height-7,'#fae9a6',11);
    }
  }

  if(!act)return;
  const hitProgress=elapsed(u,HIT_AT,.80);
  if(act.kind==='card'){
    const fromSlot=apes[act.swapPair?act.swapPair[1]:act.lane];
    if(act.damage){
      if(u>=.29&&u<HIT_AT){
        const facing=bossX-fromSlot[0]<0?-1:1;
        const charged=act.actor===2?'bow-release':act.actor===0?'mage-fire':'guard-swing';
        const row=getPose(c,charged,fromSlot[0],fromSlot[1],tall*(act.actor===1?.96:1),facing,{draw:false});
        strikeFlight(c,row,bossContact,u,act.actor===2,theme);
      }
      if(u>=HIT_AT&&u<.88){
        hitFx(c,bossContact[0],bossContact[1],hitProgress,'#ffe5a4','hit');
        strokeText(c,act.caption,bossContact[0]+25,bossContact[1]-22-hitProgress*24,'#fff3c3',19);
      }
    }
    if(act.block&&u>=HIT_AT&&u<.89){
      hitFx(c,fromSlot[0],fromSlot[1]-tall*.53,hitProgress,'#bfffdc','shield');
      strokeText(c,act.caption,fromSlot[0],fromSlot[1]-tall-4,'#c7ffe1',15);
    }
  }else{
    for(const i of act.targets){
      const end=[apes[i][0],apes[i][1]-tall*.53];
      const tellX=key==='serpent'?bossX+(i===0?-1:1)*monsterBody*.14:bossX;
      const start=[tellX,by-monsterBody*.49];
      if(u>=.32&&u<HIT_AT)guardianAttack(c,key,start,end,u,i,theme);
      if(u>=HIT_AT&&u<.82){
        const block=act.lossByLane?.[i]===0;
        hitFx(c,end[0],end[1],hitProgress,block?'#a7dac4':theme.danger,block?'shield':'hit');
        strokeText(c,block?'格挡':'−'+(act.lossByLane?.[i]||0),end[0],end[1]-31-hitProgress*18,block?'#bfe3be':'#ffdbba',15);
      }
      if(act.reflected&&u>.65&&u<RETURN_AT)strikeFlight(c,end,bossContact,.29+elapsed(u,.65,RETURN_AT)*.23,false,theme);
    }
    if(act.reflected&&u>=RETURN_AT)hitFx(c,bossContact[0],bossContact[1],elapsed(u,RETURN_AT,1),'#9ad5bd','shield');
  }
}
