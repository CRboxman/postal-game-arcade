'use strict';
const RailwayAir=(()=>{
 const {T,V,M,box,cyl,ell,group,bake,rng}=Foundry;
 // The stack and the cylinder drain cocks emit into world space. Normal chuffs are
 // clocked by wheel travel; the final pressure release waits for the vehicle to settle.
 const steamGeometry=new T.PlaneGeometry(1,1);
 const vert=`uniform vec2 span;uniform float twist;varying vec2 st;
 void main(){st=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);float c=cos(twist),s=sin(twist);mv.xy+=mat2(c,-s,s,c)*(position.xy*span);gl_Position=projectionMatrix*mv;}`;
 const frag=`varying vec2 st;uniform float age,seed,intensity,valve;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float softSteam(vec2 p){float n=noise(p*3.+seed+vec2(age*.43,-age*.30))*.60+noise(p*7.-seed+age*.42)*.28+noise(p*17.+seed)*.12;return .49+.62*(n-.46)-length(p*vec2(.97,1.04));}
 void main(){vec2 p=(st-.5)*1.23;float d=softSteam(p);float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));float coverage=smoothstep(-.067,.071,d)*smoothstep(.012,.16,edge)*(1.-smoothstep(.47,.60,length(p)));if(coverage<.014)discard;float light=clamp(.40+(d-softSteam(p+vec2(-.056,.067)))*4.2+.18*(st.y-st.x),0.,1.);vec3 warm=mix(vec3(.34,.36,.34),vec3(.98,.93,.73),light);vec3 cool=mix(vec3(.61,.72,.71),vec3(1.,.97,.83),light);vec3 color=mix(warm,cool,valve);float rim=coverage*(1.-smoothstep(.005,.14,d));color+=vec3(.13,.10,.052)*rim;float alpha=coverage*intensity*(1.-smoothstep(.31,1.,age));gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 function effects(scene,stage){
  const parent=new T.Group();parent.name='pressure-exhaust';scene.add(parent);const puffs=[],random=rng(37),engines=[];
  for(let k=0;k<38;k++){
   const uniforms={span:{value:new T.Vector2(.1,.1)},twist:{value:0},age:{value:1},seed:{value:k*1.71},intensity:{value:.68},valve:{value:0}};
   const material=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,uniforms,side:T.DoubleSide});
   const p=new T.Mesh(steamGeometry,material);p.frustumCulled=false;p.visible=false;parent.add(p);puffs.push({p,uniforms,age:9});
  }
  const mast=group(parent,stage.goal[0]-2-.35,0,stage.goal[1]-2.5+.62);cyl(mast,0,.02,0,.083,.11,.075,M.masonry,13);cyl(mast,0,.276,0,.018,.028,.52,M.cream,12);cyl(mast,0,.471,0,.022,.022,.086,M.metal,12);const arm=group(mast,0,.55,0);box(arm,.084,0,0,.218,.044,.024,M.red);box(arm,.152,0,.014,.031,.04,.007,M.chalk);ell(mast,0,.547,.023,.028,.028,.023,M.brass);
  let ptr=0,prior='planning';
  function release(root,kind,side,strength=1){const a=puffs[ptr++%puffs.length],drain=kind!=='stack',burst=kind==='launch';a.age=0;a.life=drain?.75+random()*.16:1.29+random()*.24;a.kind=kind;a.power=strength;a.p.visible=true;
   a.p.name=kind+'-pressure';a.p.position.set(drain?side*.153:0,drain?.139:.532,drain?.165:.184).applyMatrix4(root.matrixWorld);
   a.velocity=drain?V(side*(.62+random()*.24),.14+random()*.10,burst?.13:-.08).applyQuaternion(root.quaternion):V(-.13-random()*.12,.38+random()*.12,.14+random()*.11);
   a.spin=(random()-.5)*.72;a.rotation=(random()-.5)*1.10;a.uniforms.valve.value=drain?.97:.16;a.uniforms.intensity.value=(drain?.77:.77)*strength;a.uniforms.seed.value=random()*70;
  }
  function valvePair(root,kind,strength){for(const side of [-1,1]){release(root,kind,side,strength);release(root,kind,side,strength*.62)}}
  return {object:parent,dispose(){scene.remove(parent);for(const puff of puffs)puff.p.material.dispose()},update(dt,stock,phase,reduced){
   const running=phase==='running',paused=phase==='paused';
   stock.forEach((item,id)=>{const root=item.root;root.updateMatrixWorld();
    const state=engines[id]||(engines[id]={last:root.position.clone(),distance:0,hasMoved:false,stopped:false,frames:0});const travel=root.position.distanceTo(state.last);state.last.copy(root.position);
    if(phase==='planning'){state.hasMoved=false;state.stopped=false;state.distance=0;}
    if(!reduced&&!paused){
     if(running&&prior==='planning'){valvePair(root,'launch',1);release(root,'stack',0,1);state.distance=0;state.stopped=false;}
     if(travel>.0008&&prior!=='planning'&&(running||phase==='won')){state.hasMoved=true;state.frames=0;state.distance+=travel;if(state.distance>=.245){state.distance%=.245;release(root,'stack',0,1)}}
     else if(state.hasMoved&&phase!=='planning')state.frames+=dt;
     const stoppedOnRail=phase==='failed'&&prior!=='failed',berthed=!!trains[id]?.settled;
     if(!state.stopped&&(stoppedOnRail||berthed)){valvePair(root,'brake',.97);state.stopped=true;}
    }
   });
   for(const a of puffs){if(!paused)a.age+=dt;if(reduced||a.age>=a.life||!a.p.visible){a.p.visible=false;continue}
    const t=a.age/a.life,drain=a.kind!=='stack';if(!paused){a.p.position.addScaledVector(a.velocity,dt);a.velocity.x+=dt*(drain?-.13:-.19);a.velocity.y+=dt*(drain?.15:.055);a.rotation+=a.spin*dt;}
    const size=(drain?.105:.132)+(drain?.36:.55)*Math.pow(t,.73);a.uniforms.span.value.set(size*(drain?1.37:1.03),size*(drain?.72:1.09));a.uniforms.age.value=t;a.uniforms.twist.value=a.rotation;
   }
   const dest=running?-.74:.04;arm.rotation.z+=reduced?dest-arm.rotation.z:(dest-arm.rotation.z)*Math.min(1,dt*5);prior=phase;
  }};
 }
 function reflector(gl,scene){
  const cam=new T.OrthographicCamera(),matrix=new T.Matrix4(),rt=new T.WebGLRenderTarget(256,384,{depthBuffer:true});let frame=0,ready=false;
  const worldY=-.75,bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  return function(main,aim,water,waterMesh,force){if(!waterMesh||(!force&&ready&&++frame%5))return;ready=true;
   cam.left=main.left;cam.right=main.right;cam.top=main.top;cam.bottom=main.bottom;cam.near=main.near;cam.far=main.far;cam.updateProjectionMatrix();cam.position.copy(main.position);cam.position.y=2*worldY-cam.position.y;cam.up.set(0,-1,0);cam.lookAt(aim.x,2*worldY-aim.y,aim.z);cam.updateMatrixWorld();
   matrix.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);water.uniforms.reflectionMat.value.copy(matrix);water.uniforms.reflection.value=rt.texture;water.uniforms.hasReflection.value=1;
   const previous=gl.getRenderTarget(),auto=gl.shadowMap.autoUpdate;gl.shadowMap.autoUpdate=false;waterMesh.visible=false;gl.setRenderTarget(rt);gl.clear();gl.render(scene,cam);gl.setRenderTarget(previous);waterMesh.visible=true;gl.shadowMap.autoUpdate=auto;
  }
 }
 return {effects,reflector};
})();
