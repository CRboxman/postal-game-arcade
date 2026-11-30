'use strict';
// Repeated castings and track furniture are baked into one draw call per material.
const Foundry = (() => {
 const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const loader=new T.TextureLoader(), textures={};
 for(const [name,uri] of Object.entries(RAIL_SCANS)){
  const t=loader.load(uri);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  if(name.endsWith('c')||name==='twig')t.colorSpace=T.SRGBColorSpace;textures[name]=t;
 }
 const M={},cache=new Map();
 function mat(name,color,opts={}){return M[name]||(M[name]=new T.MeshStandardMaterial({name,color,roughness:.76,...opts}));}
 function scan(name,color,rough=.87,scale=.36){return mat(name,color,{map:textures[name+'c'],normalMap:textures[name+'n'],normalScale:new T.Vector2(scale,scale),roughness:rough})}
 scan('cliff',0xb4ba94);scan('meadow',0xc3bb91);scan('oak',0xa07c53,.87,.35);scan('ballast',0x878077);scan('masonry',0xd5c9a6,.8,.45);
 mat('rail',0x999b98,{roughness:.32,metalness:.77});mat('railside',0x694a32,{roughness:.79,metalness:.32});mat('metal',0x263337,{roughness:.40,metalness:.63});mat('brass',0xe6b55c,{roughness:.28,metalness:.66});mat('rim',0xa7a69b,{roughness:.31,metalness:.7});mat('amber',0xffd783,{emissive:0xffad35,emissiveIntensity:.65});mat('glass',0x83abb0,{roughness:.19,metalness:.44});mat('nightglass',0x416069,{roughness:.23,metalness:.4});mat('roof',0x375453,{roughness:.52,metalness:.27});mat('cream',0xe9d4a0);mat('ebony',0x252821);mat('chalk',0xe3dfc6);mat('terra',0xb55334,{roughness:.82});mat('brick',0xb17855);mat('honey',0xcb9560);mat('red',0x8b332b,{roughness:.47,metalness:.24});mat('blue',0x3d6874,{roughness:.49,metalness:.28});mat('green',0x37594c,{roughness:.45,metalness:.25});
 function geometry(k,make){if(!cache.has(k))cache.set(k,make());return cache.get(k)}
 const unitBox=geometry('box',()=>new T.BoxGeometry(1,1,1));
 function mesh(parent,geometry,material,x=0,y=0,z=0){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 function box(p,x,y,z,w,h,d,m){const o=mesh(p,unitBox,m,x,y,z);o.scale.set(w,h,d);return o}
 function cyl(p,x,y,z,r1,r2,h,m,n=16){return mesh(p,geometry('c'+[r1,r2,h,n],()=>new T.CylinderGeometry(r1,r2,h,n)),m,x,y,z)}
 function ell(p,x,y,z,rx,ry,rz,m){const o=mesh(p,geometry('ball',()=>new T.SphereGeometry(1,16,9)),m,x,y,z);o.scale.set(rx,ry,rz);return o}
 function rod(p,a,b,r,m,segments=7){const dir=b.clone().sub(a),mid=a.clone().add(b).multiplyScalar(.5),o=cyl(p,mid.x,mid.y,mid.z,r,r,dir.length(),m,segments);o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return o}
 function lathe(p,points,m,x=0,y=0,z=0,n=32){const geom=new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n);return mesh(p,geom,m,x,y,z)}
 function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
 function makeGeo(pos,uv,idx,colors){const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(pos,3));ge.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(colors)ge.setAttribute('color',new T.Float32BufferAttribute(colors,3));ge.setIndex(idx);ge.computeVertexNormals();return ge}
 function bake(src){const out=new T.Group(),sets=new Map();src.updateMatrixWorld(true);const inv=src.matrixWorld.clone().invert();
  src.traverse(o=>{if(!o.isMesh)return;const g=o.geometry;if(Array.isArray(o.material))return;const a=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv'),c=g.getAttribute('color');if(!n)return;
   const set=sets.get(o.material)||{p:[],n:[],u:[],i:[],c:[]};sets.set(o.material,set);const off=set.p.length/3,world=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(world),v=V();
   for(let j=0;j<a.count;j++){v.fromBufferAttribute(a,j).applyMatrix4(world);set.p.push(v.x,v.y,v.z);v.fromBufferAttribute(n,j).applyMatrix3(nm).normalize();set.n.push(v.x,v.y,v.z);set.u.push(u?u.getX(j):0,u?u.getY(j):0);if(c)set.c.push(c.getX(j),c.getY(j),c.getZ(j))}
   const ix=g.index;for(let j=0;j<(ix?ix.count:a.count);j++)set.i.push(off+(ix?ix.getX(j):j));
  });
  for(const [m,s]of sets){const g=new T.BufferGeometry();for(const [k,list,size]of [['position',s.p,3],['normal',s.n,3],['uv',s.u,2],['color',s.c,3]])if(list.length)g.setAttribute(k,new T.Float32BufferAttribute(list,size));g.setIndex(s.i);g.computeBoundingSphere();g.userData.bakedRailMesh=true;mesh(out,g,m);}
  return out;
 }
 function sign(p,label,x,y,z,w,h,bg,fg,face='front'){
  const cv=document.createElement('canvas');cv.width=256;cv.height=128;const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,256,128);c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(7,7,242,114);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold '+(label.length>4?35:65)+'px Georgia,"PingFang SC",serif';c.fillText(label,128,67,225);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;const m=new T.MeshStandardMaterial({map:tx,roughness:.65,side:T.DoubleSide});m.userData.paintedSign=true;const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);if(face==='up')o.rotation.x=-Math.PI/2;return o;
 }
 function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
 return {T,V,M,textures,mat,mesh,box,cyl,ell,rod,lathe,group,makeGeo,bake,sign,rng};
})();
