/* A 72-unit living ground section and the greenhouse that contains the beds. */
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dots = (seed) => {
    let n = (seed + 1) >>> 0;
    return () => ((n = (1664525 * n + 1013904223) >>> 0) / 4294967296);
  };
  function shape(c, color, pts) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i=2; i<pts.length; i+=2) c.lineTo(pts[i],pts[i+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function oval(c,x,y,rx,ry,color,angle=0) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,TAU); c.fill();
  }
  function stroke(c, color, width, coords) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
    c.stroke();
  }
  function band(c,x,y,endX,endY,stops) {
    const g=c.createLinearGradient(x,y,endX,endY);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }

  // A split leaf keeps the lit plane and the underside legible at phone size.
  function leaf(c,x,y,tx,ty,width,light,dark) {
    const dx=tx-x, dy=ty-y, length=Math.hypot(dx,dy)||1;
    const nx=-dy/length*width,ny=dx/length*width;
    const mx=x+dx*.52,my=y+dy*.52;
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(mx+nx,my+ny,tx,ty);
    c.quadraticCurveTo(mx-nx,my-ny,x,y); c.fillStyle=dark; c.fill();
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(mx+nx,my+ny,tx,ty);
    c.quadraticCurveTo(mx+nx*.14,my+ny*.14,x,y); c.fillStyle=light; c.fill();
  }
  function fern(c) {
    const fronds=[[-22,-15],[-14,-30],[1,-34],[16,-27],[25,-13],[-23,-3],[17,-5]];
    fronds.forEach(([dx,dy],j)=>{
      const startX=0,startY=1,midX=dx*.38,midY=dy*.89;
      c.beginPath();c.moveTo(startX,startY);c.quadraticCurveTo(midX,midY,dx,dy);
      c.strokeStyle="#88bd52";c.lineWidth=1.5;c.stroke();
      for(let i=1;i<=5;i++){
        const t=i/6, u=1-t;
        const x=2*u*t*midX+t*t*dx, y=u*u+2*u*t*midY+t*t*dy;
        const vx=2*u*midX+2*t*(dx-midX),vy=2*u*(midY-1)+2*t*(dy-midY);
        const mag=Math.hypot(vx,vy)||1, span=(1-t*.8)*(j%3===0?8:7);
        for(const dir of [-1,1])leaf(c,x,y,x+(vx*.19-vy/mag*span*dir),y+(vy*.19+vx/mag*span*dir),
          (1.8+2.1*u),dir===1?"#a8dc69":"#65bc56",dir===1?"#56a653":"#25815b");
      }
    });
  }
  function flower(c,x,y,size,white=false){
    c.save();c.translate(x,y);c.scale(size,size);
    const petals=white?8:5;
    for(let i=0;i<petals;i++){
      const a=i*TAU/petals-Math.PI/2;
      c.save();c.rotate(a);
      oval(c,3.8,1,4.7,white?2.2:3.3,white?"#83a998":"#8d486d");
      oval(c,3.8,-.2,4.6,white?2.2:3.0,white?"#fff7cf":i%2?"#ffa69e":"#ef6f85");
      oval(c,5.2,-1.2,2,.7,white?"#ffffff":"#ffd0a6");c.restore();
    }
    oval(c,0,.8,2.6,2.2,"#bc683e");oval(c,-.2,-.4,2,1.6,"#ffdc78");c.restore();
  }
  function orchid(c,progress) {
    for(const [x,y,w] of [[-20,-6,7],[-14,-17,6],[18,-8,8],[11,-19,5],[-5,-11,5]])
      leaf(c,0,0,x,y,w,"#65a66c","#286f66");
    c.beginPath();c.moveTo(1,0);c.bezierCurveTo(8,-16,-9,-24,6,-33);
    c.strokeStyle="#68495b";c.lineWidth=2;c.stroke();
    stroke(c,"#7f7656",1.1,[3,-21,-5,-27,-11,-28]);
    if(progress>=2){
      flower(c,-11,-28,.86);flower(c,6,-33,1.02);flower(c,10,-18,.79);
    }else{
      for(const [x,y] of [[-11,-28],[6,-33],[5,-18]])oval(c,x,y,2.8,4.4,"#da7989",-.4);
    }
  }
  function lily(c,progress) {
    [[-10,-2,12],[9,-10,13],[7,5,9]].forEach(([x,y,r],i)=>{
      c.save();c.translate(x,y);c.scale(1,.56);
      c.beginPath();c.moveTo(0,0);c.arc(0,0,r,.71+i,TAU+.35+i);c.closePath();
      c.fillStyle=["#54a874","#86bc6d","#6fa780"][i];c.fill();
      stroke(c,"#accd85",.9,[0,0,-r*.58,-r*.5]);c.restore();
    });
    if(progress>=2)flower(c,1,-12,1.22,true);
    else leaf(c,1,-6,3,-17,4,"#f6d99f","#98a67a");
  }
  function boulder(c,x,y,scale,colors) {
    c.save();c.translate(x,y);c.scale(scale,scale);
    oval(c,3,8,17,5,"#292f3580");
    shape(c,colors[0],[-15,3,-10,-9,2,-13,12,-8,16,2,9,9,-6,10]);
    shape(c,colors[1],[-15,3,-10,-9,2,-13,7,-7,0,1,-9,5]);
    shape(c,colors[2],[0,1,7,-7,12,-8,16,2,9,9,-6,10]);
    stroke(c,colors[3],.85,[-10,-9,2,-13,7,-7]); c.restore();
  }
  const groundTints=[
    ["#bd865b","#c69768","#a16d50"],["#b68b70","#cca481","#987561"],["#c98a5b","#d8a26c","#ad7047"]
  ];
  // Seeded detail is cached per bed. The dynamic water glints and plants sit above it.
  const terrainCache=new Map();
  function soil(c,w,rand,room){
    const colors=groundTints[room], tint=["#ae7854","#986c49","#727149","#607443","#518547"][w];
    shape(c,band(c,0,0,69,64,[w===0?colors[1]:tint,w===0?colors[0]:tint,w===0?colors[2]:"#657046"]),
      [0,0,72,0,72,60,64,65,17,66,0,62]);
    for(let i=0;i<8;i++){
      const x=rand()*72,y=rand()*63;
      stroke(c,w>1?"#3f533f65":"#70453280",.85,[x,y,x+3,y+2,x+3.6,y+5,x+6,y+6]);
    }
    for(let i=0;i<18;i++){
      const x=rand()*72,y=rand()*59,r=.65+rand()*2;
      oval(c,x,y+.45,r*1.4,r*.65,"#694a3f52");
      oval(c,x-.4,y-.45,r,r*.52,w>1?"#9d9e70":"#d3a37b");
    }
    if(!w)return;
    for(let j=0;j<4;j++){
      const x=[0,70,8,64][j]+rand()*8-4,y=[7,39,60,1][j]+rand()*8;
      const spread=(w*.82+1)*(j===0?5:3.6);
      for(let i=0;i<13;i++){
        const a=rand()*TAU,r=Math.sqrt(rand())*spread,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.77;
        const blade=1.5+w*.7+rand()*2.8;
        if(py>61||py<0)continue;
        oval(c,px,py,blade*1.6,blade*.64,["#597e48","#6f944c","#80a657"][i%3]);
        shape(c,i%2?"#a4bf63":"#6aa857",[px-1.6,py,px-2,py-blade,px+.4,py-1,px+2,py-blade*.8,px+2.2,py]);
      }
    }
    if(w>=3){
      const x=23+rand()*19,y=27+rand()*10;
      oval(c,x,y,7+w,2.1,"#527e6b");oval(c,x-2,y-.65,5,.55,"#a8c9a2");
    }
  }
  function terrain(kind,water,index,room){
    const key=[kind,water,index,room].join("/");
    if(terrainCache.has(key))return terrainCache.get(key);
    const canvas=document.createElement("canvas"); canvas.width=canvas.height=144;
    const c=canvas.getContext("2d");c.scale(2,2);
    const r=dots(index*421+room*97+81);
    c.fillStyle="#4f4c3d";c.fillRect(0,0,72,72);
    shape(c,"#986348",[0,52,72,52,72,67,63,71,15,72,0,68]);
    shape(c,"#b47950",[0,56,16,60,16,71,0,68]);
    stroke(c,"#694a3f",1,[20,64,22,69,22,71]);stroke(c,"#775342",1,[56,63,55,68,56,70]);
    stroke(c,"#db9c69",1,[1,63,16,67,36,66]);
    if(kind==="pool"){
      c.fillStyle=band(c,0,0,61,64,["#3b7578","#468f94","#5da8a6"]);c.fillRect(0,0,72,62);
      for(let i=0;i<16;i++){
        const x=r()*72,y=r()*59;
        oval(c,x,y,2+r()*4,.65+r(),i%2?"#7bb6a666":"#326b7280");
      }
      shape(c,"#346b6c",[0,0,72,0,72,2,47,3,15,2,2,7,0,25]);
      shape(c,"#85bfa6",[0,59,13,62,41,60,62,61,72,57,72,61,64,65,16,66,0,63]);
      stroke(c,"#c3dfb7",1,[0,59,13,62,33,61]);
    }else{
      soil(c,kind==="stone"?1:water,r,room);
      if(kind==="stone"){
        const colors=["#6d7c70","#9ba99a","#596b66","#c5c6aa"];
        boulder(c,21,32,.84,colors); boulder(c,46,33,1.23,colors);
        boulder(c,29,48,.67,colors);boulder(c,56,51,.39,colors);
      }
    }
    if(terrainCache.size>=192)terrainCache.delete(terrainCache.keys().next().value);
    terrainCache.set(key,canvas);return canvas;
  }
  function drawTile(c,o) {
    const index=clamp(o.index|0,0,24),room=clamp(o.room|0,0,2),w=clamp(Math.round(o.water)||0,0,4);
    const time=Number(o.time)||0, progress=clamp(o.progress|0,0,2);
    c.save();c.beginPath();c.rect(0,0,72,72);c.clip();
    c.drawImage(terrain(o.kind,w,index,room),0,0,72,72);
    if(o.shade && o.kind==="soil"){
      // Soft frond-shaped dapple along the edge shared with a mature fern.
      c.save();c.translate(4,2);c.rotate(-.25);
      for(let i=0;i<5;i++)oval(c,2+i*3,6+i*3,9-i*.65,2.8,"#28523e34",.72);
      c.restore();
    }
    if(o.kind==="pool"){
      const t=time*.56+index*.77;
      for(let i=0;i<3;i++){
        const phase=(t+i*.34)%1,r=3+phase*11;
        c.beginPath();c.ellipse(13+i*20,13+((index+i*15)%35),r,r*.28,0,.12,2.55);
        c.strokeStyle='rgba(221,253,228,'+((1-phase)*.72)+')';c.lineWidth=1;c.stroke();
      }
    }
    if(o.plant){
      let size=progress===2?1:progress===1?.71:.43;
      const g=o.growth==null?1:clamp(o.growth,0,1);size*=.82+.18*g;
      const x=36+Math.sin(index*13)*2,y=o.plant==="lily"?36:48;
      oval(c,x+3,y+2,22*size,6.6*size,"#243d3980");
      c.translate(x,y);c.scale(size,size);
      c.rotate(.023*Math.sin(time*1.7+index));
      if(o.plant==="fern")fern(c);
      else if(o.plant==="orchid")orchid(c,progress);
      else if(o.plant==="lily")lily(c,progress);
    }
    c.restore();
  }
