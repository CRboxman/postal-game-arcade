/* Fog Station tea carriage. Everything in the service area is drawn in work coordinates. */
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const paths = new Map();
  const poses = new WeakMap();
  const ink = "#483631", brass = "#cb9856", cream = "#ffe5ad";
  const bound = (n,lo=0,hi=1) => Math.max(lo,Math.min(hi,n));
  const ease = n => { n=bound(n); return n*n*(3-2*n); };
  const mix = (a,b,t) => a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  const rgb = a => "rgb("+a.join(",")+")";
  function path(c,d,fill,edge,width=1.6) {
    let p=paths.get(d);
    if(!p){p=new Path2D(d);paths.set(d,p);}
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
    return p;
  }
  function ellipse(c,x,y,rx,ry,color,edge,width=1.4) {
    if(rx<=0||ry<=0)return;
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
    if(color){c.fillStyle=color;c.fill();}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function rect(c,x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h);}
  function round(c,x,y,w,h,r,color,edge,width=1.4) {
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(color){c.fillStyle=color;c.fill();}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function line(c,x,y,x2,y2,color,width) {
    c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function gradient(c,x,y,x2,y2,stops) {
    const g=c.createLinearGradient(x,y,x2,y2);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g;
  }
  function sprig(c,x,y,k,light,dark) {
    c.save();c.translate(x,y);c.scale(k,k);
    path(c,"M-9 8 Q-8-8 9-10 Q10 4 -9 8Z",light,dark,1.5);
    path(c,"M-11 10 Q0-2 7-7",null,dark,1.5);c.restore();
  }
  function rivet(c,x,y,scale=1) {
    ellipse(c,x,y,2.2*scale,2.2*scale,"#9a6847");ellipse(c,x-.5*scale,y-.7*scale,1.3*scale,1.1*scale,"#edc785");
  }
  function room(c,day) {
    const sky=[["#9abbb4","#efdcb1"],["#b8cbcc","#f0c894"],["#859daf","#d9b79b"]][day];
    rect(c,0,0,400,620,"#473e38");
    rect(c,0,0,400,226,gradient(c,0,12,0,216,sky));
    path(c,"M0 106 Q34 76 65 85 Q89 85 118 65 Q152 49 185 74 Q218 81 251 60 Q287 37 322 57 Q364 71 400 40 L400 179 H0Z","#9eb5a7");
    path(c,"M0 125 Q38 111 55 115 Q106 121 147 94 Q174 82 211 96 Q244 109 270 91 Q303 75 336 86 Q357 94 400 78 V166 H0Z","#829f96");
    for(let i=0;i<13;i++){
      const x=i*33-5,y=117-(i*17%24);
      c.save();c.translate(x,y);c.scale(.6+(i%3)*.18,.72+(i%4)*.1);
      path(c,"M-14 17 L-8 8 L-12 8 L-5-1 L-8 0 L0-13 L7 0 L4-1 L11 9 L8 8 L14 17Z","#75968a");c.restore();
    }
    // Old cream and green railway carriage beyond the serving hatch.
    round(c,223,94,235,81,13,"#607f74","#44655e",2);
    rect(c,226,109,174,37,"#e4cda2");rect(c,225,146,175,6,"#ad6c50");
    for(let i=0;i<5;i++){
      const x=231+i*39;round(c,x,113,27,23,3,"#48666a","#f5dcb5",2);
      line(c,x+3,129,x+16,116,"#8da6a0",2);
    }
    path(c,"M-15 100 L82 59 L174 76 L175 84 L84 72 L-10 113Z","#727b72");
    path(c,"M-10 113 L84 72 L174 84",null,"#bfa482",3);
    for(const x of [22,84,151])line(c,x,87,x,172,"#8d8974",4);
    path(c,"M0 175 Q124 153 219 167 L400 155 V207 H0Z","#a48f72");
    path(c,"M0 191 L400 162 L400 167 L0 199Z","#cbb48a");
    for(const x of [10,205,390]){
      line(c,x,0,x,183,"#63544a",5);
      line(c,x+2,3,x+2,160,"#dcb27c",1.5);
    }
    // Railway clock on a forged bracket, with cast dial and a broad finial.
    path(c,"M1 45 H32 Q40 46 40 54 M6 48 Q19 64 34 48",null,"#615c50",2);
    line(c,38,49,38,58,"#78644f",2);
    ellipse(c,38,73,14.3,14.3,"#6e7567",ink,1.6);
    ellipse(c,38,72,11.3,11.5,"#ebdeb7","#aa9273",1);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      line(c,38+Math.sin(a)*8.5,72-Math.cos(a)*8.5,38+Math.sin(a)*10,72-Math.cos(a)*10,"#7e7863",i%3===0?1.4:.6);
    }
    path(c,"M34 66 L38 72 L46 74",null,"#655b50",1.5);
    // Cloth awning and scalloped edge cast a low strip of shade across the top.
    rect(c,0,0,400,15,"#634941");
    for(let i=-1;i<12;i++){
      c.save();c.translate(i*40,0);
      path(c,"M0 0 L40 0 L45 23 Q45 32 35 32 L17 31 Q9 31 8 24Z",i%2?"#b35e48":"#e5c397", "#745245",1);
      path(c,"M10 23 Q26 27 44 23",null,i%2?"#e18a68":"#f2dab0",1.2);c.restore();
    }
    // A hanging station lantern and window latches bookend the little performance.
    c.save();c.translate(377,27);
    path(c,"M0 0 V15 M-11 18 Q0 7 11 18 L8 21 H-9Z","#657d71",ink,1.5);
    path(c,"M-8 20 L8 20 L6 38 Q1 43-5 39Z",gradient(c,-8,19,9,40,["#fff1c4","#eab47c"]),ink,1.5);
    path(c,"M-9 38 Q0 35 8 38 L5 42 L-6 42Z","#73664d",ink,1.2);
    line(c,-4,21,-3,34,"#fff4cf",1.6);c.restore();
    // Work surface, with a back curb and perspective boards.
    rect(c,0,185,400,27,"#5b5144");
    rect(c,0,188,400,5,"#d4a46e");rect(c,0,194,400,9,"#967457");
    path(c,"M0 213 L400 203 L400 620 H0Z",gradient(c,12,202,330,587,["#ba8d68","#dbad7e","#c7976f"]));
    for(const [y,dx] of [[242,10],[281,13],[331,17],[402,21],[486,25],[569,26]]){
      line(c,-4,y,406,y-dx,"#ae7c5c",1.6);line(c,-4,y+2,406,y-dx+2,"#e3ba8a",1);
    }
    for(let i=0;i<22;i++){
      const x=(i*79)%408-8,y=229+(i*67)%365;
      c.save();c.translate(x,y);path(c,"M0 0 Q12-2 33-1 Q41 0 50-2",null,"#946f511f",1.3);c.restore();
    }
    path(c,"M14 202 L77 196 L-20 493 L-28 499Z","#ffe9ad35");
    path(c,"M366 203 L400 203 L400 339 L333 481 L291 489Z","#fae0ab35");
    // An inlaid green mat gives the glass a light, high-contrast working surface.
    path(c,"M89 403 Q89 398 98 397 L246 387 Q254 386 260 394 L279 495 Q280 502 273 504 L89 519 Q80 520 82 511Z","#805f4d");
    path(c,"M88 400 Q89 395 99 395 L247 385 Q255 385 258 394 L276 492 Q279 499 271 501 L88 515 Q81 515 82 508Z","#7a9181","#52695e",1.9);
    path(c,"M95 403 L250 394 L268 493 L90 506Z",null,"#c5c1a0",1.5);
    for(let i=0;i<9;i++)line(c,94+i*20,509-i*1.45,93+i*20,516-i*1.45,"#b3b59a",1.8);
    // Carriage front and open till, where payment actually lands.
    path(c,"M0 539 L400 515 L400 620 H0Z","#365b59",ink,2);
    path(c,"M0 539 L400 515 L400 526 L0 552Z","#be8a5a",ink,2);
    path(c,"M8 565 L250 551 L251 610 L8 621Z",null,"#557878",2);
    // Inlaid copper botanical cartouche in the front panel.
    c.save();c.transform(1,-.058,0,1,27,576);
    path(c,"M0 0 H166 L174 7 V25 L166 32 H0 L-7 24 V8Z","#42625c","#bd9564",1.3);
    path(c,"M3 3 H162 L169 10 V22 L163 28 H3 L-3 22 V10Z",null,"#719080",.8);
    for(const flip of [-1,1]){
      c.save();c.translate(82,15);c.scale(flip,1);
      path(c,"M10 2 Q34-9 64 2 Q45 9 22 3 M27-2 Q37-10 43-6 M39 3 Q53 12 60 5",null,"#c5aa7c",1.35);c.restore();
    }
    sprig(c,82,15,.85,"#d2b884","#b1966d");c.restore();
    path(c,"M291 546 L371 541 L386 568 L300 576Z","#856b50",ink,2.5);
    path(c,"M299 549 L367 545 L376 563 L305 570Z","#423f37");
    for(const [x,y] of [[314,561],[330,563],[352,553]]){ellipse(c,x,y,7,3,"#b9803e","#6c5038",1);ellipse(c,x,y-1,6,2.4,"#e2b462");}
    path(c,"M300 576 L386 568 L385 578 L301 585Z","#ad8055",ink,2);
  }

  const guests=[
    {ear:"fox",coat:"#557a94",fur:"#d88d56",hat:"#55737a",scarf:"#d68051"},
    {ear:"rabbit",coat:"#b66c54",fur:"#e4c7a2",hat:"#8e6366",scarf:"#ecc574"},
    {ear:"bear",coat:"#667f68",fur:"#a78364",hat:"#8b7554",scarf:"#db9f68"},
    {ear:"cat",coat:"#a46b72",fur:"#b9b5aa",hat:"#537c80",scarf:"#e9b96e"},
    {ear:"fox",coat:"#986958",fur:"#bf7950",hat:"#536e69",scarf:"#e2af62"},
    {ear:"rabbit",coat:"#57798a",fur:"#d9d0bc",hat:"#ba825c",scarf:"#b76e67"},
    {ear:"cat",coat:"#78865b",fur:"#c99561",hat:"#64798a",scarf:"#ebc17a"},
    {ear:"bear",coat:"#766885",fur:"#c7a47c",hat:"#997759",scarf:"#80aba4"}
  ];
  function guest(c,s,time,delivery) {
    const a=guests[(s.guest|0)&7], react=delivery>.56?s.reaction||0:0;
    const breathe=Math.sin(time*2)*1.15;
    c.save();c.translate(138,123+breathe);c.rotate(react>0?.027:react<0?-.04:Math.sin(time*.58)*.009);
    path(c,"M-65 72 Q-66 47-47 32 L-27 23 Q5 14 29 29 L49 39 Q61 50 65 72Z",a.coat,ink,2.7);
    path(c,"M-39 29 L-16 50 L-24 57 L-39 48 M24 30 L11 51 L20 54 L35 42",null,"#384d50",2.1);
    path(c,"M-22 27 Q-2 37 24 27 L19 41 L1 47 L-19 40Z",a.scarf,ink,1.7);
    path(c,"M1 44 L14 40 L22 68 L11 67Z",a.scarf,ink,1.5);
    path(c,"M-49 38 Q-51 51-48 69 L-62 70 Q-63 51-49 38Z","#354a4c50");
    path(c,"M34 35 L40 40 L9 71 L2 71Z","#ab774e",ink,1);
    path(c,"M-37 55 Q-26 53-19 55 L-20 65 L-34 67Z",a.coat,ink,1.2);
    path(c,"M-36 55 L-27 59 L-19 55",null,"#d1bd927f",1);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(33,67);c.rotate(-.14);
      ellipse(c,0,0,10.5,4.8,a.fur,ink,1.3);
      line(c,-2,-1,-1,2,"#8c6857",.85);line(c,2,-1,3,2,"#8c6857",.85);c.restore();
    }
    ellipse(c,-7,57,2,2,brass);ellipse(c,-7,69,2,2,brass);
    c.save();c.translate(0,react>0?-1.3:0);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      if(a.ear==="rabbit"){
        path(c,"M17-32 Q14-55 25-79 Q30-88 36-78 Q39-61 32-34Z",a.fur,ink,2.4);
        path(c,"M23-39 Q23-58 31-73 Q32-56 28-40Z","#c58c84");
      }else if(a.ear==="bear"){
        ellipse(c,30,-32,13,14,a.fur,ink,2.3);ellipse(c,31,-32,6,7,"#a17565");
      }else{
        path(c,"M16-31 Q22-40 34-55 Q40-54 38-29 L35-16Z",a.fur,ink,2.3);
        path(c,"M23-31 L33-47 L34-26Z","#b97568");
      }
      c.restore();
    }
    path(c,"M-37-18 Q-39-39-15-42 Q6-48 24-36 Q36-30 37-13 L40-4 L35-5 Q34 14 16 24 Q0 32-17 24 Q-32 17-36 5 L-41 6Z",a.fur,ink,2.6);
    path(c,"M-34-7 Q-24-7-13 3 Q-3 10 0 10 Q7 4 15 1 Q28-7 36-7 Q36 13 15 24 Q0 31-17 22 Q-30 16-34-7Z","#efcb9e");
    path(c,"M-30-16 Q-29-25-19-25 L-14-22 Q-22-23-30-16Z","#fff0bc68");
    path(c,"M20-22 Q26-22 31-16 Q27-25 19-25Z","#fff0bc68");
    if(a.ear==="fox"){
      path(c,"M-34 3 Q-25 3-15 10 L-29 8 L-25 12 L-36 9Z","#fae1b7");
      path(c,"M34 3 Q25 3 15 10 L29 8 L25 12 L36 9Z","#fae1b7");
    }
    if(a.ear==="cat"){
      for(const sign of [-1,1]){line(c,sign*24,5,sign*42,1,ink,1.3);line(c,sign*25,9,sign*43,11,ink,1.2);}
    }
    // Different silhouettes, with a soft cap, a beret, or a narrow station visor.
    if((s.guest|0)%3!==1){
      path(c,"M-31-29 Q-34-48-16-52 Q4-58 23-48 L26-37Z",a.hat,ink,2.4);
      path(c,"M-35-29 Q-12-40 24-39 Q33-38 32-34 Q12-33-11-26Z",a.hat,ink,2);
      path(c,"M-22-44 Q-11-50 2-50",null,"#e5cba04f",2);
    }else{
      path(c,"M-36-31 Q-46-39-27-46 Q-6-53 14-45 Q29-40 25-35 Q-9-38-28-28Z",a.hat,ink,2.3);
    }
    const blink=(time+(s.guest|0)*.84)%4.63<.15;
    for(const sign of [-1,1]){
      const x=sign*14;
      if(blink||react>0){
        c.beginPath();c.moveTo(x-4,-5);c.quadraticCurveTo(x,-11,x+4,-5);c.strokeStyle=ink;c.lineWidth=2;c.stroke();
      }else{
        ellipse(c,x,-6,2.5,3.8,ink);ellipse(c,x-.5,-7.3,.7,1,"#fff0cb");
        if(react<0)line(c,x-sign*4,-10,x+sign*4,-14,ink,2.2);
      }
      ellipse(c,sign*23,3,5.5,2.4,"#cc806c");
    }
    path(c,"M-5 4 Q0 1 5 4 Q4 8 0 9 Q-3 9-5 4Z",ink);
    path(c,react<0?"M-7 17 Q0 11 7 17":react>0?"M-8 13 Q0 24 9 12 Q4 24-1 22 Q-6 20-8 13Z":"M0 9 L0 13 Q-2 17-6 14 M0 13 Q3 16 7 12",react>0?"#a45d53":null,ink,1.6);
    c.restore();c.restore();
  }
  const teaColors={
    black:[[255,219,154],[154,64,37]],oolong:[[245,229,153],[171,105,46]],green:[[231,226,153],[109,137,65]]
  };
  const leafColors={black:"#704839",oolong:"#79814e",green:"#88a857"};
  const accentColors={osmanthus:"#efb343",citrus:"#ec9f3d",mint:"#78a87b"};
  function teaColor(s,extra=0){
    if(!s.selected)return "#d5e6d5";
    const pair=teaColors[s.base]||teaColors.oolong;
    return rgb(mix(pair[0],pair[1],bound((s.strength||0)/1.13+extra)));
  }
  function garnish(c,x,y,type,k) {
    if(!type)return;
    c.save();c.translate(x,y);c.scale(k,k);
    if(type==="osmanthus"){
      for(let i=0;i<4;i++){
        c.save();c.rotate(i*Math.PI/2+.25);ellipse(c,2,0,2.8,1.65,"#ffc758","#a76a36",.55);c.restore();
      }
      ellipse(c,0,0,1.4,1.4,"#a76428");
    }else if(type==="citrus"){
      path(c,"M-7-2 Q-1 11 9 0Z","#ffc56b","#bb6a34",1.2);
      path(c,"M-4 0 Q1 6 6 1",null,"#feebaa",1.2);
    }else sprig(c,0,0,.57,"#8cc192","#507762");
    c.restore();
  }
  function steam(c,x,y,t,amount,drift=0) {
    if(amount<=.01)return;
    for(let i=0;i<3;i++){
      const f=(t*.51+i*.33)%1,alpha=.57*(1-f)*amount;
      c.save();c.translate(x+(i-1)*8+Math.sin(f*3+i)*3+f*drift,y-f*26);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(8,-8,-8,-14,2,-24);
      c.strokeStyle="rgba(255,249,216,"+alpha+")";c.lineWidth=1.8+f;c.stroke();c.restore();
    }
  }
  function tins(c,s){
    const bases=["green","oolong","black"];
    for(let i=2;i>=0;i--){
      const x=14+i*28,y=237-i*3, shade=["#667b60","#a77e4c","#a46247"][i];
      c.save();c.translate(x,y);c.rotate(-.07);
      ellipse(c,11,35,15,3.2,"#67534150");
      round(c,-1,0,23,33,3,shade,ink,1.4);
      ellipse(c,10.5,.5,11.5,3.8,"#dfc68c",ink,1.2);
      path(c,"M0 5 Q10 8 22 5",null,"#edd5a0",1.1);
      ellipse(c,10.5,18,7,8,"#e3c89b");sprig(c,10,18,.41,shade,shade);
      if(s.selected&&s.base===bases[i])line(c,1,31,21,31,"#ffe18c",2.5);
      c.restore();
    }
    for(let i=0;i<3;i++){
      const x=36+i*24,y=281-i*1.6;
      ellipse(c,x+1,y+2,12,6,"#75513c");
      ellipse(c,x,y,12,5.5,"#d3a16c",ink,1);
      ellipse(c,x,y-1,9,3.6,"#65553d");
      for(let n=0;n<3;n++)garnish(c,x+(n-1)*4,y+(n%2)*.9-2,["osmanthus","citrus","mint"][i],.49);
    }
  }
  function machinery(c,immersion){
    // A counterweighted lever physically links the thumb control to the steeping basket.
    ellipse(c,75,364,30,7,"#795a435e");
    path(c,"M53 354 L87 348 L101 355 L64 363Z","#e7bb81",ink,2);
    path(c,"M53 354 L64 363 L64 371 L53 363Z","#997253",ink,1.6);
    path(c,"M64 363 L101 355 L99 363 L64 371Z","#af7a51",ink,1.6);
    path(c,"M69 353 L71 307 Q73 300 79 304 L82 353Z","#7b8c79",ink,2.3);
    line(c,74,350,74,311,"#c4cba8",1.8);
    const pivotX=79,pivotY=316,tipY=265+immersion*20;
    line(c,pivotX,pivotY,301,tipY,"#644c39",5);
    line(c,pivotX,pivotY-1.2,301,tipY-1.2,"#e7bc7f",2.4);
    const handleY=336-immersion*8;
    line(c,pivotX,pivotY,59,handleY,ink,6);
    line(c,60,handleY,76,handleY-6,"#824c38",10);
    line(c,60,handleY-2,74,handleY-7,"#c38555",3);
    ellipse(c,79,316,6.3,6.3,brass,ink,1.5);ellipse(c,78,315,2,2,cream);
    return tipY;
  }
  function kettle(c,s,time,pose,armY) {
    const tilt=pose.pour*.39, dx=-pose.pour*15,dy=-pose.pour*12;
    const bx=304+dx,by=337+dy;
    // Kettle turns around its belly. The spout tip is transformed with that same angle.
    ellipse(c,312,401,53,12,"#89674455");
    path(c,"M258 387 Q303 372 342 385 L351 397 Q311 411 255 398Z","#596c64",ink,2);
    path(c,"M255 398 Q297 408 351 397 L348 406 Q294 416 258 406Z","#687163",ink,1.8);
    c.save();c.translate(bx,by);c.rotate(-tilt);
    path(c,"M26-23 C57-42 70-22 59 4 Q53 18 37 23",null,ink,10.2);
    path(c,"M26-23 C57-42 70-22 59 4 Q53 18 37 23",null,"#9b6346",6.4);
    path(c,"M38-29 Q55-34 60-23",null,"#dea076",2.1);
    const vessel="M-27-36 Q-38-24-43-6 Q-48 15-35 34 Q-24 51 1 54 Q28 53 38 33 Q47 13 38-9 Q34-24 23-36Z";
    path(c,vessel,"#dbe8d3d9",ink,2.8);
    c.save();c.clip(paths.get(vessel));
    // The tea's free surface stays horizontal even when the glass rotates.
    c.rotate(tilt);
    const yWater= -9 + 7*bound(s.volume||0) + 2*Math.sin(time*2.6)*pose.pour;
    c.fillStyle=gradient(c,0,yWater,0,58,[teaColor(s,-.12),teaColor(s,.09)]);
    c.fillRect(-78,yWater,156,95);
    ellipse(c,0,yWater,49,4.3,teaColor(s,-.12));
    if(s.selected){
      const swirl=bound((s.strength||0)*1.7+.28)*(.18+.6*pose.steep);
      c.save();c.globalAlpha=swirl;
      for(let i=0;i<4;i++){
        const f=(time*.49+i*.26)%1;
        const x=-6+i*3+Math.sin(f*6+i)*3,y=yWater+f*32;
        c.save();c.translate(x,y);c.scale(.4+f*.9,.76+f*.3);
        path(c,"M0-5 Q9-4 5 1 Q-9 5-1 9 Q-12 7-10 2 Q-8-2-2-2Z",teaColor(s,.38));c.restore();
      }c.restore();
    }
    c.restore();
    path(c,"M-35-17 Q-43 4-39 14 M-35 21 L-32 27",null,"#fff7d4b8",3.4);
    path(c,"M29-12 Q37 0 36 11",null,"#fff4d376",2.2);
    path(c,"M-34 8 Q-46 4-54-11 L-66-16 L-74-20 L-73-25 Q-60-22-48-21 L-36-10Z","#c59761",ink,2.3);
    path(c,"M-72-24 L-51-18 L-43-13",null,"#ffe2a1",2);
    path(c,"M-34 33 Q0 57 35 32 L31 43 Q9 60-18 50 L-28 45Z","#c99059",ink,1.3);
    path(c,"M-24 38 Q-3 47 20 40",null,"#f1c080",1.8);
    for(const xx of [-21,0,20]){ellipse(c,xx,42-Math.abs(xx)*.12,1.5,1.3,"#745b46");}
    // Open collar lets the actual basket move inside the vessel.
    ellipse(c,-2,-35,26,6.1,"#ca975e",ink,2);
    ellipse(c,-2,-35.6,21,3.4,"#645a45");
    const basketY=-49+pose.steep*27;
    c.save();c.translate(-2,basketY);
    path(c,"M-16-1 L-12 17 Q0 27 12 17 L16-1Z","#9b865e",ink,1.8);
    for(let i=-10;i<=10;i+=5)line(c,i,-1,i*.69,17,"#e1ba81",1.15);
    for(const y of [3,8,13])line(c,-14+y*.2,y,14-y*.2,y,"#645e49",.8);
    ellipse(c,0,-1,16,4.5,"#d5af70",ink,1.5);
    ellipse(c,0,-1.2,12.5,2.6,s.selected?(leafColors[s.base]||"#847455"):"#75684d");
    if(s.selected){for(const [x,y] of [[-7,-2],[-1,-1],[5,-2]])sprig(c,x,y,.34,"#98a261","#646a42");}
    path(c,"M-11-3 Q-12-17 0-19 Q12-18 11-3",null,ink,2.3);
    c.restore();c.restore();
    const ropeX=bx+(-2)*Math.cos(tilt)+(basketY-19)*Math.sin(tilt);
    const ropeY=by+2*Math.sin(tilt)+(basketY-19)*Math.cos(tilt);
    line(c,301,armY,ropeX,ropeY,"#635541",2.3);
    ellipse(c,301,armY,3.4,3.4,"#d9ac70",ink,1.1);
    steam(c,bx,by-50,time,s.selected?.45:.22,3);
    return {x:bx-73*Math.cos(tilt)-25*Math.sin(tilt),y:by+73*Math.sin(tilt)-25*Math.cos(tilt)};
  }
  function cup(c,s,pose,spout,time,d) {
    const travel=ease(d), x=194-47*travel,y=435-250*travel - 19*Math.sin(Math.PI*travel),k=1-.49*travel;
    const fluid=bound(s.volume||0,0,1.15), level=39-fluid*68;
    const cupTea=Number.isFinite(s.cupStrength)?{...s,strength:s.cupStrength}:s;
    ellipse(c,195,484,50*(1-.82*travel),9*(1-.3*travel),"#445c536e");
    // World-space stream runs from the moving lip to the surface of this same cup.
    if(pose.pour>.03&&d<.02){
      const sx=spout.x,sy=spout.y,ex=x+6,ey=y+level+2,rate=pose.pour;
      c.beginPath();c.moveTo(sx,sy);c.bezierCurveTo(sx-4-8*rate,sy+3,ex-1,ey-25,ex,ey);
      c.strokeStyle=teaColor(s,0);c.lineWidth=1+6.1*rate;c.stroke();
      c.strokeStyle="#fff0b9bd";c.lineWidth=1.1;c.stroke();
    }
    if(d>.035&&d<.98){
      // A cuff and serving hand carry the cup forward, then withdraw at the hatch.
      const grasp = Math.min(ease((d-.035)/.12),ease((.98-d)/.24));
      const wristX=x+33*k,wristY=y+49*k;
      c.save();c.globalAlpha=grasp;
      c.beginPath();c.moveTo(wristX-7*k,wristY+8*k);
      c.bezierCurveTo(wristX+21,wristY+53,337,538,417,625);
      c.lineTo(468,625);
      c.bezierCurveTo(395,538,wristX+57,wristY+42,wristX+7*k,wristY-5*k);
      c.closePath();c.fillStyle=gradient(c,wristX,wristY,404,597,["#84968a","#638379","#52746c"]);
      c.fill();c.strokeStyle=ink;c.lineWidth=1.9;c.stroke();
      c.restore();
      c.save();c.translate(x+2,y+32*k);c.scale(k*grasp,k*grasp);c.rotate(-.2);

      path(c,"M5 7 Q-2 2-10 0 Q-19-4-24 0 Q-26 4-16 8 Q-3 13 2 18 Q-6 15-17 13 Q-25 12-24 16 Q-19 24 0 30 Q14 35 23 29 L31 19 L25 10 L17 3 Q11-1 7 0 Q4 1 8 6Z","#e4ab80",ink,1.8);
      path(c,"M18 29 L31 14 L37 20 L23 36Z","#e4c392",ink,1.6);
      c.restore();
    }
    c.save();c.translate(x,y);c.scale(k,k);
    // The handle remains behind the clear wall, so dark tea stays visible through it.
    path(c,"M-35-24 C-65-37-68 3-51 12 Q-44 17-34 12",null,ink,7.3);
    path(c,"M-35-24 C-65-37-68 3-51 12 Q-44 17-34 12",null,"#d6d3ae",4.1);
    const glass="M-43-39 Q0-32 43-39 L35 32 Q33 42 23 44 Q-1 51-25 43 Q-34 41-35 32Z";
    path(c,glass,"#c6dfcd75",ink,2.5);
    c.save();c.clip(paths.get(glass));
    if(fluid>.002){
      const wave=Math.sin(time*12)*pose.pour*2.5;
      c.beginPath();c.moveTo(-52,level+wave);
      c.bezierCurveTo(-21,level-4+wave,14,level+4-wave,53,level-wave);
      c.lineTo(53,65);c.lineTo(-52,65);c.closePath();
      c.fillStyle=gradient(c,0,level,0,50,[teaColor(cupTea,-.03),teaColor(cupTea,.14)]);c.fill();
      ellipse(c,0,level,43,4.6,teaColor(cupTea,-.16));
      if(pose.pour>.1){
        c.save();c.globalAlpha=.7;ellipse(c,6,level,3+((time*13)%15),1+((time*4)%3),null,"#fff2bf",1.3);c.restore();
      }
      if(s.temperature==="iced"){
        for(const [ix,iy,rot] of [[-15,-4,-.28],[8,-3,.18],[20,3,-.21]]){
          c.save();c.translate(ix,level+iy);c.rotate(rot);round(c,-5,-4,10,9,2,"#d5ebd7ba","#f6f3cfbd",.9);c.restore();
        }
      }
      if(s.bud)for(let i=0;i<3;i++)garnish(c,(i-1)*12,level+Math.sin(i+time)*1.25,s.bud,.7);
    }
    c.restore();
    ellipse(c,0,-39,43,7.1,"#deedcb22",ink,2.2);
    path(c,"M-40-41 Q-14-48 17-44",null,"#fff8d6",2.3);
    path(c,"M-33-27 L-28 16 M-28 21 L-26 29",null,"#fff8d9bb",3.3);
    path(c,"M-28 39 Q0 49 28 39",null,"#f0dec2",2.2);
    for(let i=0;i<4;i++){
      const cy=21-i*14,bx=26+i*.97;line(c,bx-((i%2)?8:5),cy,bx+2,cy,"#65645b",1.4);
    }
    if(s.temperature!=="iced"&&fluid>.025)steam(c,1,Math.min(-32,level-3),time,Math.min(1,fluid*2.7));
    if(s.bud&&fluid<=.002)garnish(c,0,35,s.bud,1);
    c.restore();return {x,y};
  }
  function teaTowel(c){
    path(c,"M-9 391 L24 383 L70 477 L41 490 L29 486 L-7 500Z","#dbb97f",ink,1.6);
    path(c,"M-9 392 L13 385 L51 477 L29 485Z","#f0d4a2");
    for(let i=0;i<3;i++)line(c,5+i*3,393,39+i*3,480,"#a56652",1);
    for(let i=0;i<5;i++)line(c,i*8,494-i*2,1+i*8,498-i*2,"#c9ab79",1.7);
    // Small wooden scoop with loose tea. Its scale anchors the cup and kettle.
    c.save();c.translate(39,423);c.rotate(-.55);
    round(c,-3,-3,5,36,2,"#9c693e",ink,1.4);
    ellipse(c,0,-7,9,12,"#cb9960",ink,1.5);
    ellipse(c,-1,-7,6,8,"#815e3e");sprig(c,-1,-6,.41,"#857c48","#504b31");c.restore();
  }
  function payment(c,s,d){
    const p=bound(s.payment||0);
    if(p<=0)return;
    const coin=(progress,offset)=>{
      if(progress<=0||progress>=1)return;
      const f=ease(progress),x=157+184*f+offset,y=194+365*f-176*Math.sin(Math.PI*f);
      ellipse(c,x+1,y+2,2.5+6*Math.abs(Math.cos(f*11)),8,"#865c42",ink,1);
      ellipse(c,x,y,2.5+6*Math.abs(Math.cos(f*11)),8,"#f4c86f","#976635",1.4);
      line(c,x-1.6,y-3,x-.8,y+3,"#b1773a",1.4);
    };
    coin(p,0);
    if((s.tip||0)>.01)coin(bound((p-.14)/.86),9);
    if(p>.81&&p<1){const t=(p-.81)/.19;
      c.save();c.globalAlpha=1-t;
      for(let i=0;i<4;i++){
        const a=-2.6+i*.69;line(c,341+Math.cos(a)*(8+t*7),558+Math.sin(a)*(8+t*7),
          341+Math.cos(a)*(12+t*9),558+Math.sin(a)*(12+t*9),"#ffe7a0",1.7);
      }c.restore();
    }
  }
  function follow(s,c){
    const now=Number(s.time)||0,id=s.guest|0,day=s.day|0;
    let pose=poses.get(c);
    if(!pose||now<pose.time||pose.guest!==id||pose.day!==day){
      pose={time:now,guest:id,day,steep:s.steeping?1:0,pour:s.pouring?1:0,
        base:s.selected?s.base:null,bud:s.bud||"",baseAt:-20,budAt:-20};
      poses.set(c,pose);
    }
    const dt=bound(now-pose.time,0,.2);
    pose.steep+=((s.steeping?1:0)-pose.steep)*(1-Math.exp(-15*dt));
    pose.pour+=((s.pouring?1:0)-pose.pour)*(1-Math.exp(-19*dt));
    const base=s.selected?s.base:null,bud=s.bud||"";
    if(base!==pose.base){pose.baseAt=now;pose.base=base;}
    if(bud!==pose.bud){pose.budAt=now;pose.bud=bud;}
    pose.time=now;return pose;
  }
  function ingredientFlight(c,s,pose){
    for(const isBud of [false,true]){
      const f=(pose.time-(isBud?pose.budAt:pose.baseAt))/.53;
      if(f<0||f>=1||!(isBud?pose.bud:pose.base))continue;
      const bx={green:24,oolong:53,black:81}[s.base]||53;
      const gx={osmanthus:36,citrus:60,mint:84}[s.bud]||36;
      for(let i=0;i<4;i++){
        const t=bound(f*1.27-i*.075);
        if(t<=0||t>=1)continue;
        const q=ease(t),sx=isBud?gx:bx,ex=isBud?194:303,sy=isBud?279:237,ey=isBud?460:291;
        const x=sx+(ex-sx)*q+(i-1.5)*4,y=sy+(ey-sy)*q-51*Math.sin(Math.PI*q);
        c.save();c.translate(x,y);c.rotate(q*3+i*.7);
        if(isBud)garnish(c,0,0,s.bud,.73);
        else sprig(c,0,0,.49,leafColors[s.base]||"#8b9768","#586749");
        c.restore();
      }
    }
  }
  // Static setting is rasterized once per shift; moving ingredients, faces and reflections stay live.
  const sets = new Map();
  function draw(c,width,height,s={}){
    if(!(width>0&&height>0))return;
    const day=bound(s.day|0,0,2),now=Number(s.time)||0,delivery=bound(s.delivery||0);
    const pose=follow(s,c);
    c.save();c.scale(width/400,height/620);c.lineJoin="round";c.lineCap="round";
    let backdrop=sets.get(day);
    if(!backdrop){
      backdrop=document.createElement("canvas");backdrop.width=800;backdrop.height=1240;
      const base=backdrop.getContext("2d");base.scale(2,2);base.lineJoin="round";base.lineCap="round";room(base,day);
      teaTowel(base);sets.set(day,backdrop);
    }
    c.drawImage(backdrop,0,0,400,620);
    guest(c,s,now,delivery);
    // The serving ledge occludes the passenger's lower torso.
    path(c,"M0 190 L400 181 L400 192 L0 204Z","#9d7557",ink,1.8);
    path(c,"M0 189 L400 180 L400 184 L0 195Z","#e1b17f");
    for(const x of [9,386])rivet(c,x,194-x*.025,1);
    tins(c,s);
    const arm=machinery(c,pose.steep),spout=kettle(c,s,now,pose,arm);
    const held=cup(c,s,pose,spout,now,delivery);
    if(delivery>.55){
      const take=ease((delivery-.55)/.45),handY=195+20*(1-take);
      c.save();c.globalAlpha=take;
      ellipse(c,held.x-16,handY+2,8,5.8,guests[(s.guest|0)&7].fur,ink,1.3);
      ellipse(c,held.x+16,handY+2,8,5.8,guests[(s.guest|0)&7].fur,ink,1.3);
      c.restore();
    }
    if(delivery<.05)ingredientFlight(c,s,pose);
    payment(c,s,delivery);
    c.restore();
  }
  window.TeaStage=Object.freeze({draw});
})();
