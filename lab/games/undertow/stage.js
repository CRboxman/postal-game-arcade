"use strict";

const UndertowStage = (() => {
  const schools = [
    {x:54,y:156,speed:14,n:14,scale:.68,phase:1.2},
    {x:298,y:288,speed:-19,n:10,scale:.92,phase:3.5},
    {x:92,y:450,speed:12,n:19,scale:.79,phase:4.8},
    {x:252,y:535,speed:-13,n:7,scale:1.28,phase:5.7}
  ];
  const nearFronds = [
    [10,548,1,.2,6],[4,360,1,2.1,4],[394,554,-1,4.1,6],
    [400,390,-1,1.7,3],[395,245,-1,3.9,5]
  ];

  function disc(g,x,y,r) {
    g.beginPath();
    g.arc(x,y,r,0,Math.PI*2);
  }

  function shoals(g,t,biome) {
    g.save();
    g.fillStyle=biome===2?"#bda7c1":"#9dccc2";
    for (const school of schools) {
      const centerX=((school.x+t*school.speed+85)%570+570)%570-85;
      const centerY=school.y+Math.sin(t*.43+school.phase)*21;
      const direction=Math.sign(school.speed);
      for(let i=0;i<school.n;i++) {
        const x=centerX+Math.sin(i*10.761+school.phase)*52, y=centerY+Math.cos(i*27.597)*24;
        const scale=school.scale*(.62+(i%5)*.13);
        g.save();g.translate(x,y);g.scale(direction*scale,scale);
        g.globalAlpha=.10+(i%5)*.026;
        g.beginPath();
        g.moveTo(7,0);g.quadraticCurveTo(2,-4,-5,-1);g.lineTo(-9,-3-Math.sin(i+t*7)*1.4);
        g.lineTo(-8,3);g.lineTo(-4,1);g.quadraticCurveTo(2,4,7,0);
        g.fill();
        g.restore();
      }
    }
    g.restore();
  }

  const biomes = [
    {sea:["#206d86","#104663","#08243b"], bed:["#123e55","#1d5c6a"], rock:["#1b3047","#345166","#50737a"], flora:["#63b79c","#b88e91"]},
    {sea:["#486077","#283452","#151b33"], bed:["#2e3557","#545977"], rock:["#262e45","#3f4867","#817b92"], flora:["#87b6ae","#bc9592"]},
    {sea:["#574752","#3f2c43","#231a32"], bed:["#493146","#795164"], rock:["#2d2840","#533e52","#a67975"], flora:["#bc8fba","#e8a47f"]}
  ];
  const ridges = Array.from({length:19},(_,i)=>Math.sin(i*2.835)*Math.cos(i*.61)*8);
  const waterbit = Array.from({length:100},(_,i)=>({
    x:((i*139.154)%400), y:(i*79.526)%600, a:i*.428, size:(i%4)+1
  }));
  const n = (value, min, max) => Math.min(max,Math.max(min,value));

  function shore(y,side,biome) {
    const z=n(y/34,0,ridges.length-1.01);
    const from=Math.floor(z), t=z-from;
    const body=32+10*Math.sin((y+biome*71)*.012+side*.9)
      +(ridges[from]*(1-t)+ridges[from+1]*t)+Math.max(0,Math.sin(y*.019+biome)*9);
    return side===0?body:400-body;
  }
  const vesselOutline = [
    [-8,-24],[8,-24],[-23,-8],[23,-8],[-23,8],[23,8],[-18,16],[18,16],[0,24]
  ];
  function hullBounds(y,biome,heading) {
    if(heading===undefined)return [shore(y,0,biome)+9,shore(y,1,biome)-9];
    const cos=Math.cos(heading),sin=Math.sin(heading);
    let left=-Infinity,right=Infinity;
    for(const [x,offsetY] of vesselOutline){
      const dx=x*cos-offsetY*sin;
      const sideY=y+x*sin+offsetY*cos;
      left=Math.max(left,shore(sideY,0,biome)-dx+1.5);
      right=Math.min(right,shore(sideY,1,biome)-dx-1.5);
    }
    return [left,right];
  }

  function polygon(g,pts) {
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
    for(let j=1;j<pts.length;j++)g.lineTo(pts[j][0],pts[j][1]);
    g.closePath();
  }
  const seabeds = new Map();
  const viewHeight = 600;
  const landmarks = [
    [[65,157,24],[337,271,17],[62,411,22],[343,535,18]],
    [[60,130,25],[77,278,42],[316,444,34],[315,521,21]],
    [[62,197,23],[325,303,34],[67,457,31],[342,545,28]]
  ];
  function noise(seed) {
    const wave=Math.sin(seed*6.84317+49.135)*43758.5453;
    return wave-Math.floor(wave);
  }
  function sweep(g,x,y,rx,ry,color) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
  }

  function strata(g,biome,side) {
    const palette=biomes[biome], sign=side?-1:1, edge=side?408:-8;
    const ridge=Array.from({length:35},(_,i)=>{
      const y=i*18-5;
      return [shore(y,side,biome),y];
    });
    const bands=[{shift:24,drop:28,ink:palette.bed[0],fade:.76},
      {shift:12,drop:15,ink:palette.rock[0],fade:.97},{shift:0,drop:0,ink:palette.rock[1],fade:1}];
    for(const band of bands){
      g.globalAlpha=band.fade;
      g.fillStyle=band.ink;
      polygon(g,[[edge,-20],...ridge.map(([x,y])=>[x+sign*band.shift,y+band.drop]),[edge,640]]);g.fill();
    }
    g.globalAlpha=1;
    for(let i=0;i<ridge.length-1;i++){
      const [x,y]=ridge[i],[x2,y2]=ridge[i+1], width=8+noise(i+side*6)*24;
      g.fillStyle=i%4===0?palette.rock[2]:palette.rock[0];
      g.globalAlpha=.20+noise(i*2+biome)*.45;
      polygon(g,[[x-2*sign,y],[x2,y2],[x2-width*sign,y2+9],[x-width*.64*sign,y+6]]);g.fill();
      g.strokeStyle=palette.rock[2];g.lineWidth=.75;
      g.beginPath();g.moveTo(x-sign*3,y+2);g.lineTo(x2-sign*7,y2-2);g.lineTo(x2-sign*width,y2+6);g.stroke();
    }
    g.globalAlpha=1;
    for(let i=0;i<108;i++){
      const y=noise(i*1.4+side*11)*viewHeight,x=shore(y,side,biome)-sign*(4+28*noise(i+48));
      const height=1+noise(i+80)*5,width=2+noise(i+70)*9;
      sweep(g,x,y,width,height,i%3===0?palette.rock[2]+"52":palette.rock[0]+"70");
    }
  }

  function reefFans(g,x,y,size,biome,seed) {
    const palette=biomes[biome];
    g.save();g.translate(x,y);g.scale(size/32,size/32);
    sweep(g,3,5,29,9,"#04192695");
    for(let i=0;i<8;i++) {
      const angle=-2.8+i*.34,len=15+noise(seed+i)*26;
      const dx=Math.cos(angle)*len,dy=Math.sin(angle)*len;
      g.strokeStyle=palette.flora[i%2]+"b0";g.lineWidth=1.8+noise(i+seed*9)*1.9;
      g.beginPath();g.moveTo(0,6);g.quadraticCurveTo(dx*.33,dy*.84,dx,dy);g.stroke();
      for(const side of [-1,1]) {
        g.beginPath();g.moveTo(dx*.46,dy*.69);g.quadraticCurveTo(dx*.64+side*7,dy*.88+3,dx*.69+side*10,dy*1.08);g.stroke();
        sweep(g,dx*.69+side*10,dy*1.08,1.3,1.7,palette.flora[i%2]);
      }
      sweep(g,dx,dy,1.4,1.8,palette.flora[i%2]);
    }
    g.restore();
  }

  function wreck(g,x,y,size,seed) {
    g.save();g.translate(x,y);g.rotate(seed*.47-.5);g.scale(size/32,size/32);
    sweep(g,4,7,24,38,"#11172cb0");
    const steel=g.createLinearGradient(-16,0,20,0);
    steel.addColorStop(0,"#3d5869");steel.addColorStop(.54,"#283646");steel.addColorStop(1,"#101d2b");
    g.fillStyle=steel;
    polygon(g,[[-13,-36],[7,-32],[14,-19],[11,22],[2,36],[-17,23],[-19,-21]]);g.fill();
    g.strokeStyle="#6e8a90";g.lineWidth=1.8;g.lineCap="round";
    for(let y=-27;y<=25;y+=8) {
      g.beginPath();g.moveTo(-17,y-3);g.quadraticCurveTo(-3,y+7,11,y);g.stroke();
      g.strokeStyle=y%3?"#61797d":"#aa8b72";
    }
    g.lineWidth=2.1;g.strokeStyle="#90a69a";
    g.beginPath();g.moveTo(-13,-35);g.lineTo(-9,19);g.lineTo(2,35);g.stroke();
    for(let i=0;i<10;i++) {
      const y=(noise(i+seed*5)-.5)*63,x=(noise(i*2+14)-.5)*32;
      sweep(g,x,y,2.4,1.2,i%3?"#bb956c92":"#73b6af9e");
    }
    g.restore();
  }

  function chimney(g,x,y,size,seed) {
    g.save();g.translate(x,y);g.scale(size/32,size/32);
    sweep(g,1,9,28,13,"#24142792");
    const mineral=g.createLinearGradient(-16,-16,14,15);
    mineral.addColorStop(0,"#9e665e");mineral.addColorStop(.45,"#593b4b");mineral.addColorStop(1,"#2f233e");
    g.fillStyle=mineral;
    polygon(g,[[-23,13],[-16,3],[-13,-22],[-7,-29],[-2,-20],[0,3],[17,10],[24,18],[4,22],[-15,20]]);g.fill();
    sweep(g,-9,-25,6,3,"#dea385");sweep(g,-9,-26,3.4,1.7,"#43263c");
    for(let i=0;i<6;i++){
      const x=-14+noise(i+seed)*12,y=-20+noise(i+25)*39;
      g.fillStyle=i%2?"#d38c6978":"#bd665c81";g.fillRect(x,y,1.4,4+noise(i)*8);
    }
    g.restore();
  }

  function makeSeabed(biome) {
    const layer=document.createElement("canvas");layer.width=800;layer.height=1200;
    const g=layer.getContext("2d");g.scale(2,2);
    const palette=biomes[biome],water=g.createLinearGradient(0,0,84,viewHeight);
    palette.sea.forEach((ink,i)=>water.addColorStop(i/2,ink));
    g.fillStyle=water;g.fillRect(0,0,400,viewHeight);
    const pockets=biome===0?[[94,307,105,92],[315,460,112,125]]:
      biome===1?[[142,264,130,74],[292,477,102,132]]:[[118,324,107,90],[305,449,96,112]];
    for(const [x,y,rx,ry] of pockets){
      g.save();g.translate(x,y);g.scale(rx,ry);
      const floor=g.createRadialGradient(0,0,.13,0,0,1);
      floor.addColorStop(0,palette.bed[1]+"b7");
      floor.addColorStop(.52,palette.bed[1]+"31");floor.addColorStop(1,palette.bed[1]+"00");
      g.fillStyle=floor;g.fillRect(-1,-1,2,2);g.restore();
    }
    // Broken sediment contours establish a bottom plane between the two banks.
    g.lineCap="round";
    for(let i=0;i<78;i++){
      const y=i*8+noise(i+2)*7, x=15+noise(i+8)*187, w=40+noise(i*2+biome)*166;
      g.strokeStyle=i%3===0?palette.bed[1]+"68":palette.bed[0]+"8c";
      g.lineWidth=.6+noise(i*3+biome)*1.8;
      g.beginPath();g.moveTo(x,y);
      g.bezierCurveTo(x+w*.34,y-16,x+w*.68,y+7,x+w,y-8);g.stroke();
    }
    for(let i=0;i<2850;i++){
      const x=noise(i+37)*400,y=noise(i+61)*viewHeight, radius=.28+noise(i+89)*1.5;
      g.fillStyle=i%5===0?palette.flora[0]+"3c":i%3===0?palette.rock[2]+"44":"#03172534";
      g.fillRect(x,y,radius*1.8,radius);
    }
    strata(g,biome,0);strata(g,biome,1);
    for(const [i,[x,y,r]] of landmarks[biome].entries()){
      if(biome===0) reefFans(g,x,y,r,biome,i*9);
      else if(biome===1) wreck(g,x,y,r,i);
      else chimney(g,x,y,r,i*9);
    }
    const depth=g.createLinearGradient(0,0,0,viewHeight);
    depth.addColorStop(0,"#03142600");depth.addColorStop(.52,"#04132621");depth.addColorStop(1,"#080c2362");
    g.fillStyle=depth;g.fillRect(0,0,400,viewHeight);
    return layer;
  }

  function background(g,w,h,t,biome) {
    if(!seabeds.has(biome))seabeds.set(biome,makeSeabed(biome));
    g.drawImage(seabeds.get(biome),0,0,w,h);
    const surface=g.createRadialGradient(164+Math.sin(t*.4)*29,-76,10,182,8,h*.65);
    surface.addColorStop(0,biome===2?"#e8ac9b5e":"#b9ffee75");
    surface.addColorStop(.58,"#5cafd82e");surface.addColorStop(1,"#6ae6e900");
    g.fillStyle=surface;g.fillRect(0,0,w,h);
    if(biome===0)shoals(g,t,biome);
    for(const dot of waterbit) {
      const y=((dot.y-t*(3+dot.size*1.4))%h+h)%h;
      const x=dot.x+Math.sin(dot.a+t*.4)*8;
      g.fillStyle=dot.size===1?"#64b6bd2f":"#c3e8d32c";
      g.fillRect(x,y,dot.size*.55,dot.size*.55);
    }
  }

  function searchlight(g,ship,biome,scanning) {
    if(!ship)return;
    g.save();g.translate(ship.x,ship.y);g.rotate(ship.heading);
    const beam=g.createLinearGradient(0,15,0,171);
    beam.addColorStop(0,"#fffacebd");beam.addColorStop(.29,biome===2?"#ffc89a60":"#d4fff07d");
    beam.addColorStop(.74,biome===2?"#fad39139":"#8cf4e62e");beam.addColorStop(1,"#84ffed00");
    g.fillStyle=beam;
    g.beginPath();g.moveTo(-8,12);g.quadraticCurveTo(-26,74,-61,155);
    g.quadraticCurveTo(0,185,61,155);g.quadraticCurveTo(26,74,8,12);g.closePath();
    g.clip();g.globalCompositeOperation="screen";g.fillRect(-62,10,124,170);
    // Reuse the lit material from the same world position.
    g.rotate(-ship.heading);g.translate(-ship.x,-ship.y);
    g.globalAlpha=scanning?.24:.10;
    g.drawImage(seabeds.get(biome),0,0,400,viewHeight);
    g.restore();
  }

  function foreground(g,t,biome,shipX) {
    if(biome===2)return;
    g.save();g.lineCap="round";
    for (const [x,y,side,phase,blades] of nearFronds) {
      const drift=Math.sin(t*.76+phase)*5+(shipX-200)*.014;
      const density=biome===1?blades-2:blades;
      for(let i=0;i<density;i++){
        const width=8+noise(i+phase)*5,length=42+noise(i+phase*3)*84;
        const bend=side*(10+i*4)+(2+i*.3)*drift;
        const lean=side*(2+noise(i+4)*12);
        const stem=g.createLinearGradient(x,y,x+bend,y-length);
        stem.addColorStop(0,biome===1?"#1b2e3c":"#102b34");
        stem.addColorStop(.62,biome===1?"#405764d2":"#325a58e8");
        stem.addColorStop(1,biome===1?"#7b9b91b0":"#6e9b80da");
        g.fillStyle=stem;
        g.beginPath();g.moveTo(x+lean,y+i*4);
        g.bezierCurveTo(x+bend*.6-width*.5,y-length*.38,x+bend-width,y-length*.75,x+bend,y-length);
        g.bezierCurveTo(x+bend+width*.66,y-length*.78,x+bend*.62+width*.67,y-length*.33,x+lean+3,y+i*4);
        g.fill();
        g.strokeStyle="#a5bc8f57";g.lineWidth=.65;
        g.beginPath();g.moveTo(x+lean+2,y+i*4);
        g.bezierCurveTo(x+bend*.62,y-length*.39,x+bend-width*.3,y-length*.75,x+bend,y-length+2);g.stroke();
      }
    }
    g.restore();
  }

  function wake(g,wakePoints,t) {
    if(wakePoints.length<2) return;
    g.save();
    g.lineCap="round";
    for(const offset of [-1,1]) {
      for(let i=1;i<wakePoints.length;i++) {
        const prev=wakePoints[i-1], current=wakePoints[i];
        const life=Math.max(0,1-(t-current.t)/.93);
        if(life===0) continue;
        const spread=offset*(6+(1-life)*8);
        const span=offset*(6+(1-Math.max(0,1-(t-prev.t)/.93))*8);
        g.strokeStyle="rgba(135,247,226,"+(life*.22)+")";g.lineWidth=3.4*life+.55;
        g.beginPath();
        g.moveTo(prev.x+span*Math.cos(prev.a),prev.y+span*Math.sin(prev.a));
        g.lineTo(current.x+spread*Math.cos(current.a),current.y+spread*Math.sin(current.a));g.stroke();
      }
    }
    g.restore();
  }

  function flare(g,fx,ship,t) {
    const phase=Math.min(1,(t-fx.t)/.58);
    if(phase>=1) return;
    const towX=ship.x+19*Math.sin(ship.heading),towY=ship.y-19*Math.cos(ship.heading);
    const pull=1-(1-phase)**2,x=fx.x+(towX-fx.x)*pull,y=fx.y+(towY-fx.y)*pull;
    g.save();
    g.globalAlpha=(1-phase)*.8;
    g.strokeStyle=fx.color;g.lineWidth=1.5;
    g.beginPath();g.moveTo(fx.x,fx.y);g.quadraticCurveTo((x+fx.x)*.5-5,(y+fx.y)*.5+7,x,y);g.stroke();
    for(const side of [-1,1]){
      const extent=12+phase*7;
      g.beginPath();g.moveTo(fx.x+side*extent,fx.y-7);g.lineTo(fx.x+side*(extent+4),fx.y);
      g.lineTo(fx.x+side*extent,fx.y+7);g.stroke();
    }
    g.fillStyle=fx.color;disc(g,x,y,2.2);g.fill();
    g.restore();
  }

  function thermal(g,x,y,r,t,index,biome) {
    g.save();g.translate(x,y);
    const edge=biome===2?"#c98c81":"#937e66";
    g.fillStyle="#3b2d37";g.strokeStyle=edge;g.lineWidth=1;
    g.beginPath();
    g.moveTo(-r*.64,r*.39);g.lineTo(-r*.46,r*.04);g.lineTo(-r*.25,r*.02);
    g.lineTo(-r*.09,-r*.37);g.lineTo(r*.19,-r*.42);g.lineTo(r*.42,r*.15);
    g.lineTo(r*.67,r*.39);g.lineTo(r*.17,r*.55);g.lineTo(-r*.42,r*.51);
    g.closePath();g.fill();g.stroke();
    g.strokeStyle="#ffb182c4";
    g.beginPath();g.moveTo(r*.14,-r*.21);g.lineTo(r*.05,r*.06);g.lineTo(r*.25,r*.16);g.stroke();
    const heat=g.createLinearGradient(0,-r*1.26,0,r*.2);
    heat.addColorStop(0,"#ffae9700");heat.addColorStop(.55,biome===2?"#ff826f65":"#ffae7951");heat.addColorStop(1,"#ffd289d8");
    g.fillStyle=heat;
    for(let i=0;i<2;i++) {
      const sway=Math.sin(t*1.93+index+i*.84)*r*.41;
      g.beginPath();g.moveTo(-r*.09+i*4,-r*.28);g.bezierCurveTo(sway-r*.4,-r*.4,sway+r*.52,-r*.93,sway-r*.18,-r*1.38);
      g.bezierCurveTo(sway+r*.58,-r*.94,sway-r*.19,-r*.49,r*.17+i*2,-r*.25);g.fill();
    }
    for(let i=0;i<5;i++) {
      const place=(t*.55+i*.193+index*.137)%1;
      g.globalAlpha=(1-place)*.69;g.fillStyle="#ffdaa1";
      disc(g,Math.sin(place*6+i*4+t)*r*.38,-r*(.28+place*1.11),.8+place*1.4);g.fill();
    }
    g.restore();
  }

  function departure(g,x,y,t,elapsed) {
    // Hangar light follows a successful docking receipt for a moment.
    const phase=Math.min(1,elapsed/1.45);
    g.save();
    g.globalAlpha=Math.max(.18,1-phase*.7);
    const falloff=g.createLinearGradient(x,y,x,y+105);
    falloff.addColorStop(0,"#e0ffbda3");falloff.addColorStop(1,"#c4ffbd00");
    g.fillStyle=falloff;
    g.beginPath();g.moveTo(x-20,y);g.lineTo(x+20,y);g.lineTo(x+64,y+102);g.lineTo(x-64,y+102);g.fill();
    g.strokeStyle="#dfffae";g.lineWidth=3.2;
    disc(g,x,y,35+phase*50+Math.sin(t*4)*2);g.stroke();g.restore();
  }

  return {background,searchlight,foreground,wake,flare,thermal,departure,hullBounds};
})();
