'use strict';
function poly(vertices,fill,edge,width=1){
  ctx.beginPath();vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()}
}
function segment(x,y,u,v,color,w=1){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
}
function lamp(x,y,r,inner,outer){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(1,outer);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
const railGeometry=new Map();
function rails(n,d){
 const key=n+d;if(railGeometry.has(key))return railGeometry.get(key);
 const samples=[];for(let j=0;j<=44;j++){const t=j/44,[x,y]=curve(n,d,t),a=curve(n,d,Math.max(0,t-.01)),b=curve(n,d,Math.min(1,t+.01)),l=Math.hypot(b[0]-a[0],b[1]-a[1]);samples.push({x,y,nx:(b[1]-a[1])/l,ny:(a[0]-b[0])/l})}
 railGeometry.set(key,samples);return samples;
}
function railEdge(points,offset,color,width,dx=0,dy=0){ctx.beginPath();points.forEach((p,i)=>{const x=p.x+p.nx*offset+dx,y=p.y+p.ny*offset+dy;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});stroke(color,width)}
function modelRail(n,d,active){
 const pts=rails(n,d);ctx.lineJoin='round';railEdge(pts,0,'#080e13a8',16,2,3);railEdge(pts,0,'#4e4b43c4',13);railEdge(pts,0,'#332f2a9e',10);
 for(let j=1;j<pts.length;j+=2){const p=pts[j],len=6.5+(j%3)*.35;const x=p.x-p.nx*len,y=p.y-p.ny*len,u=p.x+p.nx*len,v=p.y+p.ny*len;segment(x,y+1,u,v+1,'#211c19',2.6);segment(x,y,u,v,j%3?'#78624a':'#9b8060',2.3);segment(x,y-.5,u,v-.5,'#a392716e',.65);
 for(const side of [-1,1]){const hx=p.x+side*p.nx*4.1,hy=p.y+side*p.ny*4.1;ctx.fillStyle='#282d2b';ctx.fillRect(hx-1.3,hy-.8,2.6,1.6)}}
 for(const off of [-3.9,3.9]){railEdge(pts,off,'#2d2c29',2.7,1,1);railEdge(pts,off,active?'#d9dbbe':'#a4a9a3',1.55);railEdge(pts,off-.45,active?'#ffffd5':'#c2c2a7',.6)}
 if(active){const p=pts[23],q=pts[25];const a=Math.atan2(q.y-p.y,q.x-p.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);poly([[4.5,0],[-3,-2.6],[-1,0],[-3,2.6]],'#ceffd7');ctx.restore()}
}
function turnout(node,i){
 const [x,y]=points[node],off=(bladePose[i]-.5)*10;ctx.save();ctx.translate(x,y);ctx.fillStyle='#343e3d';ctx.fillRect(-8,-4,16,10);
 for(const k of [-1,1]){segment(k*3.5,-5,off+k*2.8,10,'#121d21',2.7);segment(k*3.5,-5,off+k*2.8,10,'#e3d8a6',1.3)}
 const lampX=i===2?12:-12;segment(lampX,7,lampX,-3,'#213135',3);lamp(lampX,-3,4+throws[i]*9,'#befb97c0','#baff9d00');ctx.fillStyle='#dbffa8';ctx.fillRect(lampX-1.4,-4.4,2.8,2.8);ctx.restore();
}
function stationPlatform(id){
 const [x,y]=points['p'+id],st=stations[id],lit=notices.some(n=>n.id===id),w=24;
 const glow=lit?.8:.25;ctx.save();ctx.translate(x,y);ctx.fillStyle='#08121888';ctx.fillRect(-w+4,8,w*2,37);
 poly([[-w,0],[w,0],[w,31],[-w,31]],'#929381','#2f3e3e');poly([[-w,31],[w,31],[w-3,36],[-w-3,36]],'#4a544d');
 for(let j=-20;j<22;j+=7){segment(j,1,j,29,'#4c625c88',.7);segment(j,0,j+3,0,'#fed291',2.3)}
 poly([[-24,12],[24,12],[19,18],[-29,18]],'#89968a','#2e4041');poly([[-29,18],[19,18],[19,26],[-29,26]],'#243d40');poly([[19,18],[24,12],[24,21],[19,26]],'#53655b');
 for(let j=-23;j<=12;j+=7){ctx.fillStyle=lit?'#ffefb5':'#c79e5e';ctx.fillRect(j,19,4,4)}
 for(const px of [-20,18]){segment(px,0,px,-12,'#d4c5a4',1.2);ctx.save();ctx.globalAlpha=glow;lamp(px,-12,11,'#ffe193','#ffc96000');ctx.restore();ctx.fillStyle='#ffe4a3';ctx.fillRect(px-1.6,-13.2,3.2,2)}
 ctx.fillStyle='#0a222aee';ctx.fillRect(-26,27,52,16);ctx.fillStyle=st.color;ctx.fillRect(-26,27,52,1.4);label(st.symbol+' '+st.name,0,36,st.color,11.5);ctx.restore();
}
function modelTrain(t){
 const [x,y]=curve(t.from,t.to,t.pos),a=curve(t.from,t.to,Math.max(0,t.pos-.012)),b=curve(t.from,t.to,Math.min(1,t.pos+.012)),angle=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2,st=stations[t.target];ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 const beam=ctx.createLinearGradient(0,4,0,48);beam.addColorStop(0,'#fff0b6b8');beam.addColorStop(.35,'#ffe0a05a');beam.addColorStop(1,'#ffe5ae00');poly([[-4,5],[-19,45],[20,45],[4,5]],beam);
 ctx.save();ctx.translate(4,3);ctx.scale(1,.65);lamp(0,15,17,'#ffebb66c','#ffdb9800');ctx.restore();
 for(const [oy,engine] of [[-24,false],[-12,false],[1,true]]){
  const half=engine?5.7:5;ctx.fillStyle='#09151b9c';ctx.fillRect(-half+2,oy-5+2,half*2+2,12);ctx.fillStyle='#171d20';ctx.fillRect(-half-1,oy-3,half*2+2,7);
  poly([[-half,oy-5],[half,oy-5],[half,oy+4],[half-1.5,oy+7],[-half+1.5,oy+7],[-half,oy+4]],st.color,'#26302d',.85);
  poly([[half-2,oy-5],[half,oy-4],[half,oy+4],[half-2,oy+5]],'#263e43c9');
  ctx.fillStyle=engine?'#284651':'#686a61';ctx.fillRect(-half+1.5,oy-3,half*2-3.6,engine?3:6);if(engine){ctx.fillStyle='#9bdada';ctx.fillRect(-3.1,oy-1.8,5.6,1.1)}else for(let n=0;n<3;n++)segment(-3.3,oy-2+n*2,2.9,oy-2+n*2,'#b9bb9f',.7);
  ctx.fillStyle=engine?'#fff1bc':'#c06a4a';ctx.fillRect(-2.8,oy+4.7,1.4,1.2);ctx.fillRect(1.5,oy+4.7,1.4,1.2);
 }ctx.restore();
 const sx=x>285?x-28:x+27;ctx.fillStyle='#0b1b23ed';ctx.fillRect(sx-19,y-9,38,16);ctx.fillStyle=st.color;ctx.fillRect(sx-19,y-9,2,16);label(st.symbol+' '+st.name,sx+1,y-.5,st.color,11.8);
}
function gantries(){
 for(const [x,y] of [[142,48],[198,48],[56,131],[115,131],[246,152],[298,152]]){
 segment(x,y+4,x+5,y+6,'#14232470',2.8);segment(x,y+4,x-1,y-9,'#353c38',2.3);segment(x-1.5,y-9,x+.5,y+3,'#9d9a7c',.65);segment(x-3,y-8,x+4,y-8,'#57615a',1.5);
 }
 for(const [a,b,y] of [[142,198,40],[56,115,123],[246,298,144]]){segment(a,y,b,y+1,'#182a2a9a',1.1);segment(a,y,b,y-2,'#aeb7a36e',.6)}
}
function weather(){
 const count=[30,72,12][idx];for(let i=0;i<count;i++){const x=(i*41+ambient*(idx===1?25:13))%W,y=(i*37+ambient*(idx===1?116:78))%H;segment(x,y,x-1.9,y+4.9,'#cfedfa40',.55)}
 if(idx===2){const g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'#f6c49d28');g.addColorStop(.65,'#fee2b000');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
}
