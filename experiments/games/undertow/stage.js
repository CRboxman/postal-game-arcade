"use strict";

const UndertowStage = (() => {
  const schools = [
    {x:54,y:156,speed:14,n:14,scale:.68,phase:1.2},
    {x:298,y:288,speed:-19,n:10,scale:.92,phase:3.5},
    {x:92,y:450,speed:12,n:19,scale:.79,phase:4.8},
    {x:252,y:535,speed:-13,n:7,scale:1.28,phase:5.7}
  ];
  const nearFronds = [
    [9,545,4,.2,6],[4,425,3,2.4,5],[382,557,-5,4.1,5],[401,405,-3,1.7,6],
    [391,596,-4,3.8,7],[4,330,3,5.2,3],[389,226,-2,3.9,3]
  ];

  function disc(g,x,y,r) {
    g.beginPath();
    g.arc(x,y,r,0,Math.PI*2);
  }

  function column(g,t,index,color) {
    const x=60+index*67+Math.sin(t*.33+index*.73)*25;
    const light=g.createLinearGradient(0,-25,0,385);
    light.addColorStop(0,color);
    light.addColorStop(.6,"#5ddbec19");
    light.addColorStop(1,"#64e5e500");
    g.fillStyle=light;
    g.beginPath();
    g.moveTo(x-12,-34);
    g.bezierCurveTo(x+12,95,x-22,252,x-30,394);
    g.lineTo(x+112,394);
    g.bezierCurveTo(x+45,246,x+25,114,x-2,-34);
    g.fill();
  }

  function caustic(g,t) {
    // Broken highlights of surface ripples. Keep contrast away from danger markers.
    g.lineWidth=.85;
    for(let row=0;row<5;row++) {
      g.strokeStyle="rgba(151,250,234,"+(0.155-row*.025)+")";
      g.beginPath();
      const y=row*18+4;
      for(let i=0;i<=32;i++) {
        const x=i*14-17;
        const val=y+Math.sin(x*.034+t*.92+row*1.8)*6+Math.sin(x*.059-t*.53+row*2.1)*3;
        if(i===0) g.moveTo(x,val);
        else if((i+row)%7===0) g.moveTo(x,val);
        else g.lineTo(x,val);
      }
      g.stroke();
    }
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
    {sea:["#304e78","#1d365b","#112439"], bed:["#263554","#3b5672"], rock:["#202a43","#354a68","#786f86"], flora:["#87b6ae","#bc9592"]},
    {sea:["#3b465d","#332d4b","#1e1c33"], bed:["#372d45","#5a4058"], rock:["#25263c","#50435a","#9a777e"], flora:["#bc8fba","#e8a47f"]}
  ];
  const ridges = Array.from({length:19},(_,i)=>Math.sin(i*2.835)*Math.cos(i*.61)*8);
  const waterbit = Array.from({length:100},(_,i)=>({
    x:((i*139.154)%400), y:(i*79.526)%600, a:i*.428, size:(i%4)+1
  }));
  const ridgeGarnish = Array.from({length:72},(_,i)=>({
    y:4+(i*52.11)%592, offset:4+(i*7.7)%47, span:3+(i*5.3)%17, index:i
  }));
  const n = (value, min, max) => Math.min(max,Math.max(min,value));

  function shore(y,side,biome) {
    const z=n(y/34,0,ridges.length-1.01);
    const from=Math.floor(z), t=z-from;
    const body=32+10*Math.sin((y+biome*71)*.012+side*.9)
      +(ridges[from]*(1-t)+ridges[from+1]*t)+Math.max(0,Math.sin(y*.019+biome)*9);
    return side===0?body:400-body;
  }
  function hullBounds(y,biome) { return [shore(y,0,biome)+9,shore(y,1,biome)-9]; }

  function polygon(g,pts) {
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
    for(let j=1;j<pts.length;j++)g.lineTo(pts[j][0],pts[j][1]);
    g.closePath();
  }
  function cliff(g,biome,side) {
    const palette=biomes[biome], sign=side?-1:1, edge=side?408:-8;
    const pts=Array.from({length:20},(_,i)=>[shore(i*34,side,biome),i*34]);
    g.fillStyle="#121a2a";
    polygon(g,[[edge,0],...pts.map(([x,y])=>[x+sign*13,y+7]),[edge,646]]);g.fill();
    g.fillStyle=palette.rock[0];
    polygon(g,[[edge,0],...pts,[edge,646]]);g.fill();
    g.lineJoin="bevel";
    for(let i=0;i<pts.length-1;i++){
      const [x,y]=pts[i], [x2,y2]=pts[i+1], extent=(i%3)*4+12;
      g.fillStyle=palette.rock[i%2===0?1:2];
      g.globalAlpha=i%2===0?.9:.39;
      polygon(g,[[x,y],[x2,y2],[x2-sign*extent,y2-8],[x-sign*(extent+5),y+4]]);
      g.fill();
      g.globalAlpha=1;
      g.strokeStyle=palette.rock[2]+"82";g.lineWidth=1.3;
      g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
    }
    for(const piece of ridgeGarnish) {
      const {y,offset,span,index}=piece;
      if(index%2!==side)continue;
      const x=shore(y,side,biome)-sign*offset;
      g.globalAlpha=.26+(index%4)*.11;
      g.fillStyle=palette.rock[index%3];g.fillRect(Math.round(x),Math.round(y),Math.ceil(span),3+(index%3));
      if(index%5!==0||y<72)continue;
      g.globalAlpha=.77;
      g.fillStyle=palette.flora[index%2];
      for(let j=0;j<3;j++) {
        const stem=3+j*2;
        g.fillRect(Math.round(x+sign*j*3),Math.round(y-stem),2,stem+2);
      }
    }
    g.globalAlpha=1;
  }

  function wreck(g,x,y,w,h,theme) {
    g.save();g.translate(x,y);g.rotate(theme===1?-.22:.13);
    g.fillStyle="#0c1e2e90";g.fillRect(5,8,w,h);
    g.fillStyle="#35495d";g.strokeStyle="#5d7384";g.lineWidth=1;
    polygon(g,[[0,5],[w-6,0],[w,h-4],[w-7,h],[3,h-3]]);g.fill();g.stroke();
    for(let i=0;i<h;i+=8){
      g.strokeStyle=i%16?"#6382976f":"#26384fa8";g.beginPath();g.moveTo(4,i+3);g.lineTo(w-6,i+1);g.stroke();
    }
    g.fillStyle="#1b2c42";g.fillRect(3,9,w-8,7);
    g.fillStyle=theme===2?"#d8876486":"#77d1bc94";
    for(let i=7;i<w-4;i+=8) g.fillRect(i,11,3,2);
    g.restore();
  }

  function cavity(g,t,biome) {
    const p=biomes[biome];
    for(let j=0;j<9;j++){
      const y=104+j*54, x=(j%2===0?83:302)+Math.sin(j*6.5)*18;
      g.fillStyle=p.bed[0]+"96";
      polygon(g,[[x-43,y],[x-21,y-7],[x+16,y-4],[x+48,y+4],[x+27,y+11],[x-20,y+10]]);
      g.fill();
      g.strokeStyle=p.bed[1]+"81";g.lineWidth=1;
      g.beginPath();g.moveTo(x-26,y+1);g.quadraticCurveTo(x,y-6,x+28,y+3);g.stroke();
    }
    if(biome===1){wreck(g,56,267,44,77,biome);wreck(g,305,474,55,43,biome);}
    if(biome===2){
      for(const [x,y] of [[63,373],[341,215],[333,529]]){
        g.fillStyle="#e36d5725";disc(g,x,y,30+Math.sin(t*.8+y)*7);g.fill();
        g.fillStyle="#bd6e626b";disc(g,x,y,13);g.fill();
      }
    }
  }

  function background(g,w,h,t,biome) {
    const p=biomes[biome];
    const gradient=g.createLinearGradient(0,0,0,h);
    p.sea.forEach((c,i)=>gradient.addColorStop(i*.5,c));
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
    cavity(g,t,biome);
    g.save();
    g.globalCompositeOperation="screen";
    const color=biome===2?"#ffc2ac36":biome===1?"#a7d9ff45":"#8bf4df58";
    for(let i=0;i<4;i++) column(g,t,i,color);
    caustic(g,t);
    g.restore();
    shoals(g,t,biome);
    for(const dot of waterbit) {
      const y=((dot.y-t*(4+dot.size*2.1))%h+h)%h;
      const x=dot.x+Math.sin(dot.a+t*.4)*12;
      g.fillStyle=dot.size===1?"#6dddef2e":"#addcee27";
      g.fillRect(Math.round(x),Math.round(y),dot.size*.67,dot.size*.67);
    }
    cliff(g,biome,0);cliff(g,biome,1);
    const vignette=g.createRadialGradient(w*.5,h*.19,h*.09,w*.51,h*.47,h*.66);
    vignette.addColorStop(0,"#07132500");vignette.addColorStop(1,"#080d2a4c");
    g.fillStyle=vignette;g.fillRect(0,0,w,h);
  }

  function foreground(g,t,biome,shipX) {
    g.save();
    const cold=biome===2?"#46303b":"#173a3a";
    const edge=biome===2?"#9a503f4e":"#62a09a4e";
    for (const [x,y,direction,phase,total] of nearFronds) {
      const drift=Math.sin(t*.76+phase)*4+(shipX-200)*.024;
      for (let bend=0;bend<total;bend++) {
        const stem=64+bend*13+(y%59);
        const a=direction*(5+bend*.59)+drift;
        g.strokeStyle=cold;g.lineWidth=2+bend*.56;
        g.beginPath();g.moveTo(x+bend*direction,y);
        g.bezierCurveTo(x+a*.2,y-stem*.31,x+a*.81,y-stem*.65,x+a*1.12,y-stem);
        g.stroke();
        g.fillStyle=cold;g.strokeStyle=edge;g.lineWidth=.5;
        for(let l=1;l<4;l++){
          const px=x+a*(l*.21+.12), py=y-stem*(l*.19+.14), span=(17-l)*direction*.45;
          g.beginPath();g.moveTo(px,py+2);
          g.quadraticCurveTo(px+span,py-13,px+span*1.7,py-14);
          g.quadraticCurveTo(px+span*.77,py+3,px,py+2);
          g.fill();g.stroke();
        }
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
    const x=fx.x+(ship.x-fx.x)*phase*phase;
    const y=fx.y+(ship.y-fx.y)*phase*phase;
    g.save();
    g.globalAlpha=1-phase*.64;
    g.strokeStyle=fx.color;g.lineWidth=2.6-1.3*phase;
    g.beginPath();g.moveTo(fx.x,fx.y);
    g.quadraticCurveTo((x+fx.x)*.5-10,(y+fx.y)*.5-4,x,y);
    g.stroke();
    disc(g,fx.x,fx.y,14+phase*26);
    g.globalAlpha=.52*(1-phase);g.stroke();
    g.globalAlpha=1-phase;
    g.fillStyle=fx.color;disc(g,x,y,3.8);g.fill();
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

  return {background,foreground,wake,flare,thermal,departure,hullBounds};
})();
