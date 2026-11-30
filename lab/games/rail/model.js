'use strict';
const grounds=[
 {water:'#72b9be',deep:'#448f9c',foam:'#bce6ce',grass:'#c5cb93',patch:'#b8c28b',cliff:'#b39a72',shade:'#887b60',tree:'#6b9876',crown:'#94b38a',roof:'#bd6252',sky:'#ecdbac'},
 {water:'#7fa9a4',deep:'#508885',foam:'#cce0bd',grass:'#e2b778',patch:'#d7a96c',cliff:'#bd825e',shade:'#9e715a',tree:'#ad7652',crown:'#cc935a',roof:'#83758a',sky:'#f1d59b'},
 {water:'#88aeb9',deep:'#628e9f',foam:'#d5e8dc',grass:'#d5d9b9',patch:'#c2ccae',cliff:'#98aca1',shade:'#7b908c',tree:'#637e80',crown:'#91a59b',roof:'#ae6a61',sky:'#dfded0'}
];
function shape(v,fill,edge='',width=1){g.beginPath();v.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}}
function line(x,y,u,v,color,width){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
function ellipse(x,y,rx,ry,fill,edge='',lw=1){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke()}}
function label(x,y,msg,fill,px,weight=750){g.fillStyle=fill;g.textAlign='center';g.textBaseline='middle';g.font=weight+' '+px+'px "PingFang SC",sans-serif';g.fillText(msg,x,y)}
function prism(x,y,w,d,h,top,front,side){const s=d*.52;shape([[x,y],[x+w,y],[x+w,y-h],[x,y-h]],front);shape([[x+w,y],[x+w+s,y-d],[x+w+s,y-d-h],[x+w,y-h]],side);shape([[x,y-h],[x+w,y-h],[x+w+s,y-h-d],[x+s,y-h-d]],top)}
function tree(x,y,q,p){g.save();g.translate(x,y);g.scale(q,q);ellipse(3,2,9,3,'#45594745');prism(-1,0,3,2,6,'#b59c71','#826f50','#695e4b');for(let j=0;j<3;j++){const s=11-j*2.7,yy=-4-j*6;shape([[-s,yy+1],[0,yy-15],[s,yy]],p.tree);shape([[0,yy-14],[s,yy],[3,yy-2]],p.crown)}g.restore()}
function house(x,y,scale,p,kind=0){
 g.save();g.translate(x,y);g.scale(scale,scale);ellipse(5,2,23,6,'#53675240');prism(-17,0,29,11,16,'#efd199','#d2b685','#ad946e');
 shape([[-20,-15],[13,-15],[20,-26],[-12,-26]],p.roof);shape([[-12,-26],[20,-26],[23,-26],[20,-32],[-9,-32]],'#d6a16e');shape([[13,-15],[23,-26],[20,-32]],'#986950');
 for(let i=0;i<3;i++)prism(-13+i*8,-4,4,1,6,'#899c90','#4d6767','#3d5355');
 if(kind){prism(-14,-25,5,4,12,'#c2b2a0','#9b826c','#725d51');for(let j=0;j<3;j++){const a=(clockTime*.4+j/3)%1;g.globalAlpha=(1-a)*.55;ellipse(-12+a*10,-38-a*14,2+a*4,2+a*3,'#fff3d2')}g.globalAlpha=1}
 g.restore();
}
function railPath(x,y,a,b,t){
 const [cx,cy]=center(x,y);const u=delta[a],v=delta[b];const axy=[cx+u[0]*geo.s*.5+u[1]*geo.sk*.5,cy+u[1]*geo.sy*.5],bxy=[cx+v[0]*geo.s*.5+v[1]*geo.sk*.5,cy+v[1]*geo.sy*.5];
 return [(1-t)*(1-t)*axy[0]+2*(1-t)*t*cx+t*t*bxy[0],(1-t)*(1-t)*axy[1]+2*(1-t)*t*cy+t*t*bxy[1]];
}
function track(x,y,a,b,mini=false){
 const rail=geo.s*.064,pts=[];for(let j=0;j<=16;j++){const t=j/16,p=railPath(x,y,a,b,t),u=railPath(x,y,a,b,Math.max(0,t-.02)),v=railPath(x,y,a,b,Math.min(1,t+.02)),l=Math.hypot(v[0]-u[0],v[1]-u[1])||1;pts.push([p[0],p[1],(v[1]-u[1])/l,-(v[0]-u[0])/l])}
 bridgeBed(pts);const stripe=(offset,color,width,dy=0)=>{g.beginPath();pts.forEach(([px,py,nx,ny],i)=>{const xx=px+nx*offset,yy=py+ny*offset+dy;i?g.lineTo(xx,yy):g.moveTo(xx,yy)});g.strokeStyle=color;g.lineWidth=width;g.stroke()};
 stripe(0,'#7c73566a',rail*3.7,2);for(let i=1;i<pts.length;i+=3){const [px,py,nx,ny]=pts[i],v=rail*1.62;line(px-nx*v,py-ny*v+1,px+nx*v,py+ny*v+1,'#705c4a',rail*.72);line(px-nx*v,py-ny*v,px+nx*v,py+ny*v,'#a88260',rail*.55)}
 for(const m of [-rail,rail]){stripe(m,'#4a5551',Math.max(2.7,rail*.88));stripe(m,'#eee4c0',Math.max(1.3,rail*.43),-.5)}
}
function landscape(w,h){
 const p=grounds[stage.palette],s=geo.s;g.fillStyle=p.water;g.fillRect(0,0,w,h);
 const dusk=g.createLinearGradient(0,0,0,h);dusk.addColorStop(0,p.sky+'d0');dusk.addColorStop(.46,p.water+'00');dusk.addColorStop(1,p.deep+'85');g.fillStyle=dusk;g.fillRect(0,0,w,h);
 for(let i=0;i<95;i++){const x=(i*73+clockTime*(i%2+1))%(w+15)-7,y=(i*73.27+13)%h;line(x,y,x+3+i%8,y,p.foam+'a0',1)}
 farHarbor(w,h,p);const corners=[center(-.48,-.48),center(4.46,-.48),center(4.55,.6),center(4.44,1.22),center(4.55,2.14),center(4.45,3.15),center(4.52,4.45),center(4.33,5.41),center(3.6,5.55),center(1.12,5.48),center(-.32,5.49),center(-.52,5.02),center(-.48,3.8),center(-.53,2.15),center(-.45,1.36)];
 const depth=Math.max(7,s*.16);shape(corners.map(([x,y])=>[x,y+depth+3]),p.deep);shape(corners.map(([x,y])=>[x,y+depth]),p.shade);shape(corners.map(([x,y])=>[x,y+depth*.62]),p.cliff);shape(corners,p.grass);islandDetails(p,corners,w,h);
 for(let y=0;y<6;y++)for(let x=0;x<5;x++){
  const [cx,cy]=center(x,y),cell=stage.network.get(key(x,y)),slot=isSlot(x,y);
  if(!cell&&!slot){const n=(x*7+y*11+index*3)%10;
    if(Math.abs(cy-riverAt(cx))<riverWidth()*.58){if((x+y)%2===0)ellipse(cx,cy,4,1.3,p.foam);continue}
    if(x===4&&y===0)beacon(cx,cy+6,s/55,p);
    else if(x===0&&y===1||x===1&&y===1&&!stage.network.has('0,1'))mill(cx,cy+2,s/53,p);
    else if((x===0||x===4)&&y===4)smallPort(cx,cy+5,s/53,p);
    else if((n===0||n===7)&&stage.palette===2)quarry(cx,cy+5,s/50,p);
    else if((n===0||n===7)&&y%2===0){house(cx-3,cy+s*.05,s/65,p,n===7)}
    else if(n===1||n===5||n===9){tree(cx-s*.14,cy+2,s/69,p);tree(cx+s*.14,cy+7,s/89,p)}
    else{for(let j=0;j<6;j++){const xx=cx+Math.sin(n*2+j*3)*s*.29,yy=cy+Math.cos(n+j*6)*s*.18;line(xx,yy,xx+1.8,yy-2.5,p.tree+'77',1.1)}}
  }
  if(slot){const v=s*.42,k=geo.sy*.41;shape([[cx-v,cy-k],[cx+v,cy-k],[cx+v+2,cy+k],[cx-v+2,cy+k]],layout.has(key(x,y))?'#e9c98c':'#f3da97','#a68a60',1.2);for(const xx of [-1,1])for(const yy of [-1,1])ellipse(cx+xx*(v-3),cy+yy*(k-3),1.25,1,'#a89567');
    if(!layout.has(key(x,y))){
      const focus=hoverCell===key(x,y),dirs=tool==='bend'?[0,1]:[0,2];if(phase==='planning'&&tool!=='erase'){g.save();g.setLineDash([3,3]);for(const d of dirs){const v=delta[d],tx=cx+v[0]*s*.40+v[1]*geo.sk*.40,ty=cy+v[1]*geo.sy*.40;line(cx,cy,tx,ty,focus?'#317b70':'#6b9283',focus?3:2);ellipse(tx,ty,2.6,2.6,'#e0ecd0','#668e7e',1)}g.restore()}
      if(phase!=='planning'||tool==='erase')label(cx,cy,'＋','#827c59',Math.min(20,s*.3))
    }}
 }
 // A little packet boat sails outside the playable tiles.
 const bx=(clockTime*5+w*.33)%(w+85)-40,by=Math.min(h-10,center(0,5.58)[1]+(h-center(0,5.58)[1])*.49);shape([[bx-18,by],[bx+13,by],[bx+19,by-4],[bx+13,by+4],[bx-13,by+4]],'#526d70');prism(bx-8,by,15,5,5,'#f0c17a','#bc7357','#8e5a50');
}
function yardPosition(id,t){
 const [x,y]=center(...stage.goal),offset=(id-(stage.paths.length-1)*.5)*geo.s*.31;
 const xAt=a=>x+offset*a*a*(3-2*a),yAt=a=>y-geo.sy*.38*a;
 const a=Math.max(0,t-.02),b=Math.min(1,t+.02);return [xAt(t),yAt(t),xAt(b)-xAt(a),yAt(b)-yAt(a)];
}
function receptionRails(){
 for(let id=0;id<stage.paths.length;id++){
  const pts=Array.from({length:15},(_,j)=>yardPosition(id,j/14)),half=geo.s*.058;
  for(let j=1;j<pts.length;j+=3){const [x,y,dx,dy]=pts[j],l=Math.hypot(dx,dy)||1;line(x+dy/l*half*1.5,y-dx/l*half*1.5,x-dy/l*half*1.5,y+dx/l*half*1.5,'#856642',2.5)}
  for(const k of [-1,1]){g.beginPath();pts.forEach(([x,y,dx,dy],j)=>{const l=Math.hypot(dx,dy)||1,xx=x+k*half*dy/l,yy=y-k*half*dx/l;j?g.lineTo(xx,yy):g.moveTo(xx,yy)});g.strokeStyle='#4c5650';g.lineWidth=2.8;g.stroke();g.strokeStyle='#ece3c1';g.lineWidth=1.2;g.stroke()}
  const end=pts.at(-1);line(end[0]-half*1.4,end[1]-1,end[0]+half*1.4,end[1]-1,'#b47752',2.1)
 }
}
function station(){
 const [x,y]=center(...stage.goal),s=geo.s;g.save();g.translate(x+s*.46,y);g.scale(s/62,s/62);
 prism(-23,-5,46,8,4,'#e8cf98','#b99f71','#9c8866');for(let j=-19;j<20;j+=8)line(j,-9,j+4,-9,'#fff2ac',2);prism(-17,-9,29,8,14,'#e0d397','#98ada0','#77938b');
 shape([[-20,-23],[14,-23],[20,-31],[-14,-31]],'#bc6655');for(let j=-16;j<=11;j+=7)line(j,-23,j+6,-30,'#dc9575',1.2);
 for(let j=-12;j<11;j+=7)prism(j,-11,4,1,6,'#c8d9b2','#42646b','#355557');g.restore()
}
function engine(pos,t){
 const [x,y,dx,dy]=pos,s=geo.s/57,c=['#ed804f','#69b7c2','#d3a5ce'][t.id];g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx)+Math.PI/2);g.scale(s,s);
 ellipse(2,2,9.5,15,'#344c475e');for(const a of [-1,1]){g.fillStyle='#354642';g.fillRect(a*7-1.3,-7,3,5);g.fillRect(a*7-1.3,4,3,5)}
 shape([[-7,10],[7,10],[7,-8],[4,-13],[-4,-13],[-7,-8]],c,'#384640',1.5);shape([[-5,-5],[5,-5],[4,-10],[-4,-10]],'#436169');g.fillStyle='#f3d496';g.fillRect(-5,3,10,5);g.fillStyle='#3d4a4b';g.fillRect(-4,-1,8,3);ellipse(0,-11,2,1.5,'#ffeaa0');g.restore();
 const radius=Math.max(6,s*6.3);ellipse(x+7*s,y-6*s,radius,radius,'#f8edce','#506051',1.1);label(x+7*s,y-6*s,String(t.id+1),'#273b3a',Math.max(10,s*11));
}
function renderMap(){
 const box=cnv.getBoundingClientRect(),w=box.width,h=box.height;if(!w||!h)return;
 const ratio=Math.min(devicePixelRatio||1,2);if(cnv.width!==Math.round(w*ratio)||cnv.height!==Math.round(h*ratio)){cnv.width=Math.round(w*ratio);cnv.height=Math.round(h*ratio)}
 g.setTransform(ratio,0,0,ratio,0,0);const s=Math.min(w/5.48,(h-32)/4.85);geo={s,sy:s*.79,sk:s*.043,x:(w-(4*s+5*s*.043))*.5,y:(h-5*s*.79)*.5-3};fixTargets();landscape(w,h);
 for(const [k,tile] of stage.network){const [x,y]=k.split(',').map(Number),slot=isSlot(x,y),piece=layout.get(k);if(slot&&!piece)continue;const pairs=[];
  if(piece)pairs.push(arms(piece));else if(tile.arms.size===1){const dir=[...tile.arms][0];pairs.push([dir,(dir+2)%4])}else if(tile.exits.size){for(const [a,b] of tile.exits)pairs.push([a,b])}else pairs.push([...tile.arms]);
  for(const [a,b] of pairs)track(x,y,a,b);
 }
 receptionRails();station();const visible=trains.filter(t=>!t.done);
 if(phase==='planning'&&!visible.length)stage.paths.forEach((path,id)=>{const p=center(...path[0]),u=center(...path[1]);engine([...p,u[0]-p[0],u[1]-p[1]],{id})});
 else visible.forEach(t=>{const pos=trainPos(t),back=t.trail?.[0];if(back){const rear=trainPos(back);coach(...rear,t.id);line(rear[0],rear[1],pos[0],pos[1],'#5c6357',1)}engine(pos,t)});
 for(const t of trains.filter(t=>t.done)){const v=Math.min(1,(clockTime-t.parkedAt)/.72),ease=1-(1-v)*(1-v),nose=yardPosition(t.id,ease),back=ease-.75;
  const tail=yardPosition(t.id,Math.max(0,back));if(back<0)tail[1]-=back*geo.sy*.38;
  line(tail[0],tail[1],nose[0],nose[1],'#565e52',1.2);coach(...tail,t.id);engine(nose,t)}

 if(spark){const p=center(...spark.cell),a=Math.max(0,1-(clockTime-spark.time)/.55);if(a){g.globalAlpha=a;g.strokeStyle='#fff3ab';g.lineWidth=2;g.beginPath();g.ellipse(p[0],p[1],geo.s*(.46+.2*(1-a)),geo.sy*(.4+.18*(1-a)),0,0,Math.PI*2);g.stroke();g.globalAlpha=1}}
 if(marker){const [x,y]=center(...marker);const color=phase==='failed'?'#bb4d44':'#285c59';ellipse(x+geo.s*.25,y-geo.sy*.30,10,10,color,'#fff0be',2);label(x+geo.s*.25,y-geo.sy*.30,phase==='failed'?'!':'?','#fff2c9',14)}
}
