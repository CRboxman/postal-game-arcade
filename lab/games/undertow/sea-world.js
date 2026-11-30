"use strict";

const UndertowWorld = (() => {
  const width = 400, height = 600;
  const zenith = .34, foreshortening = Math.cos(zenith);
  const seaThemes = [
    {floor:0x256577, shadow:0x0e4354, rock:0x264e57, sand:0x427882, flora:0x74b29c, haze:0x12445c, glow:0x5bbfd1},
    {floor:0x39445e, shadow:0x1d304c, rock:0x455368, sand:0x5f6c86, flora:0x639c9c, haze:0x172842, glow:0x7fafe4},
    {floor:0x50425b, shadow:0x39273f, rock:0x57434f, sand:0x836064, flora:0xcb9873, haze:0x281c33, glow:0xcb7f90}
  ];

  function random(seed) {
    const k=Math.sin(seed*12.98981+29.167)*43758.5453;
    return k-Math.floor(k);
  }
  function worldZ(y) { return (y-height/2)/foreshortening; }
  function point(x,y,elevation) { return new THREE.Vector3(x-width/2,elevation,worldZ(y)); }
  function place(object,x,y,elevation) {
    object.position.set(x-width/2,elevation,worldZ(y));
  }
  function material(color,settings={}) {
    return new THREE.MeshStandardMaterial({color,roughness:.67,metalness:.17,...settings});
  }
  function mesh(parent,geometry,surface,x=0,y=0,z=0) {
    const object=new THREE.Mesh(geometry,surface);
    object.position.set(x,y,z);parent.add(object);return object;
  }
  function box(parent,x,y,z,w,h,d,surface) {
    return mesh(parent,new THREE.BoxGeometry(w,h,d),surface,x,y,z);
  }
  function ring(parent,x,y,z,r,tube,surface,flat=false) {
    const object=mesh(parent,new THREE.TorusGeometry(r,tube,9,28),surface,x,y,z);
    if(flat)object.rotation.x=Math.PI/2;
    return object;
  }
  function tube(parent,coords,radius,surface) {
    const line=new THREE.CatmullRomCurve3(coords.map(v=>new THREE.Vector3(...v)));
    return mesh(parent,new THREE.TubeGeometry(line,(coords.length-1)*4,radius,6,false),surface);
  }

  function scratchTexture() {
    const edge=256,bytes=new Uint8Array(edge*edge*4);
    for(let y=0;y<edge;y++){
      const thread=Math.pow(random(790+y),4)*27;
      for(let x=0;x<edge;x++){
        const i=(y*edge+x)*4;
        const band=170+Math.sin(y*.32+1.3*Math.sin(x*.035))*16;
        const grain=band+random(i*.2)*34+thread;
        bytes[i]=bytes[i+1]=bytes[i+2]=grain;bytes[i+3]=255;
      }
    }
    const texture=new THREE.DataTexture(bytes,edge,edge);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
  }

  function capsule(profile,vertical) {
    const geometry=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),32);
    geometry.rotateX(Math.PI/2);
    geometry.scale(1,vertical,1);
    return geometry;
  }
  function chassis(parent,w,h,d,r,surface) {
    const x=-w/2,z=-d/2;
    const s=new THREE.Shape();
    s.moveTo(x+r,z);s.lineTo(x+w-r,z);s.quadraticCurveTo(x+w,z,x+w,z+r);
    s.lineTo(x+w,z+d-r);s.quadraticCurveTo(x+w,z+d,x+w-r,z+d);
    s.lineTo(x+r,z+d);s.quadraticCurveTo(x,z+d,x,z+d-r);
    s.lineTo(x,z+r);s.quadraticCurveTo(x,z,x+r,z);
    const geom=new THREE.ExtrudeGeometry(s,{depth:h-1.3,bevelEnabled:true,bevelThickness:.65,bevelSize:.65,bevelSegments:2,curveSegments:7,steps:1});
    geom.rotateX(Math.PI/2);geom.translate(0,(h-1.3)/2,0);
    return mesh(parent,geom,surface);
  }
  function dot(parent,x,y,z,r,surface) {
    return mesh(parent,new THREE.SphereGeometry(r,10,7),surface,x,y,z);
  }
  function modelMaterials() {
    const wear=scratchTexture();
    const paint=material(0xd6a461,{map:wear,bumpMap:wear,bumpScale:.12,roughness:.42,metalness:.20,emissive:0x74612c,emissiveIntensity:.15});
    const steel=material(0x73999c,{map:wear,bumpMap:wear,bumpScale:.16,roughness:.38,metalness:.32});
    const rubber=material(0x263c4b,{roughness:.81,metalness:.08});
    const ivory=material(0xffdfa8,{roughness:.48,metalness:.18,emissive:0xc29464,emissiveIntensity:.12});
    const red=material(0xbb5538,{map:wear,bumpMap:wear,bumpScale:.12,roughness:.53,metalness:.22});
    const glass=new THREE.MeshPhysicalMaterial({color:0x74b8ba,roughness:.19,metalness:.32,clearcoat:1,clearcoatRoughness:.12,emissive:0x246a79,emissiveIntensity:.63});
    const light=(value)=>new THREE.MeshBasicMaterial({color:value});
    return {wear,paint,steel,rubber,ivory,red,glass,light,cyan:light(0x9df4ed),gold:light(0xffca88),purple:light(0xed9bd9)};
  }

  function submersible(m) {
    const group=new THREE.Group();
    const profile=[[.5,-23],[5,-23],[9,-19],[11.5,-12],[12.8,-3],[12.4,8],[10.7,17],[7,22],[.4,25]];
    mesh(group,capsule(profile,.72),m.paint);
    const spine=capsule([[.55,-23],[6,-21],[8,-16],[8,-4],[7,3],[4,8],[.4,10]],.5);
    mesh(group,spine,m.steel,0,5,-1.8);
    const housing=dot(group,0,5.2,9,9.25,m.rubber);housing.scale.set(1,.47,1.03);
    const glass=dot(group,0,7,9,8.25,m.glass);glass.scale.set(1,.62,1.04);
    const gasket=ring(group,0,6.6,9,8.45,.66,m.ivory,true);gasket.scale.z=.8;
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25;
      const bolt=dot(group,Math.cos(a)*8.6,6.9,9+Math.sin(a)*8.6,.53,m.rubber);bolt.scale.y=.75;
    }
    const thrusters=[];
    for(const side of [-1,1]){
      const x=side*15;
      const outrigger=chassis(group,10.1,6.2,17.2,2.8,m.rubber);
      outrigger.position.set(side*11,0,-1.3);
      const pod=mesh(group,capsule([[.7,-17],[4.9,-15],[5.7,-10],[5.8,4],[5.2,10],[3.8,13],[.6,15]],.82),m.steel,x,1,-4);
      pod.castShadow=true;
      for(const z of [-14,-10,4,7])ring(group,x,1,z-4,z===4?5.0:5.15,.50,m.ivory);
      const cone=new THREE.Group();cone.position.set(x,1,-19);group.add(cone);
      ring(cone,0,0,0,4.2,.75,m.rubber);
      ring(cone,0,0,-.5,3.05,.50,m.cyan);
      const hub=dot(cone,0,0,-.92,1.25,m.steel);
      for(let j=0;j<4;j++){
        const v=j*Math.PI/2;
        const blade=box(cone,Math.cos(v)*1.7,Math.sin(v)*1.7,-.7,2.6,.56,.75,m.ivory);
        blade.rotation.z=v+j*.09;
      }
      hub.scale.z=.65;thrusters.push(cone);
      const headlight=ring(group,side*7.3,2,20,2.8,.64,m.steel);
      headlight.rotation.x=-.08;
      dot(group,side*7.3,2,20.45,2.17,m.gold).scale.z=.36;
      for(let i=0;i<3;i++){
        box(group,side*7.1,7.2,-3.5-i*2.6,1.3,.55,1.2,m.rubber);
        dot(group,side*10.7,4.4,-11+i*7,.5,m.ivory);
      }
    }
    const tow=ring(group,0,2.5,-24,3,.76,m.ivory);
    tow.rotation.x=.4;
    box(group,0,6.6,-16,4,.6,4,m.red);
    const mast=dot(group,0,8.9,-10,.85,m.cyan);
    mast.scale.set(.72,1.7,.72);
    return {group,thrusters};
  }

  function crate(m,rare) {
    const group=new THREE.Group();
    const caseMaterial=rare?material(0x694d8d,{bumpMap:m.wear,bumpScale:.17,roughness:.48,metalness:.45}):m.paint;
    const caseBody=chassis(group,15.6,6.6,19.8,2.4,caseMaterial);
    caseBody.castShadow=true;
    const lid=chassis(group,12.6,1.7,16.8,1.8,m.rubber);
    lid.position.y=3.72;
    for (const x of [-6.1,6.1]) {
      const strap=chassis(group,1.8,1.6,18.2,.62,m.steel);
      strap.position.set(x,4.05,0);
      for(const z of [-7.7,7.7])dot(group,x,4.76,z,.61,m.ivory);
    }
    const eye=ring(group,0,2,-10.5,1.85,.59,m.ivory);
    eye.rotation.x=.22;
    ring(group,0,2,10.5,1.85,.59,m.ivory).rotation.x=-.22;
    if(rare){
      const quartz=mesh(group,new THREE.OctahedronGeometry(3.9),material(0xcf81df,{emissive:0x66316f,emissiveIntensity:.67,metalness:.38,roughness:.31}),0,6,0);
      quartz.scale.set(.86,.75,1.19);
      ring(group,0,4.8,0,4.2,.48,m.purple,true).scale.y=.74;
    }else{
      for(const z of [-4,0,4])box(group,0,4.59,z,7.1,.65,1.48,m.ivory);
      box(group,0,4.81,-7,2.4,.57,.72,m.cyan);
    }
    return group;
  }

  function gantry(m) {
    const g=new THREE.Group();
    const platform=chassis(g,83,7,29,5,m.steel);platform.position.y=-2;
    const pad=chassis(g,43,2,32,3,m.rubber);pad.position.set(0,1.8,6);
    for (const z of [-8,-3,2,7,12,17])box(g,0,3,z,26,.44,.95,m.steel);
    for(const side of [-1,1]){
      const claw=chassis(g,10,7,31,2.4,m.paint);claw.position.set(side*24.8,3.8,14.6);
      box(g,side*21,8,14,1.3,1.7,20,m.cyan);
      const tower=chassis(g,17,12,19,2.6,m.steel);tower.position.set(side*35,5,-3);
      for(let z=-12;z<6;z+=4){
        box(g,side*34.4,11.8,z,6,.52,1.5,m.rubber);
        box(g,side*37,12.2,z,1.3,.42,1.5,m.ivory);
      }
      tube(g,[[side*40,4,-13],[side*38,8,-19],[side*27,10,-20],[side*18,4,-17]],1.2,m.red);
      box(g,side*32,2,8,3,3,1,m.gold);
    }
    const sill=chassis(g,39,8,13,1.9,m.paint);sill.position.set(0,4.0,-17);
    const winch=ring(g,0,7,-10.1,7.5,1.1,m.ivory);
    const throat=ring(g,0,7,-9.7,4.6,.68,m.cyan);
    throat.scale.y=.75;
    winch.scale.y=.75;
    return g;
  }

  function floorSurface(water) {
    const m=material(0xffffff,{roughness:.94,metalness:.06,vertexColors:true});
    m.onBeforeCompile=shader=>{
      shader.uniforms.uWaterClock=water.clock;
      shader.uniforms.uBoatLamp=water.origin;
      shader.uniforms.uLampDirection=water.direction;
      shader.uniforms.uShieldWave=water.shield;
      shader.vertexShader='varying vec2 vSediment;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvSediment=position.xz;');
      shader.fragmentShader='uniform float uWaterClock;\nuniform vec2 uBoatLamp;\nuniform vec2 uLampDirection;\nuniform float uShieldWave;\nvarying vec2 vSediment;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',[
          '#include <color_fragment>',
          'vec2 q = vSediment;',
          'float grain=fract(sin(dot(floor(q*1.3),vec2(127.1,311.7)))*43758.5453);',
          'float layers=sin(q.y*0.49 + 2.2*sin(q.x*.037) + 1.4*sin(q.x*.094+q.y*.029));',
          'float rub=sin(q.x*.08+q.y*.017)*sin(q.y*.07-q.x*.017);',
          'float depth=clamp((q.y+330.)/655.,0.,1.);',
          'float center=1.-smoothstep(.15,1.,abs(q.x)*.0046);',
          'diffuseColor.rgb *= (.82+.1*grain+layers*.042+rub*.075)*(.92+.24*center)*mix(1.18,.61,depth);',
          'vec2 rel=q-uBoatLamp;',
          'float forward=dot(rel,uLampDirection);',
          'float cross=abs(dot(rel,vec2(-uLampDirection.y,uLampDirection.x)));',
          'float cone=clamp(1.-cross/(max(0.,forward)*.35+8.),0.,1.)*smoothstep(0.,20.,forward)*(1.-smoothstep(38.,135.,forward));',
          'vec2 moving = q + vec2(uWaterClock * 5.5,-uWaterClock * 4.2);',
          'float grid=abs(sin(moving.y*.074+2.2*sin(moving.x*.051))*sin(moving.x*.066-1.5*sin(moving.y*.071)));',
          'float sweep=(1.-smoothstep(.0,127.,distance(q,vec2(-115.,-230.))))*(1.-depth);',
          'diffuseColor.rgb += pow(grid, 12.) * vec3(.037,.14,.13) * (.20+.90*cone+.83*sweep);',
          'diffuseColor.rgb += mix(vec3(.15,.115,.047),vec3(.04,.16,.13),uShieldWave)*cone*.36;',
          'diffuseColor.rgb += vec3(.014,.045,.058)*sweep;'
        ].join('\n')
      );
    };
    m.customProgramCacheKey=()=>'tidal-sediment';
    return m;
  }

  function floor(theme,water) {
    const geometry=new THREE.PlaneGeometry(460,710,58,84);
    geometry.rotateX(-Math.PI/2);
    const p=geometry.getAttribute("position"),colors=[];
    const low=new THREE.Color(theme.shadow),high=new THREE.Color(theme.sand);
    const color=new THREE.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i), ripple=Math.sin(z*.063+Math.sin(x*.041))*1.7;
      const bed=-10+3.5*Math.sin(z*.022+x*.019)+ripple+Math.sin(x*.12+z*.08)*1.12;
      p.setY(i,bed);
      const bright=.32+.19*Math.sin(x*.022-z*.016)+.25*Math.max(0,1-(z+330)/500)+random(i*.43)*.21;
      color.copy(low).lerp(high,Math.min(1,bright));
      colors.push(color.r,color.g,color.b);
    }
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    return new THREE.Mesh(geometry,floorSurface(water));
  }

  function bankGeometry(side,biome,bounds,theme) {
    const rows=60,columns=7,vertices=[],indices=[],colors=[],uvs=[];
    const dark=new THREE.Color(theme.rock),accent=new THREE.Color(theme.sand);
    const c=new THREE.Color(),sign=side?1:-1;
    for(let row=0;row<=rows;row++){
      const y=-55+row*12.35,z=worldZ(y);
      const limits=bounds(y,biome);
      const shore=(side?limits[1]+9:limits[0]-9)-200;
      for(let level=0;level<columns;level++){
        const strata=level/(columns-1);
        const kick=[0,4,8,9,15,25,45][level];
        const terrain=[-10,-5,2,9,19,29,38][level];
        const ridge=random(row*.713+level*17+side*22);
        const x=shore+sign*(kick+Math.max(0,strata-.2)*ridge*23);
        const over=terrain+(Math.sin(row*.637+strata)*6+ridge*8-4)*strata;
        vertices.push(x,over,z+(level>0?(ridge-.5)*10*strata:0));
        c.copy(dark).lerp(accent,Math.max(.02,.21+ridge*.43-.09*strata));
        colors.push(c.r*(.85+strata*.15),c.g,c.b);
        uvs.push(strata*2, row*.072);
      }
    }
    for(let row=0;row<rows;row++){
      for(let col=0;col<columns-1;col++){
        const i=row*columns+col,k=i+columns;
        indices.push(i,k,i+1,i+1,k,k+1);
      }
    }
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geom.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geom.setIndex(indices);geom.computeVertexNormals();return geom;
  }

  function geologicalDetails(group,biome,bounds,theme,m) {
    const rockGeometry=new THREE.IcosahedronGeometry(1,1);
    const rocks=new THREE.InstancedMesh(rockGeometry,material(0xffffff,{roughness:.92}),90);
    const shape=new THREE.Object3D(),color=new THREE.Color();
    for(let i=0;i<90;i++){
      const y=27+random(i*1.47+biome*16)*566,side=i%2;
      const lim=bounds(y,biome);
      const x=side?lim[1]+5+random(i*8.66)*26:lim[0]-5-random(i*8.66)*26;
      const s=1.2+random(i*2.36)**2*11;
      shape.position.copy(point(x,y,-4));
      shape.scale.set(s*1.50, s*.64, s*.92);
      shape.rotation.set(i*.124,i*.97,i*.48);
      shape.updateMatrix();rocks.setMatrixAt(i,shape.matrix);
      color.set(theme.rock).lerp(new THREE.Color(theme.sand),random(i*6.4)*.69);
      rocks.setColorAt(i,color);
    }
    group.add(rocks);
    const kelp=material(theme.flora,{roughness:.82,metalness:.03,side:THREE.DoubleSide});
    const kelpDark=material(new THREE.Color(theme.flora).multiplyScalar(.48),{roughness:.84,side:THREE.DoubleSide});
    for(let i=0;i<15;i++){
      const y=48+i*37+random(i*19+7)*18;
      const side=i%2,lim=bounds(y,biome),sign=side?-1:1;
      const clump=new THREE.Group();
      place(clump,side?lim[1]+5:lim[0]-5,y,-5);
      group.add(clump);
      for(let j=0;j<4;j++){
        const length=8+random(i*47+j)*21;
        const bend=sign*(3+random(i*9+j)*14)+(j-1)*5;
        const path=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(bend*.25,length*.31,1),new THREE.Vector3(bend*.79,length*.62,1.7),new THREE.Vector3(bend,length,-2.8)]);
        const pos=[],idx=[];
        for(let k=0;k<=10;k++){
          const a=k/10,p=path.getPoint(a);
          const span=Math.sin(Math.PI*a)**.68*(1.25+(j%3)*.53);
          pos.push(p.x-span,p.y,p.z+span*.7,p.x+span,p.y,p.z-span*.7);
          if(k<10)idx.push(k*2,k*2+2,k*2+1,k*2+1,k*2+2,k*2+3);
        }
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
        mesh(clump,geo,j%3===0?kelpDark:kelp);
      }
    }
    if(biome===1) {
      const wreck=new THREE.Group();
      place(wreck,55,358,-5);wreck.rotation.y=-.29;wreck.rotation.z=.32;group.add(wreck);
      box(wreck,0,0,0,14,3,56,m.steel);
      for(let z=-25;z<26;z+=7.4)tube(wreck,[[-12,1,z],[-10,8,z],[-5,11,z],[0,12,z],[5,11,z],[10,8,z],[12,1,z]],1.15,m.rubber);
      box(wreck,0,10,0,1.75,1.75,51,m.red);
    }
    if(biome===2){
      for(const [x,y,a] of [[44,195,16],[358,330,22],[44,500,28],[371,552,16]]){
        const chimney=mesh(group,new THREE.CylinderGeometry(a*.24,a*.48,a,7),material(theme.rock,{roughness:.84}));
        place(chimney,x,y,a*.4);chimney.rotation.z=random(y)*.35-.18;
      }
    }
  }

  function radialMaterial(color,opacity) {
    return new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{color:{value:new THREE.Color(color)},opacity:{value:opacity}},
      vertexShader:'varying vec2 q; void main(){q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 q; uniform vec3 color; uniform float opacity; void main(){float r=length((q-.5)*2.); gl_FragColor=vec4(color,opacity*(1.-smoothstep(.16,1.,r)));\n#include <colorspace_fragment>\n}'
    });
  }

  function create(input,settings) {
    if(typeof THREE==='undefined')return null;
    const canvas=document.createElement('canvas');
    canvas.className='sea-world';canvas.setAttribute('aria-hidden','true');
    let renderer;
    try {
      const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
      if(!gl)return null;
      renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false});
    }catch(e){return null;}
    input.before(canvas);
    const scene=new THREE.Scene(),m=modelMaterials();
    const skyCanvas=document.createElement('canvas');skyCanvas.width=128;skyCanvas.height=64;
    const sky=skyCanvas.getContext('2d'),skyGrad=sky.createLinearGradient(0,0,0,64);
    skyGrad.addColorStop(0,'#bcddd9');skyGrad.addColorStop(.42,'#608ea0');skyGrad.addColorStop(.61,'#498da2');skyGrad.addColorStop(1,'#304c5e');
    sky.fillStyle=skyGrad;sky.fillRect(0,0,128,64);
    sky.fillStyle='#f1e2bb';sky.fillRect(22,7,27,10);
    const sourceLight=new THREE.CanvasTexture(skyCanvas);
    sourceLight.mapping=THREE.EquirectangularReflectionMapping;sourceLight.colorSpace=THREE.SRGBColorSpace;
    const prefilter=new THREE.PMREMGenerator(renderer);
    scene.environment=prefilter.fromEquirectangular(sourceLight).texture;
    sourceLight.dispose();prefilter.dispose();
    const camera=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,1,1200);
    camera.position.set(0,510*Math.cos(zenith),510*Math.sin(zenith));
    camera.lookAt(0,0,0);
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
    renderer.outputColorSpace=THREE.SRGBColorSpace;

    const key=new THREE.DirectionalLight(0xffe3ba,2.5);
    key.position.set(-110,110,-200);scene.add(key);
    const fill=new THREE.HemisphereLight(0xb3e5cc,0x4c6380,1.72);scene.add(fill);
    const rim=new THREE.DirectionalLight(0x54b7c4,.85);
    rim.position.set(120,40,155);scene.add(rim);
    const surfaceBeacon=new THREE.PointLight(0x83e4ca,1300,86,1.85);scene.add(surfaceBeacon);
    place(surfaceBeacon,settings.dock.x,settings.dock.y+8,19);
    const beam=new THREE.SpotLight(0xf9d9ac, 6800, 142, Math.PI*.13, .73, 1.55);
    scene.add(beam,beam.target);
    const mBeamView=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{fade:{value:0.55},beamColor:{value:new THREE.Color(0x82ccb9)}},
      vertexShader:'varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 q; uniform float fade; uniform vec3 beamColor; void main(){float along=(1.-q.y)*q.y; float across=1.-pow(abs(q.x-.5)*2.,1.7); gl_FragColor=vec4(beamColor,along*max(0.,across)*fade);\n#include <colorspace_fragment>\n}'
    });
    const coneGeo=new THREE.BufferGeometry();
    coneGeo.setAttribute('position',new THREE.Float32BufferAttribute([-6,1,0,6,1,0,-44,0,120,44,0,120],3));
    coneGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
    coneGeo.setIndex([0,1,2,1,3,2]);
    const lightHaze=mesh(scene,coneGeo,mBeamView);lightHaze.renderOrder=3;

    const water={clock:{value:0},origin:{value:new THREE.Vector2()},direction:{value:new THREE.Vector2(0,-1)},shield:{value:0}};
    const terrains=new Map();
    const {group:boat,thrusters}=submersible(m);scene.add(boat);
    const home=gantry(m);place(home,settings.dock.x,settings.dock.y,2);scene.add(home);
    const shadow=mesh(scene,new THREE.PlaneGeometry(47,57),radialMaterial(0x050d19,.56));
    shadow.rotation.x=-Math.PI/2;
    const glowGeo=new THREE.PlaneGeometry(1,1),ventPlume=new THREE.SphereGeometry(1,10,7);
    const yard=[];
    for(let i=0;i<9;i++){
      const normal=crate(m,false),rare=crate(m,true);
      const floorShadow=mesh(scene,glowGeo,radialMaterial(0x061322,.38));
      floorShadow.rotation.x=-Math.PI/2;floorShadow.scale.set(23,30,1);
      scene.add(normal,rare);yard.push({normal,rare,floorShadow});
    }
    const vents=[];
    const ventCore=material(0x9c4c48,{roughness:.8,emissive:0xff7040,emissiveIntensity:.58});
    const ventRock=material(0x4a4659,{roughness:.88,bumpMap:m.wear,bumpScale:.32});
    for(let i=0;i<7;i++){
      const g=new THREE.Group();
      const base=mesh(g,new THREE.DodecahedronGeometry(12.5,1),ventRock,0,-3,0);
      base.scale.set(1.32,.62,1.06);
      mesh(g,new THREE.CylinderGeometry(3.8,7.5,12,9),ventRock,0,1.6,0);
      ring(g,0,7.4,0,3.1,.82,ventCore,true);
      const plumes=[];
      for(let j=0;j<7;j++){
        const ball=mesh(g,ventPlume,new THREE.MeshBasicMaterial({color:j%3===0?0xffc999:0xf58677,transparent:true,depthWrite:false,opacity:.2}));
        plumes.push(ball);
      }
      const heat=mesh(g,glowGeo,radialMaterial(0xe36d4f,.38));heat.rotation.x=-Math.PI/2;heat.position.y=.2;
      const boundary=ring(g,0,-2,0,1,.008,new THREE.MeshBasicMaterial({color:0xffa18b,transparent:true,opacity:.38}),true);
      boundary.scale.y=1/foreshortening;
      scene.add(g);vents.push({g,heat,plumes,boundary});
    }
    const chainParts=[];
    const chainGeometry=new THREE.CylinderGeometry(.50,.58,1,7);
    for(let i=0;i<9;i++){
      const objects=Array.from({length:4},()=>mesh(scene,chainGeometry,m.ivory));
      chainParts.push(objects);
    }
    const wakeSamples=29;
    const wakeSurface=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{clock:{value:0}},
      vertexShader:`
        attribute float age;
        attribute float edge;
        varying float vAge;
        varying float vEdge;
        varying vec2 vMist;
        void main(){
          vAge=age;
          vEdge=edge;
          vMist=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform float clock;
        varying float vAge;
        varying float vEdge;
        varying vec2 vMist;
        void main(){
          float disturbedEdge=abs(vEdge+sin(vMist.x*.42+vMist.y*.39-clock*7.0)*.17);
          float trail=pow(1.0-smoothstep(.0,1.0,disturbedEdge),1.45);
          float fold=sin(vMist.x*.73+vMist.y*.49-clock*9.0);
          float eddy=smoothstep(-.4,.82,fold+sin(vMist.y*.77+clock*6.0)*.5);
          float dispersion=pow(1.0-vAge,1.55);
          vec3 tint=mix(vec3(.18,.59,.66),vec3(.56,.99,.93),eddy);
          gl_FragColor=vec4(tint,trail*dispersion*mix(.21,.54,eddy));
        }`
    });
    const wakes=Array.from({length:2},()=>{
      const wakeGeometry=new THREE.BufferGeometry(),positions=new Float32Array(wakeSamples*6),ages=new Float32Array(wakeSamples*2);
      const edge=new Float32Array(wakeSamples*2);
      for(let i=0;i<edge.length;i++) edge[i]=i%2===0?-1:1;
      const indices=[];
      for(let i=0;i<wakeSamples-1;i++){
        const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);
      }
      wakeGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
      wakeGeometry.setAttribute('age',new THREE.BufferAttribute(ages,1).setUsage(THREE.DynamicDrawUsage));
      wakeGeometry.setAttribute('edge',new THREE.BufferAttribute(edge,1));
      wakeGeometry.setIndex(indices);
      const ribbon=mesh(scene,wakeGeometry,wakeSurface);ribbon.frustumCulled=false;ribbon.renderOrder=2;
      return {wakeGeometry,positions,ages};
    });
    const wakesFrom=(entries,now,enabled)=>{
      const count=enabled?Math.min(wakeSamples,entries.length):0;
      wakeSurface.uniforms.clock.value=now;
      for(const [side,ribbon] of wakes.entries()){
        const {wakeGeometry,positions,ages}=ribbon;
        wakeGeometry.setDrawRange(0,Math.max(0,count-1)*6);
        for(let j=0;j<count;j++){
          const p=entries[entries.length-count+j],f=Math.min(1,Math.max(0,(now-p.t)/.93));
          const normalX=Math.cos(p.a),normalZ=Math.sin(p.a)/foreshortening;
          const radius=(side===0?-1:1)*(7+f*10),feather=2.3+f*3.4;
          for(let k=0;k<2;k++){
            const distance=radius+(k===0?-feather:feather);
            const idx=j*2+k;
            positions[idx*3]=p.x-width/2+normalX*distance;
            positions[idx*3+1]=3.5+Math.sin(j*.6+side)*.35;
            positions[idx*3+2]=worldZ(p.y)+normalZ*distance;
            ages[idx]=f;
          }
        }
        wakeGeometry.attributes.position.needsUpdate=true;wakeGeometry.attributes.age.needsUpdate=true;
      }
    };
    const pickupRings=Array.from({length:5},()=>ring(scene,0,0,0,1,.045,new THREE.MeshBasicMaterial({color:0xffe2a0,transparent:true,opacity:.6}),true));
    const particles=new THREE.BufferGeometry(),pl=new Float32Array(147*3);
    particles.setAttribute('position',new THREE.BufferAttribute(pl,3));
    const dust=new THREE.Points(particles,new THREE.PointsMaterial({color:0xa1e6e5,size:.8,transparent:true,opacity:.5,depthWrite:false}));
    dust.frustumCulled=false;scene.add(dust);
    const shield=mesh(scene,new THREE.SphereGeometry(25,21,11),new THREE.MeshBasicMaterial({color:0x71e9dd,wireframe:false,transparent:true,opacity:.11,depthWrite:false}));
    const sonar=ring(scene,0,0,0,1,.024,new THREE.MeshBasicMaterial({color:0x79ffe7,transparent:true,opacity:.6}),true);
    const axis=new THREE.Vector3(0,1,0),vec=new THREE.Vector3(),prevPoint=new THREE.Vector3();
    const head=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
    let active=-1,viewWidth=0,viewHeight=0;

    function terrain(index) {
      if(active===index)return;
      if(active>=0)terrains.get(active).visible=false;
      const theme=seaThemes[index];
      if(!terrains.has(index)){
        const root=new THREE.Group();
        root.add(floor(theme,water));
        const rock=material(0xffffff,{vertexColors:true,side:THREE.DoubleSide,map:m.wear,bumpMap:m.wear,bumpScale:1.25,roughness:.93});
        for(const side of [0,1])mesh(root,bankGeometry(side,index,settings.bounds,theme),rock);
        geologicalDetails(root,index,settings.bounds,theme,m);
        scene.add(root);terrains.set(index,root);
      }
      terrains.get(index).visible=true;
      scene.background=new THREE.Color(theme.haze);
      scene.fog=new THREE.FogExp2(theme.haze,.00111);
      fill.color.set(theme.glow).lerp(new THREE.Color(0xe2eecb),.44);
      active=index;
    }
    function size(){
      const w=input.clientWidth,h=input.clientHeight;
      if(w===viewWidth&&h===viewHeight)return;
      viewWidth=w;viewHeight=h;
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,w<380?1.4:1.6));
      renderer.setSize(w,h,false);
    }
    function redraw(run,control) {
      size();if(!viewWidth||!viewHeight)return;
      terrain(control.index);
      water.clock.value=control.reduced?0:control.time;
      const {ship}=run,t=water.clock.value,angle=-ship.heading;
      const bob=control.reduced?0:Math.sin(t*3.1)*.38;
      const depth=7+bob;
      place(boat,ship.x,ship.y,depth);
      boat.rotation.y=angle;
      const speed=Math.min(1,Math.hypot(ship.vx,ship.vy)/150);
      boat.rotation.z=Math.sin(t*3+boat.rotation.y)*.048*speed;
      boat.rotation.x=-speed*.055;
      for(const turbine of thrusters)turbine.rotation.z=t*(2+speed*13);
      place(shadow,ship.x,ship.y,-7.2);
      const forwardX=Math.sin(angle),forwardZ=Math.cos(angle);
      water.origin.value.set(boat.position.x+forwardX*13,boat.position.z+forwardZ*13);
      water.direction.value.set(forwardX,forwardZ);
      water.shield.value=run.shield>0?1:0;
      beam.position.set(boat.position.x+forwardX*19,depth+3,boat.position.z+forwardZ*19);
      beam.target.position.set(boat.position.x+forwardX*97,-9,boat.position.z+forwardZ*97);
      beam.color.set(run.shield>0?0xa1fff0:0xffd4a9);
      beam.intensity=run.shield>0?9700:7100;
      lightHaze.position.copy(beam.position).add(new THREE.Vector3(0,-1,0));
      lightHaze.rotation.y=angle;
      mBeamView.uniforms.fade.value=run.shield>0?.60:.34;

      const unloading=control.won;
      for(let i=0;i<yard.length;i++){
        const item=run.loot[i],assets=yard[i],link=run.chain.find(l=>l.id===i);
        assets.normal.visible=assets.rare.visible=assets.floorShadow.visible=false;
        if(!item||item.taken&&!link)continue;
        const unload=unloading&&link?(control.reduced?1:Math.min(1,Math.max(0,(control.resultTime-run.chain.indexOf(link)*.055)/.74))):0;
        if(unload>=1)continue;
        const f=unload*unload*(3-2*unload);
        const location=link||item;
        const x=location.x+(settings.dock.x-location.x)*f;
        const y=location.y+(settings.dock.y-location.y)*f;
        const g=item.value>100?assets.rare:assets.normal;
        g.visible=true;
        place(g,x,y,link?5+3*f:-3.6+Math.sin(t*2+item.phase)*1.4);
        if(link){
          const index=run.chain.indexOf(link);
          const before=index?run.chain[index-1]:ship;
          g.rotation.y=Math.atan2(before.x-x,worldZ(before.y)-worldZ(y));
          g.rotation.z=.11*Math.sin(t*4.8+index);
          g.scale.setScalar(.7);
        }else{
          g.rotation.y=.33+item.phase*.29;
          g.rotation.z=Math.sin(t*2+item.phase)*.055;
          g.scale.setScalar(1);
        }
        assets.floorShadow.visible=true;
        place(assets.floorShadow,x,y,-7.65);
      }
      boat.updateMatrixWorld();
      const anchor=boat.localToWorld(new THREE.Vector3(0,2.5,-25.5));
      prevPoint.copy(anchor);
      for(let i=0;i<chainParts.length;i++){
        const next=run.chain[i],segments=chainParts[i];
        const asset=next&&yard[next.id];
        const endpoint=asset&&(asset.rare.visible?asset.rare:asset.normal.visible?asset.normal:null);
        for(const leg of segments)leg.visible=Boolean(endpoint);
        if(!endpoint)continue;
        endpoint.updateMatrixWorld();
        endpoint.localToWorld(head.set(0,2,11.1));
        const gap=prevPoint.distanceTo(head);
        const sag=Math.min(4,gap*.12);
        for(let j=0;j<segments.length;j++){
          const f=j/segments.length,h=(j+1)/segments.length;
          a.copy(prevPoint).lerp(head,f);b.copy(prevPoint).lerp(head,h);
          a.y-=sag*Math.sin(Math.PI*f);b.y-=sag*Math.sin(Math.PI*h);
          const seg=segments[j];
          vec.copy(b).sub(a);
          const len=vec.length();
          seg.position.copy(a).lerp(b,.5);
          seg.scale.set(1,Math.max(.01,len+.08),1);
          if(len>.0001)seg.quaternion.setFromUnitVectors(axis,vec.divideScalar(len));
        }
        endpoint.localToWorld(prevPoint.set(0,2,-11.1));
      }

      for(let i=0;i<vents.length;i++){
        const hazard=run.hazards[i],vent=vents[i];
        vent.g.visible=Boolean(hazard);
        if(!hazard)continue;
        const loc=settings.hazardAt(hazard,control.time),r=hazard.r;
        place(vent.g,loc.x,loc.y,-3);
        vent.heat.scale.set(r*2.8,r*2.8,1);
        vent.boundary.scale.set(r,r/foreshortening,r);
        vent.boundary.material.opacity=.22+Math.max(0,1-Math.hypot(ship.x-loc.x,ship.y-loc.y)/(r+30))*.45;
        for(let j=0;j<vent.plumes.length;j++){
          const progress=(t*.67+j*.157+hazard.phase)%1;
          const puff=vent.plumes[j];
          puff.position.set(Math.sin(j+progress*5)*progress*7,6+progress*24,Math.cos(j+progress*3)*progress*6);
          puff.scale.setScalar(1+progress*2.2);
          puff.material.opacity=(1-progress)*.57;
        }
      }

      wakesFrom(run.wake,run.time,!control.reduced);
      for(let i=0;i<pickupRings.length;i++){
        const puff=pickupRings[i],recovery=run.recoveries[i];
        puff.visible=Boolean(recovery)&&!control.reduced;
        if(!puff.visible)continue;
        const f=Math.max(0,Math.min(1,(run.time-recovery.t)/.58));
        place(puff,recovery.x,recovery.y,2.5+f*4);
        const radius=3+f*16;
        puff.scale.set(radius,radius/foreshortening,1);
        puff.material.color.set(recovery.color);
        puff.material.opacity=(1-f)*.8;
      }
      shield.visible=run.shield>0;
      place(shield,ship.x,ship.y,depth);
      shield.scale.set(1.08,.34,1.08);
      shield.rotation.y=t*.46;
      const progress=1-run.pulseTimer/.9;
      sonar.visible=run.pulseTimer>0&&!control.reduced;
      if(sonar.visible){
        place(sonar,ship.x,ship.y,-1);
        const r=28+progress*140;
        sonar.scale.set(r,r/foreshortening,r);sonar.material.opacity=(1-progress)*.64;
      }
      for(let i=0;i<pl.length/3;i++){
        pl[i*3]=(random(i*1.15)*425-212)+Math.sin(t*.37+i)*6;
        pl[i*3+1]=2+random(i*96)*24;
        pl[i*3+2]=((random(i*9.4)*650+t*(1+random(i)*8))%655)-330;
      }
      particles.attributes.position.needsUpdate=true;
      renderer.render(scene,camera);
    }
    return {redraw,evidence:()=>({renderer:'three-webgl2',drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,viewport:[viewWidth,viewHeight]})};
  }
  return {create};
})();
