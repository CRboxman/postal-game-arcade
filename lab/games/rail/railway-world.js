'use strict';
const RailWorld=(()=>{
 const {T,V,M,mat,mesh,box,cyl,ell,rod,group,makeGeo,bake,sign}=Foundry;
 const headY=.103,gauge=.290;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-3,3,3,-3,.05,70),gl=new T.WebGLRenderer({canvas:document.querySelector('#map'),antialias:true,alpha:false,powerPreference:'high-performance'});
 gl.setPixelRatio(Math.min(2,devicePixelRatio||1));gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.23;
 const light=new T.DirectionalLight(0xffe5b9,2.56);light.position.set(-4.5,9,5.3);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-5.5,right:5.5,top:6,bottom:-6,near:.1,far:23});light.shadow.normalBias=.012;light.shadow.bias=-.00025;scene.add(light,new T.HemisphereLight(0xd9e8ea,0x8e8872,1.02));
 const envCv=document.createElement('canvas');envCv.width=128;envCv.height=64;const ec=envCv.getContext('2d'),grad=ec.createLinearGradient(0,0,0,64);grad.addColorStop(0,'#9daebc');grad.addColorStop(.49,'#eadcc5');grad.addColorStop(.52,'#596b69');grad.addColorStop(1,'#2f392e');ec.fillStyle=grad;ec.fillRect(0,0,128,64);ec.fillStyle='#fff3d8';ec.fillRect(40,12,12,10);const envT=new T.CanvasTexture(envCv);envT.mapping=T.EquirectangularReflectionMapping;envT.colorSpace=T.SRGBColorSpace;const pm=new T.PMREMGenerator(gl),env=pm.fromEquirectangular(envT);scene.environment=env.texture;pm.dispose();envT.dispose();
 const reflect=RailwayAir.reflector(gl,scene);let effects;let framing;let active=-1, terrain,staticGroup,trackGroup,markerGroup,stock=[],oldKey='',w=0,h=0,basis=1,focus=false,camAim=V(),motion=0,lastTime=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),slotMat=mat('workBrass',0xf1b958,{roughness:.45,metalness:.49}),badMat=mat('faultLamp',0xff7542,{emissive:0xf3521d,emissiveIntensity:.35}),chalk=mat('provisional',0xf9dd94,{roughness:.85});
 function sectionPos(cell,a,b,t){
  const A=delta[a],B=delta[b],xx=cell[0]-2,zz=cell[1]-2.5;
  if(a===b||(a+2)%4===b)return V(xx+.5*(A[0]*(1-t)+B[0]*t),headY,zz+.5*(A[1]*(1-t)+B[1]*t));
  const c=Math.cos(t*Math.PI/2),s=Math.sin(t*Math.PI/2);
  return V(xx+.5*(A[0]+B[0]-B[0]*c-A[0]*s),headY,zz+.5*(A[1]+B[1]-B[1]*c-A[1]*s));
 }
 const length=(a,b)=>(a+2)%4===b?1:Math.PI/4;
 function yardLength(){return stage.paths.length===1?1.18:1.66}
 function yard(id,t){
  const gx=stage.goal[0]-2,gz=stage.goal[1]-2.5,offset=(id-(stage.paths.length-1)/2)*.475;
  const u=Math.max(0,Math.min(1,t*yardLength()/.79)),smooth=u*u*(3-2*u);
  return V(gx+offset*smooth,headY,gz-t*yardLength());
 }
 function pathAt(t,d){
  if(t.done){const len=yardLength(),u=Math.max(0,Math.min(1,(journeyClock-t.parkedAt)/(len*.88))),p=(1-.34/len)*(1-(1-u)**2);return yard(t.id,p+d/len)}
  let {cell,entry,exit,pos}=t;let s=pos*length(entry,exit)+d,back=(t.route||[]).length-1;
  for(let count=0;count<5;count++){const len=length(entry,exit);
   if(s<0){if(back<0)return sectionPos(cell,entry,exit,s/len);const prev=t.route[back--];cell=prev.cell;entry=prev.entry;exit=prev.exit;s+=length(entry,exit);continue}
   if(s<=len){if(key(...cell)===key(...stage.goal)&&s>.5)return yard(t.id,(s-.5)/yardLength());return sectionPos(cell,entry,exit,s/len)}
   s-=len;const dd=delta[exit],next=[cell[0]+dd[0],cell[1]+dd[1]],a=(exit+2)%4,b=output(next,a);cell=next;entry=a;exit=b<0?(a+2)%4:b;
  }return sectionPos(cell,entry,exit,.5)
 }
 function strip(parent,fn,profile,material,n=15){
  const pos=[],uv=[],idx=[],size=profile.length;
  for(let j=0;j<=n;j++){const u=j/n,p=fn(u),a=fn(Math.max(0,u-.002)),b=fn(Math.min(1,u+.002)),dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
   for(let k=0;k<size;k++){const [v,y]=profile[k];pos.push(p.x+dz/len*v,y,p.z-dx/len*v);uv.push(k/(size-1),j/8);if(j&&k){const q=j*size+k;idx.push(q-size-1,q-1,q,q-size-1,q,q-size)}}}
  const o=mesh(parent,makeGeo(pos,uv,idx),material);o.material.side=T.DoubleSide;return o;
 }
 function rail(p,fn,hasBallast=true){
  if(terrain&&hasBallast){const needs=Array.from({length:11},(_,i)=>{const q=fn(i/10);return terrain.height(q.x,q.z)<-.11&&!terrain.bridges.some(([a,b])=>Math.abs(q.x-a[0])<.22&&q.z>=a[1]-.05&&q.z<=b[1]+.05)});if(needs.some(Boolean))strip(p,fn,[[-.255,-.93],[-.235,-.036],[.235,-.036],[.255,-.93]],M.masonry);}
  if(hasBallast)strip(p,fn,[[-.27,-.04],[-.225,.012],[.225,.012],[.27,-.04]],M.ballast);
  const len=fn(0).distanceTo(fn(1)),count=Math.max(5,Math.round(len*9));
  for(let i=0;i<count;i++){const t=(i+.45)/count,v=fn(t),a=fn(t-.01),b=fn(t+.01),o=box(p,v.x,.030,v.z,.411,.046,.065,M.oak);o.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
   for(const side of [-1,1]){const x=Math.cos(o.rotation.y)*side*.155,z=-Math.sin(o.rotation.y)*side*.155,plate=box(p,v.x+x,.056,v.z+z,.067,.011,.072,M.metal);plate.rotation.y=o.rotation.y;}}
  for(const side of [-1,1]){const q=side*gauge/2;strip(p,fn,[[q-.027,.058],[q-.027,.065],[q-.009,.071],[q-.008,.087],[q-.02,.091],[q+.02,.091],[q+.009,.086],[q+.009,.069],[q+.028,.065],[q+.028,.057]],M.railside);
   strip(p,fn,[[q-.019,.091],[q-.019,.100],[q-.014,.103],[q+.014,.103],[q+.019,.100],[q+.019,.091]],M.rail);}
 }
 function connections(tile,x,y){
  if(isSlot(x,y)){const c=layout.get(key(x,y));return c?[arms(c)]:[];}
  const result=new Map();for(const [a,b]of tile.exits)result.set([a,b].sort().join(','),[a,b]);
  if(result.size)return [...result.values()];const ar=[...tile.arms];if(ar.length===1)return [[ar[0],(ar[0]+2)%4]];return ar.length>1?[[ar[0],ar[1]]]:[];
 }
 function disposeBaked(g){if(!g)return;scene.remove(g);g.traverse(o=>{if(o.geometry?.userData.bakedRailMesh)o.geometry.dispose();if(o.material?.userData.paintedSign){o.material.map?.dispose();o.material.dispose()}})}
 function resetGroup(g){disposeBaked(g)}
 function rebuild(){
  resetGroup(trackGroup);const p=new T.Group();
  for(const [k,tile]of stage.network){const [x,y]=k.split(',').map(Number);for(const [a,b]of connections(tile,x,y)){const isGoal=key(x,y)===key(...stage.goal);const near=(u)=>sectionPos([x,y],a,b,isGoal?((a===2)?u*.5:.5+u*.5):u);rail(p,near,true)}}
  for(let id=0;id<stage.paths.length;id++){rail(p,u=>yard(id,u),true);const route=stage.paths[id],to=direction(route[0],route[1]),from=(to+2)%4;rail(p,u=>sectionPos(route[0],from,to,-.34+u*.34),true);const end=sectionPos(route[0],from,to,-.38),dz=delta[from];for(const side of [-1,1]){const xx=end.x+dz[1]*side*.146,zz=end.z-dz[0]*side*.146;cyl(p,xx,.104,zz,.032,.035,.21,M.metal,8)}const block=box(p,end.x,.175,end.z,.38,.061,.051,M.red);block.rotation.y=Math.atan2(dz[0],dz[1]);}
  for(const [x,y]of stage.slots){const k=key(x,y),empty=!layout.has(k),xx=x-2,zz=y-2.5;
   for(const dx of [-1,1])for(const dz of [-1,1]){const ax=xx+dx*.32,az=zz+dz*.34;const conductor=phase==='failed'&&marker&&key(...marker)===k?badMat:slotMat;
    box(p,ax,.098,az-dz*.063,.022,.027,.145,conductor);box(p,ax-dx*.051,.098,az,.12,.027,.021,conductor);
    if(empty){cyl(p,ax,.048,az,.014,.019,.097,M.metal,7);cyl(p,ax,.120,az,.020,.019,.025,conductor,8)}
   }
   if(empty){const c=hoverCell===k?tool:'straight',a=c==='bend'?0:0,b=c==='bend'?1:2;for(let i=0;i<5;i++){const at=sectionPos([x,y],a,b,(i+.5)/5);const o=box(p,at.x,.075,at.z,.019,.012,.044,chalk);if(c==='bend')o.rotation.y=Math.PI/2*(i+.5)/5;}}
  }
  trackGroup=bake(p);trackGroup.name='laid-track';scene.add(trackGroup);
 }
 function setup(){
  if(effects)effects.dispose();effects=RailwayAir.effects(scene,stage);
  if(terrain){scene.remove(terrain.object);terrain.object.traverse(o=>{if(o.isMesh)o.geometry.dispose()});terrain.water.dispose()}
  resetGroup(staticGroup);for(const train of stock){for(const part of [train.root,train.tender.root,...train.tender.wheels,...train.wheelGeo])disposeBaked(part)}
  staticGroup=RollingStock.station(stage);scene.add(staticGroup);terrain=Coastline.scenery(stage);scene.add(terrain.object);scene.background=new T.Color(terrain.palette.sky);scene.fog=new T.FogExp2(terrain.palette.sky,.026);
  document.getElementById('numbers').replaceChildren();stock=stage.paths.map((_,id)=>{const t=RollingStock.create(id);if(stage.paths.length>1){const label=document.createElement('span');label.textContent=id+1;label.className='num n'+id;document.getElementById('numbers').append(label);t.badge=label;}t.tender=RailwayWorks.tender(id);t.root.name='locomotive-'+(id+1);t.tender.root.name='tender-'+(id+1);t.wheelGeo.forEach((a,j)=>a.name='wheel-main-'+id+'-'+j);t.tender.wheels.forEach((a,j)=>a.name='wheel-tender-'+id+'-'+j);scene.add(t.root,t.tender.root,...t.tender.wheels,...t.wheelGeo);return t});active=index;framing=frameExtent();oldKey='';w=0;focus=false;document.getElementById('inspect').setAttribute('aria-pressed','false');
 }
 function frameExtent(){
  const view=V(6.2,7.86,9.25).normalize(),right=V(view.z,0,-view.x).normalize(),up=view.clone().cross(right).normalize(),pts=[];
  for(const [k,tile]of stage.network){const [x,y]=k.split(',').map(Number);for(const a of tile.arms)pts.push(V(x-2+delta[a][0]*.48,.18,y-2.5+delta[a][1]*.48))}
  for(let i=0;i<stage.paths.length;i++){const route=stage.paths[i],a=direction(route[0],route[1]),d=delta[a];pts.push(V(route[0][0]-2-d[0]*.86,.27,route[0][1]-2.5-d[1]*.86),yard(i,1));}
  const gx=stage.goal[0]-2,gz=stage.goal[1]-2.5,side=stage.paths.length>1?1.03:.76;for(const xx of [-.43,.43])for(const zz of [-.65,.65])pts.push(V(gx-side+xx,.91,gz-.49+zz));
  const xs=pts.map(v=>v.dot(right)),ys=pts.map(v=>v.dot(up)),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  return {center:right.clone().multiplyScalar((minX+maxX)*.5).addScaledVector(up,(minY+maxY)*.5),spanX:Math.max(index===0?3.75:5.4,maxX-minX+.56),spanY:maxY-minY+.73};
 }
 function camera(){
  const canvas=gl.domElement,W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
  const relative=W/H;const span=Math.max(framing.spanX/relative,framing.spanY)*(focus?.76:1);
  if(w!==W||h!==H||cam.top!==span/2){w=W;h=H;cam.left=-span*relative/2;cam.right=span*relative/2;cam.top=span/2;cam.bottom=-span/2;cam.updateProjectionMatrix();gl.setSize(w,h,false)}
  const target=framing.center.clone();if(focus&&trains.length){const p=pathAt(trains.find(t=>!t.done)||trains.at(-1),0);target.x=target.x*.28+p.x*.72;target.z=target.z*.28+p.z*.72;}
  if(!motion||!focus)camAim.copy(target);else camAim.lerp(target,.09);
  cam.position.copy(camAim).add(V(6.20,7.86,9.25));cam.lookAt(camAim);cam.updateMatrixWorld();basis=(w/(cam.right-cam.left));
 }
 function project(x,y){const v=V(x-2,headY,y-2.5).project(cam);return[(v.x*.5+.5)*w,(-v.y*.5+.5)*h]}
 function rollAxle(axle,point,radius){
  const state=axle.userData;const travel=state.prior?point.distanceTo(state.prior):0;
  if(phase==='planning'||travel>.2)state.turn=0;
  else state.turn=(state.turn||0)+travel/radius;
  if(!state.prior)state.prior=point.clone();else state.prior.copy(point);
  axle.children[0].rotation.x=state.turn;return state.turn;
 }
 function updateUnits(){
  for(let id=0;id<stock.length;id++){
   const stockItem=stock[id],route=stage.paths[id],d=direction(route[0],route[1]),t=trains[id]||{id,cell:route[0],entry:(d+2)%4,exit:d,pos:.5};
   const rear=pathAt(t,-.163),front=pathAt(t,.163),mid=front.clone().add(rear).multiplyScalar(.5);stockItem.root.position.set(mid.x,headY,mid.z);stockItem.root.rotation.y=Math.atan2(front.x-rear.x,front.z-rear.z);
   for(let k=0;k<2;k++){const at=k?.163:-.163,pt=k?front:rear,lo=pathAt(t,at-.003),hi=pathAt(t,at+.003),wh=stockItem.wheelGeo[k];wh.position.set(pt.x,headY+.081,pt.z);wh.rotation.y=Math.atan2(hi.x-lo.x,hi.z-lo.z);rollAxle(wh,pt,.081);}
   const tBack=pathAt(t,-.64),tFront=pathAt(t,-.43),tMid=tFront.clone().add(tBack).multiplyScalar(.5);stockItem.tender.root.position.set(tMid.x,headY,tMid.z);stockItem.tender.root.rotation.y=Math.atan2(tFront.x-tBack.x,tFront.z-tBack.z);
   for(let axle=0;axle<2;axle++){const q=axle?-.43:-.64,low=pathAt(t,q-.004),high=pathAt(t,q+.004),pos=axle?tFront:tBack,unit=stockItem.tender.wheels[axle];unit.position.set(pos.x,headY+.059,pos.z);unit.rotation.y=Math.atan2(high.x-low.x,high.z-low.z);rollAxle(unit,pos,.059)}
   if(stockItem.badge){const v=V(mid.x,headY+.54,mid.z).project(cam);stockItem.badge.style.transform='translate('+Math.round((v.x*.5+.5)*w-8)+'px,'+Math.round((-.5*v.y+.5)*h-8)+'px)'}
   const crank=stockItem.wheelGeo[1].userData.turn||0;stockItem.rods.position.z=Math.sin(crank)*.012;stockItem.rods.position.y=Math.cos(crank)*.009;
  }
 }
 function draw(){const replaced=active!==index;if(replaced)setup();camera();const design=[...layout].map(([k,p])=>k+p.type+p.rot).join(';')+'|'+(marker||'')+'|'+[hoverCell,tool,phase==='failed'];
  if(design!==oldKey){rebuild();oldKey=design}
  const elapsed=Math.max(0,clockTime-lastTime);lastTime=clockTime;if(phase==='running')motion+=elapsed;terrain.water.uniforms.time.value=reduced.matches?0:clockTime;updateUnits();effects.update(elapsed,stock,phase,reduced.matches);reflect(cam,camAim,terrain.water,terrain.sea,replaced);gl.render(scene,cam);
 }
 const inspect=document.getElementById('inspect');inspect.onclick=()=>{focus=!focus;inspect.setAttribute('aria-pressed',String(focus));inspect.textContent=focus?'− 全景':'＋ 近看';};
 return {draw,project,arrivalDuration:()=>yardLength()*.88,get tile(){return basis},gl,cam,headY,gauge};
})();
