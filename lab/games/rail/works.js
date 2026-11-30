'use strict';
const RailwayWorks=(()=>{
 const {T,V,M,mat,mesh,box,cyl,ell,rod,lathe,group,bake,sign}=Foundry;
 const salt=mat('saltwashed',0xe4dcc4,{roughness:.94});
 function tiledShed(p,x,y,z,scale=1){
  const b=group(p,x,y,z);b.scale.setScalar(scale);box(b,0,.205,0,.50,.39,.53,salt);
  for(let j=0;j<5;j++)for(const side of [-1,1])box(b,side*.251,j*.075+.06,0,.008,.009,.53,M.honey);
  const shape=new T.Shape();shape.moveTo(-.325,0);shape.lineTo(0,.19);shape.lineTo(.325,0);shape.lineTo(.325,.035);shape.lineTo(0,.223);shape.lineTo(-.325,.035);shape.closePath();
  mesh(b,new T.ExtrudeGeometry(shape,{depth:.66,bevelEnabled:false}),M.terra,0,.39,-.33);
  for(let j=0;j<12;j++){const at=-.31+j*.055;rod(b,V(-.314,.425,at),V(0,.61,at),.014,M.red,7);rod(b,V(0,.61,at),V(.314,.425,at),.014,M.red,7)}
  for(const x of [-.164,.164]){box(b,x,.222,.271,.087,.15,.011,M.green);box(b,x,.223,.28,.064,.113,.009,M.glass);box(b,x,.222,.287,.075,.012,.005,salt)}
  box(b,0,.135,.275,.096,.266,.019,M.oak);return b;
 }
 function lighthouse(p,x,y,z){
  const a=group(p,x,y,z);lathe(a,[[0,0],[.24,0],[.245,.045],[.21,.088],[.199,.20],[.165,.58],[.138,.98],[.152,1.02]],salt,0,0,0,40);
  lathe(a,[[.188,.32],[.178,.46]],M.red,0,0,0,40);
  for(let j=0;j<3;j++){let f=j*.235;const wnd=box(a,0,.22+f,.193-f*.066,.065,.105,.018,M.green);box(a,0,.22+f,.205-f*.065,.041,.078,.008,M.nightglass)}
  cyl(a,0,1.02,0,.192,.174,.045,M.metal,32);cyl(a,0,1.147,0,.114,.119,.185,M.glass,12);
  for(let k=0;k<10;k++){const an=k*Math.PI/5,dx=Math.cos(an),dz=Math.sin(an);cyl(a,dx*.120,1.15,dz*.120,.009,.009,.20,M.metal,6);cyl(a,dx*.176,1.084,dz*.176,.005,.006,.10,M.metal,6)}
  for(const rad of [.176,.121]){const t=mesh(a,new T.TorusGeometry(rad,.006,6,36),M.metal,0,1.12,0);t.rotation.x=Math.PI/2;}
  lathe(a,[[0,0],[.16,0],[.153,.02],[.087,.079],[.025,.124],[0,.134]],M.red,0,1.235,0);
  ell(a,0,1.15,0,.082,.08,.082,M.amber);cyl(a,0,1.415,0,.005,.009,.12,M.brass);
  const cabin=tiledShed(a,-.35,0,-.1,.79);cabin.rotation.y=-.13;
  return a;
 }
 function gantry(p,x,y,z,variant){
  const a=group(p,x,y,z);const metal=variant?M.oak:M.metal;
  for(const dx of [-.26,.26])for(const dz of [-.22,.22]){rod(a,V(dx,0,dz),V(dx*.66,.97,dz*.7),.033,metal);box(a,dx,.025,dz,.13,.075,.13,M.masonry)}
  for(const dx of [-.24,.24]){rod(a,V(dx*.72,.82,-.16),V(dx,.20,.20),.022,metal);rod(a,V(dx*.72,.82,.16),V(dx,.20,-.20),.022,metal)}
  box(a,0,.92,0,.54,.05,.38,M.oak);const winch=cyl(a,0,1.065,0,.136,.136,.26,M.red);winch.rotation.z=Math.PI/2;
  for(const xx of [-.146,.146]){const rim=mesh(a,new T.TorusGeometry(.14,.012,6,24),M.metal,xx,1.06,0);rim.rotation.y=Math.PI/2}
  rod(a,V(.02,1.16,0),V(.03,.53,.61),.008,M.ebony);box(a,.03,.44,.61,.17,.16,.15,M.metal);tiledShed(a,-.38,0,-.28,.9);
 }
 function windmill(p,x,y,z){
  const a=group(p,x,y,z);lathe(a,[[.29,0],[.275,.10],[.20,.77],[.19,.81]],salt,0,0,0,32);lathe(a,[[.235,0],[.242,.024],[.16,.134],[.03,.222],[0,.225]],M.terra,0,.81,0);
  box(a,0,.20,.247,.103,.29,.014,M.oak);box(a,0,.55,.218,.071,.115,.018,M.green);cyl(a,0,.774,.21,.060,.052,.075,M.metal).rotation.x=Math.PI/2;
  const hub=group(a,0,.79,.265);hub.rotation.z=.58;for(let n=0;n<4;n++){const b=group(hub);b.rotation.z=n*Math.PI/2;box(b,0,.28,0,.024,.59,.021,M.oak);box(b,.075,.33,.001,.145,.31,.010,M.cream);
   for(let q=0;q<6;q++)box(b,.073,.191+q*.055,.009,.142,.010,.012,M.honey);box(b,.143,.34,.01,.013,.34,.013,M.oak)}
  ell(hub,0,0,.027,.052,.052,.034,M.brass);
 }
 function landmarks(stage,height){
  const set=new T.Group(),p=stage.palette;
  if(p===0){const x=index===0?-1.43:1.66,z=index===0?-1.48:-1.45;(index===0?lighthouse:windmill)(set,x,height(x,z)-.01,z)}
  else if(p===1)gantry(set,1.70,height(1.7,-1.68),-1.68,false);
  else gantry(set,-1.65,height(-1.65,-1.63),-1.63,true);
  return set;
 }
 function tender(id){
  const a=new T.Group(),m=[M.red,M.blue,M.green][id];box(a,0,.126,0,.297,.061,.405,M.metal);box(a,0,.195,0,.292,.116,.35,m);
  for(const side of [-1,1]){const wall=box(a,side*.137,.264,0,.018,.077,.371,m);wall.rotation.z=-side*.10;box(a,side*.146,.303,0,.012,.009,.373,M.brass);box(a,side*.15,.218,0,.008,.012,.357,M.brass)}
  for(const z of [-.177,.177])box(a,0,.267,z,.289,.07,.017,m);
  const coal=mat('coal',0x252a27,{roughness:.58,metalness:.14,map:Foundry.textures.cliffc,normalMap:Foundry.textures.cliffn});const random=Foundry.rng(70+id);
  for(let j=0;j<32;j++){const X=(random()-.5)*.235,Z=(random()-.5)*.30;ell(a,X,.277+(1-Math.min(1,Math.hypot(X*5,Z*4)))*.025+random()*.012,Z,.032,.025,.027,coal)}
  const wheels=[0,1].map(()=>{const ax=new T.Group();for(const side of [-1,1]){const w=cyl(ax,side*.145,0,0,.059,.059,.016,M.metal,18);w.rotation.z=Math.PI/2;const r=mesh(ax,new T.TorusGeometry(.055,.007,5,18),M.rim,side*.153,0,0);r.rotation.y=Math.PI/2;}const mounting=new T.Group();mounting.add(bake(ax));return mounting});
  for(const z of [-.238,.242])box(a,0,.109,z,.030,.024,.12,M.metal);return {root:bake(a),wheels};
 }
 return {landmarks,tender};
})();
