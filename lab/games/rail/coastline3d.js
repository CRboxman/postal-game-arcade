'use strict';
const Coastline=(()=>{
 const {T,V,M,textures,mat,mesh,box,cyl,ell,rod,group,bake,makeGeo,rng}=Foundry;
 const twig=mat('needles',0xe5eab8,{map:textures.twig,alphaTest:.43,side:T.DoubleSide,roughness:1,emissive:0x202918,emissiveIntensity:.25});
 const freestone=mat('archStone',0xa59a79,{map:textures.masonryc,normalMap:textures.masonryn,roughness:.86});
 const gravel=mat('gravelpath',0xc0aa83,{map:textures.ballastc,roughness:1});
 const stagePalettes=[{sky:0xc9cbc1,water:0x437b7e,far:0x859884},{sky:0xe6c6a4,water:0x5c8584,far:0xc49c7e},{sky:0xc8d3d3,water:0x4e7881,far:0x8d9b88}];
 const seedNoise=(x,z)=>Math.sin(x*7.31+z*3.64)*.50+Math.sin(x*13.9-z*6.4)*.23+Math.sin(x*21.4+z*12.6)*.09;
 const channel=(x,palette)=>-.13+Math.sin(x*.99+palette*.45)*.18+x*.095;
 function terrainFunction(stage){
  const tiles=[...stage.network.keys()].map(k=>k.split(',').map(Number)).map(([x,y])=>[x-2,y-2.5]);
  const gx=stage.goal[0]-2,gz=stage.goal[1]-2.5;for(let j=0;j<8;j++){for(const dx of [-.53,0,.53,-.95])tiles.push([gx+dx,gz-j*.245]);}
  const shore=(x,z)=>Math.abs(z-channel(x,stage.palette));
  return (x,z)=>{
   const d=shore(x,z), edge=(d-.54)/.34;
   if(edge<1)return -1.02+1.02*Math.max(0,Math.min(1,edge))**.73+.025*Math.sin(x*14+z*5);
   let near=2;for(const [tx,tz]of tiles)near=Math.min(near,Math.hypot(tx-x,tz-z));
   const shell=Math.min(1,Math.max(0,(near-.52)/.58)),banks=Math.min(1,(d-.6)*1.8);
   const shoulder=Math.max(0,Math.abs(x)-1.60),ridge=Math.max(0,-z-2.45);
   let lift=.07+.21*Math.sin(x*2+z*1.13)+.12*Math.cos(z*3.1+x*.52)+shoulder*.25+ridge*.36;
   lift+=Math.max(0,-x-1)*Math.max(0,-z-1)*.12;
   return Math.max(0,lift)*shell*banks+.018*shell*seedNoise(x,z);
  }
 }
 function ground(stage,height){
  const n=155,m=162,pos=[],uv=[],idx=[],colors=[],c=new T.Color();
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const x=-7.4+i*14.8/n,z=-7.65+j*15.25/m,y=height(x,z);pos.push(x,y-.035,z);uv.push(x*.70,z*.70);const wet=Math.abs(z-channel(x,stage.palette)),vary=.96+.07*seedNoise(x,z);
   c.set(wet<.84?0xaba88f:stage.palette===1?0xbcaa88:stage.palette===2?0xaab79f:0xabb882);c.multiplyScalar(vary);colors.push(c.r,c.g,c.b);
   if(i&&j){const a=j*(n+1)+i;idx.push(a-n-2,a-1,a,a-n-2,a,a-n-1)}}
  const material=mat('moor'+stage.palette,0xffffff,{map:textures.meadowc,normalMap:textures.meadown,normalScale:new T.Vector2(.3,.3),vertexColors:true});
  return mesh(new T.Group(),makeGeo(pos,uv,idx,colors),material);
 }
 function rock(seed){const ge=new T.IcosahedronGeometry(1,2),p=ge.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const s=1+.15*Math.sin(v.x*5+v.z*3+seed)+.075*Math.cos(v.y*8+v.x*3-seed);v.multiplyScalar(s);v.y=v.y>0?v.y*.71:v.y*.58;p.setXYZ(i,v.x,v.y,v.z)}ge.computeVertexNormals();return ge}
 const stones=Array.from({length:4},(_,i)=>rock(i));
 function cedar(parent,x,z,height,y,rand){
  const p=group(parent,x,y,z);cyl(p,0,height*.41,0,height*.017,height*.042,height*.81,M.oak,7);
  // Each crown is built from real photographed pine-needle sprays; opacity silhouettes the tips.
  const pos=[],uv=[],idx=[];let n=0;const tiers=7;
  for(let j=0;j<tiers;j++){const h=(.23+j*.103)*height,r=(.31*(1-j/8)+.02)*height;
   for(let k=0;k<7;k++){const a=k*2.399+j*.79+rand()*.3,dx=Math.cos(a),dz=Math.sin(a),w=r*(.31+rand()*.16),len=r*(.82+rand()*.26);
    const t=V(dx*len*.045,h+.10*height,dz*len*.045),e=V(dx*len,h-.055*height,dz*len),l=V(-dz*w,0,dx*w);
    const p0=t.clone().sub(l.clone().multiplyScalar(.44)),p1=t.clone().add(l.clone().multiplyScalar(.44)),p2=e.clone().add(l),p3=e.clone().sub(l);
    for(const q of [p0,p1,p2,p3])pos.push(q.x,q.y,q.z);uv.push(0,0,1,0,1,1,0,1);idx.push(n,n+1,n+2,n,n+2,n+3);n+=4;
   }}
  mesh(p,makeGeo(pos,uv,idx),twig);
 }
 function arch(p,start,end,stage){
  const dx=end[0]-start[0],dz=end[1]-start[1],len=Math.hypot(dx,dz),bridge=group(p,(start[0]+end[0])/2,0,(start[1]+end[1])/2);
  bridge.rotation.y=Math.atan2(-dz,dx);const half=len/2,r=half*.74,leg=-.99,spring=-.88,cap=-.112,depth=.47;
  const section=new T.Shape();section.moveTo(-half,cap);section.lineTo(half,cap);section.lineTo(half,leg);section.lineTo(r,leg);section.lineTo(r,spring);
  for(let i=1;i<=26;i++){const a=Math.PI*i/26;section.lineTo(Math.cos(a)*r,spring+Math.sin(a)*.607)}
  section.lineTo(-r,leg);section.lineTo(-half,leg);section.closePath();
  const geo=new T.ExtrudeGeometry(section,{depth,bevelEnabled:true,bevelSegments:1,bevelThickness:.009,bevelSize:.008,curveSegments:26});mesh(bridge,geo,M.masonry,0,0,-depth/2);
  // Individual arch stones follow the intrados; the opening is geometry through both sidewalls.
  for(const side of [-1,1])for(let i=0;i<17;i++){const a=(i+.5)*Math.PI/17,xx=Math.cos(a)*r,yy=spring+Math.sin(a)*.607;const o=box(bridge,xx,yy+.018,side*(depth*.5+.015),.118,.076,.045,i%3?freestone:M.masonry);o.rotation.z=Math.atan2(.607*Math.cos(a),-r*Math.sin(a))}
  box(bridge,0,-.066,0,len+.10,.105,.50,M.masonry);for(const side of [-1,1]){box(bridge,0,-.052,side*.198,len+.12,.05,.11,freestone);for(let i=0;i<5;i++){const x=-half+i*len/4;box(bridge,x,-.008,side*.254,.045,.181,.038,M.metal)}rod(bridge,V(-half,.081,side*.254),V(half,.081,side*.254),.012,M.metal)}
 }
 function bridgeSpans(stage){
  const out=[],seen=new Set();for(const route of [...stage.paths,...(contractData[index][4]||[]).map(pathOf)])for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],x=a[0]-2,z=a[1]-2.5,X=b[0]-2,Z=b[1]-2.5;if(x!==X)continue;const mid=channel(x,stage.palette);
   if(Math.min(z,Z)<=mid&&Math.max(z,Z)>=mid&&!seen.has(x)){seen.add(x);out.push([[x,mid-1.00],[x,mid+1.00]])}}
  return out;
 }
 function wharf(p,x,z){
  for(let i=0;i<13;i++)box(p,x,-.18,z+i*.07,.47,.035,.061,M.oak);
  for(const dx of [-.182,.182])for(const dz of [0,.42,.86]){cyl(p,x+dx,-.52,z+dz,.037,.029,.87,M.oak);cyl(p,x+dx,-.098,z+dz,.042,.042,.023,M.rim)}
  const skiff=group(p,x+.36,-.75,z+.36);skiff.rotation.y=.17;
  const geom=new T.SphereGeometry(1,22,8,0,Math.PI*2,Math.PI/2,Math.PI/2);const hull=mesh(skiff,geom,M.red);hull.scale.set(.117,.102,.32);ell(skiff,0,.001,0,.117,.012,.32,M.cream);ell(skiff,0,.014,0,.088,.012,.262,M.oak);
  for(const dz of [-.10,.092])box(skiff,0,.026,dz,.173,.019,.038,M.honey);
 }
 function scenery(stage){
  const out=new T.Group(),body=new T.Group(),random=rng(422+index*17),height=terrainFunction(stage);out.add(ground(stage,height));const routes=[...stage.network.keys()].map(s=>s.split(',').map(Number)),clear=(x,z)=>routes.every(([i,j])=>Math.hypot(i-2-x,j-2.5-z)>.80);
  for(let i=0;i<66;i++){const x=random()*9-4.5,z=channel(x,stage.palette)+(random()>.50?1:-1)*(.46+random()*.39);if(!clear(x,z))continue;const m=mesh(body,stones[i%4],M.cliff,x,height(x,z)-.12,z),s=.10+random()*.33;m.scale.set(s*1.4,s*.71,s);m.rotation.y=random()*6.28;}
  for(let i=0;i<96;i++){const x=random()*8.4-4.2,z=random()*8.3-4.6;if(!clear(x,z)||Math.abs(z-channel(x,stage.palette))<.86||x>-.05&&z<-1.68&&x<2||Math.sin(x*3.04+z*.91)<-.45)continue;
   const h=.30+random()*.82;cedar(body,x,z,h,height(x,z)-.024,random)}
  for(const [a,b]of bridgeSpans(stage))arch(body,a,b,stage);
  wharf(body,-1.48,channel(-1.48,stage.palette)-.44);body.add(RailwayWorks.landmarks(stage,height));
  const water=new T.ShaderMaterial({uniforms:{time:{value:0},reflectionMat:{value:new T.Matrix4()},reflection:{value:null},hasReflection:{value:0},region:{value:stage.palette},tint:{value:new T.Color(stagePalettes[stage.palette].water)},sky:{value:new T.Color(stagePalettes[stage.palette].sky)}},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`uniform float time,region,hasReflection;uniform mat4 reflectionMat;uniform sampler2D reflection;uniform vec3 tint,sky;varying vec3 w;void main(){vec2 p=w.xz;float shore=abs(p.y-(-.13+sin(p.x*.99+region*.45)*.18+p.x*.095));float rip=sin(p.y*39.+p.x*3.2+time*.9+sin(p.x*9.1-time*.35)*1.9)*.54+sin(p.y*56.-p.x*11.+time*.58)*.31+sin(p.y*87.+p.x*15.-time*.32)*.15;float g=.5+.5*sin(p.x*1.9+p.y*2.8+sin(p.y*7.)*.42);float glint=pow(max(0.,rip),6.);vec3 deep=vec3(.021,.093,.100);vec3 shallow=vec3(.16,.31,.26);vec3 c=mix(deep,shallow,.32*g+.37*smoothstep(.18,.62,shore));c+=(rip*.033+glint*.11)*vec3(.83,1.,.82);vec4 samplePt=reflectionMat*vec4(w,1.);vec2 ru=samplePt.xy/samplePt.w+vec2(rip*.0037,sin(p.x*12.+p.y*8.+time*.3)*.0019);vec3 reflected=texture2D(reflection,ru).rgb;c=mix(c,reflected,.39*hasReflection);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
  const sea=mesh(out,new T.PlaneGeometry(18,18),water,0,-.75,0);sea.rotation.x=-Math.PI/2;sea.castShadow=false;out.add(bake(body));return {object:out,water,sea,height,bridges:bridgeSpans(stage),palette:stagePalettes[stage.palette]};
 }
 return {scenery,channel};
})();
