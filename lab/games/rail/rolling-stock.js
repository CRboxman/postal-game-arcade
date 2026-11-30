'use strict';
const RollingStock=(()=>{
 const {T,V,M,mat,mesh,box,cyl,ell,rod,lathe,group,bake,sign}=Foundry;
 const bodyPaint=[M.red,M.blue,M.green];
 function metalBand(g,x,y,z,r,tube,m,axis){const ring=mesh(g,new T.TorusGeometry(r,tube,7,30),m,x,y,z);if(axis==='wheel')ring.rotation.y=Math.PI/2;return ring;}
 function coachRoof(p,x,y,z,w,h,d,m){
  const pts=[],uv=[],idx=[];for(let j=0;j<2;j++)for(let i=0;i<=12;i++){const t=i/12,px=(t-.5)*w,py=h*Math.sin(Math.PI*t);pts.push(px,py,(j-.5)*d);uv.push(t,j);if(i&&j){const a=13+i;idx.push(a-14,a-1,a,a-14,a,a-13)}}const top=mesh(p,Foundry.makeGeo(pts,uv,idx),m,x,y,z);top.material.side=T.DoubleSide;return top;
 }
 function create(id){
  const root=new T.Group(),p=new T.Group(),paint=bodyPaint[id],wheelGeo=[];
  // +Z is forward. Boiler belly is a turned profile, chimney is a second foundry casting.
  box(p,0,.143,0,.332,.073,.728,M.metal);box(p,0,.173,-.01,.370,.026,.67,paint);
  const boiler=lathe(p,[[0,0],[.101,0],[.113,.018],[.118,.037],[.118,.311],[.109,.336],[.088,.356],[.012,.367]],paint,0,.294,-.092,40);boiler.rotation.x=Math.PI/2;
  for(const z of [-.045,.055,.155,.236])metalBand(p,0,.294,z,.117,.006,z===.236?M.brass:M.metal);
  const door=cyl(p,0,.294,.273,.103,.102,.015,M.metal,32);door.rotation.x=Math.PI/2;
  metalBand(p,0,.294,.284,.088,.006,M.rim);rod(p,V(-.052,.294,.292),V(.052,.294,.292),.006,M.brass);
  lathe(p,[[.032,0],[.045,.011],[.030,.021],[.024,.086],[.038,.104],[.045,.112],[.043,.126],[.025,.126]],M.metal,0,.383,.184,32);
  lathe(p,[[.048,0],[.039,.012],[.034,.046],[.026,.059],[.007,.065]],M.brass,0,.401,.011,26);
  for(const x of [-.161,.161]){
   box(p,x,.296,-.210,.021,.221,.224,paint);
   box(p,x*1.075,.344,-.205,.008,.087,.121,M.nightglass);
   for(const z of [-.286,-.231,-.14])box(p,x*1.107,.345,z,.009,.091,.009,M.brass);
   box(p,x*1.097,.287,-.210,.008,.011,.150,M.brass);
   rod(p,V(x,.272,.224),V(x,.272,-.101),.006,M.brass);
   for(const z of [-.079,.126])rod(p,V(x*.78,.263,z),V(x,.269,z),.007,M.brass);
   box(p,x*1.07,.138,-.28,.050,.015,.096,M.metal);
   for(let i=0;i<5;i++)ell(p,x*1.09,.213,-.30+i*.045,.007,.007,.007,M.rim);
  }
  box(p,0,.278,-.318,.325,.18,.017,paint);box(p,0,.355,-.319,.20,.091,.019,M.glass);
  for(const z of [-.314,-.10])for(const x of [-.15,.15])box(p,x,.382,z,.031,.115,.025,paint);
  coachRoof(p,0,.416,-.213,.393,.044,.30,M.metal);
  sign(p,String(id+1),0,.468,-.217,.17,.142,'#17342d','#ffe5a2','up');
  box(p,0,.17,.354,.384,.047,.034,paint);
  for(const x of [-.127,.127]){const b=cyl(p,x,.174,.385,.026,.026,.026,M.metal);b.rotation.x=Math.PI/2;}
  const lamp=cyl(p,0,.413,.257,.037,.044,.045,M.brass);lamp.rotation.x=Math.PI/2;
  const lens=cyl(p,0,.413,.284,.030,.030,.005,M.amber);lens.rotation.x=Math.PI/2;
  const cab=bake(p);root.add(cab);
  // Wheelsets belong to the path, while the boiler spans the chord between them.
  for(let a=0;a<2;a++){
   const axleRoot=new T.Group(),casting=new T.Group();
   const axle=cyl(casting,0,0,0,.014,.014,.294,M.metal);axle.rotation.z=Math.PI/2;
   for(const side of [-1,1]){const x=side*.145,wheel=cyl(casting,x,0,0,.080,.080,.018,M.metal,24);wheel.rotation.z=Math.PI/2;metalBand(casting,x+side*.010,0,0,.074,.009,M.rim,'wheel');for(let j=0;j<8;j++){const a=j*Math.PI/4;rod(casting,V(x+side*.018,0,0),V(x+side*.018,.062*Math.sin(a),.062*Math.cos(a)),.0055,paint,5)}const hub=cyl(casting,x+side*.02,0,0,.025,.025,.013,M.brass);hub.rotation.z=Math.PI/2;}
   axleRoot.add(bake(casting));wheelGeo.push(axleRoot);
  }
  const rods=group(root);for(const side of [-1,1]){box(rods,side*.183,.084,0,.014,.016,.324,M.rim);for(const z of [-.156,.156])ell(rods,side*.19,.084,z,.012,.013,.013,M.brass)}
  return {root,wheelGeo,rods};
 }
 function station(stage){
  const p=new T.Group(),gx=stage.goal[0]-2,gz=stage.goal[1]-2.5;
  // Offset the concourse from the working gauge; its canopy reaches toward the train.
  const side=-1,home=group(p,gx+side*(stage.paths.length>1?1.03:.76),.02,gz-.49);
  box(home,0,.071,0,.81,.145,1.34,M.masonry);box(home,0,.158,0,.85,.037,1.38,M.cream);
  for(let i=0;i<9;i++)box(home,-side*.39,.181,-.50+i*.123,.055,.016,.089,M.chalk);
  const h=group(home,side*.09,.17,-.16);
  box(h,0,.245,0,.48,.49,.65,M.cream);for(let z=-.275;z<.30;z+=.145){box(h,-side*.245,.252,z,.016,.308,.096,M.nightglass);box(h,-side*.257,.254,z,.012,.014,.111,M.honey);box(h,-side*.257,.26,z,.012,.308,.011,M.honey)}
  for(const x of [-.235,.235])for(const z of [-.319,.319])box(h,x,.25,z,.038,.50,.032,M.honey);
  for(const x of [-.17,.17])box(h,x,.24,.332,.072,.197,.011,M.glass);
  box(h,0,.17,.336,.095,.34,.015,M.oak);for(let i=0;i<7;i++)box(h,0,i*.067+.01,.322,.49,.007,.016,M.honey);
  const roof=new T.Shape();roof.moveTo(-.313,0);roof.lineTo(0,.216);roof.lineTo(.313,0);roof.lineTo(.318,.026);roof.lineTo(0,.252);roof.lineTo(-.318,.026);roof.closePath();mesh(h,new T.ExtrudeGeometry(roof,{depth:.80,bevelEnabled:false}),M.roof,0,.475,-.4);
  for(let i=0;i<14;i++){const z=-.376+i*.057;rod(h,V(-.31,.505,z),V(0,.722,z),.008,M.metal);rod(h,V(0,.722,z),V(.31,.505,z),.008,M.metal)}
  box(h,.12,.71,-.15,.065,.35,.086,M.brick);box(h,.12,.892,-.15,.085,.025,.107,M.terra);
  for(const z of [-.49,.49]){box(home,-side*.29,.375,z,.026,.42,.026,M.green);rod(home,V(-side*.29,.47,z),V(-side*.13,.572,z),.012,M.honey)}
  const shade=box(home,-side*.24,.585,0,.36,.029,1.02,M.roof);shade.rotation.z=side*.10;
  sign(home,stage.chapter.split(' · ')[0],0,.306,.559,.44,.13,'#173d35','#ffe9bc');
  // One board with painted word and riveted lip serves as a scale reference.
  const stationLamp=group(home,-side*.31,.18,.42);cyl(stationLamp,0,.19,0,.012,.018,.38,M.metal);ell(stationLamp,0,.403,0,.035,.047,.035,M.amber);cyl(stationLamp,0,.454,0,.012,.045,.031,M.metal);
  return bake(p);
 }
 return {create,station,coachRoof};
})();
