/* Woodcut plates share press colours and a single orthographic drawing plane.
   Grip landmarks belong to the inked paws of each full figure. */
window.TeaStage={create(canvas){
  const ctx=canvas.getContext("2d");
  const ink="#244438",paper="#f5e5c3",red="#b64d32",sage="#99a682",gold="#d8a24f";
  const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{const v=clamp(n);return v*v*(3-2*v)},mix=(a,b,k)=>a+(b-a)*k;
  function asset(name){const im=new Image();im.src="版画/"+name+".webp";return im}
  const people=PrintTeaGrips.map((_,i)=>asset("客"+i)),hands=PrintTeaGrips.map((_,i)=>asset("掌"+i));
  const stations=[0,1,2].map(i=>asset("站"+i));
  const pot=asset("壶"),bowl=asset("杯"),dish=asset("托"),wood=asset("案");
  let W=400,H=520,hotspots=[],lastT=0,ripple=0,wasPour=false,released=-9,dripStart=null;
  function image(im,x,y,w,h){if(im.complete&&im.naturalWidth>0)ctx.drawImage(im,x,y,w,h)}
  function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
  function stroke(points,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
  function steam(x,y,t,intensity){
    for(let j=0;j<2;j++){
      const p=(t*.58+j*.5)%1,dx=Math.sin(p*4+j)*3,yy=y-p*23;
      ctx.save();ctx.translate(x+j*5-3+dx,yy);ctx.globalAlpha=intensity*Math.sin(p*Math.PI);
      ctx.beginPath();ctx.moveTo(0,1);ctx.bezierCurveTo(7,-5,-5,-8,2,-16);
      ctx.bezierCurveTo(4,-20,6,-20,8,-24);ctx.bezierCurveTo(8,-18,1,-17,2,-12);
      ctx.bezierCurveTo(1,-8,8,-5,0,1);ctx.fillStyle=paper;ctx.fill();
      ctx.strokeStyle="#64785e";ctx.lineWidth=.55;ctx.stroke();ctx.restore();
    }
  }
  function shadow(x,y,rx,ry){ctx.save();ctx.globalAlpha=.4;ellipse(x,y,rx,ry,ink);ctx.restore()}
  function landscape(s,board){
    ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
    const im=stations[s.day],top=15,area=board-top+2;
    if(im.complete&&im.width){
      const frame=Math.min(im.width,1.78*im.height);const shift=[.22,.46,.71][s.day];
      ctx.drawImage(im,(im.width-frame)*shift,0,frame,im.height,0,top,W,area);
    }
    if(s.day===1&&!s.reducedMotion)for(let i=0;i<24;i++){
      let y=(i*71+s.time*83)%board,x=(i*47+Math.sin(i)*15)%W;
      stroke([[x,y],[x-2.7,y+6]],"#738872",.65);
    }
    if(s.day===2)for(let i=0;i<10;i++){
      const x=(i*53+19)%W,y=board*(.45+.35*((i*29)%17)/17);ctx.save();
      ctx.globalAlpha=s.reducedMotion?.52:.35+.33*(.5+.5*Math.sin(s.time*1.7+i));ellipse(x,y,1.3,1.8,gold);ctx.restore();
    }
    const beam=[ink,"#51705a","#966647"][s.theme]||ink;
    ctx.fillStyle=beam;ctx.fillRect(0,0,W,11);ctx.fillRect(1,0,4,board);ctx.fillRect(W-5,0,4,board);
    stroke([[0,13],[W,13]],gold,1.5);
  }
  function counter(board){
    ctx.fillStyle="#d8af77";ctx.fillRect(0,board,W,H-board);
    image(wood,0,board,W,H-board);
    stroke([[0,board],[W,board]],ink,3);
  }
  function person(im,rect,raise){
    if(!im.complete||!im.width)return;
    if(raise<.01){image(im,rect.x,rect.y,rect.w,rect.h);return}
    const n=34,warp=f=>rect.h*f-raise*ease((f-.51)/.32);
    const sh=im.height/n;
    for(let i=0;i<n;i++){
      const y=warp(i/n),next=warp((i+1)/n);
      ctx.drawImage(im,0,i*sh,im.width,sh,rect.x,rect.y+y,rect.w,next-y+.25);
    }
  }
  function teaCup(s,x,bottom,w){
    const h=w*(bowl.height/bowl.width||.82),y=bottom-h;
    image(bowl,x-w/2,y,w,h);
    const fill=clamp(s.volume),cx=x,cy=y+h*(.327-.115*fill),rx=w*(.26+.198*Math.sqrt(fill)),ry=h*(.098+.079*fill);
    if(fill>.004){
      const hue=s.base==="green"?[136,147,85]:s.base==="black"?[155,72,44]:[211,150,67];
      const density=1-clamp(s.strength)*.26;
      ctx.save();ctx.beginPath();ctx.ellipse(x,y+h*.224,w*.46,h*.18,0,0,Math.PI*2);ctx.clip();
      ellipse(cx,cy,rx,ry,"rgb("+hue.map(a=>Math.round(a*density)).join(",")+")");
      ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.clip();
      if(ripple>.015&&!s.reducedMotion)for(let i=0;i<2;i++){
        const f=(s.time*1.45+i/2)%1;ctx.globalAlpha=(1-f)*ripple;
        ctx.beginPath();ctx.ellipse(cx-2,cy,1+f*rx,1+f*ry,0,.22,5.65);
        ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.stroke();ctx.strokeStyle=paper;ctx.lineWidth=1.4;ctx.stroke();
      }
      ctx.globalAlpha=1;
      if(s.temperature==="iced")for(const [offset,angle] of [[-.46,-.19],[.08,.27]]){
        const xx=x+rx*offset,yy=cy-ry*.12,k=Math.min(1,w/65);
        ctx.save();ctx.translate(xx,yy);ctx.rotate(angle);ctx.scale(k,k);
        ctx.beginPath();ctx.moveTo(-5,-4);ctx.lineTo(3,-5);ctx.lineTo(6,-2);ctx.lineTo(5,3);ctx.lineTo(-3,4);ctx.lineTo(-6,1);ctx.closePath();
        ctx.fillStyle=paper;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1.25;ctx.stroke();
        stroke([[-5,0],[-2,2],[4,1]],sage,1.4);ctx.restore();
      }
      if(s.bud){
        const xx=x+rx*.47,yy=cy+ry*.02,k=Math.min(1,w/63);
        ctx.save();ctx.translate(xx,yy);ctx.scale(k,k);
        if(s.bud==="mint"){
          ctx.beginPath();ctx.moveTo(-5,3);ctx.quadraticCurveTo(-5,-5,6,-5);ctx.quadraticCurveTo(6,3,-5,3);ctx.fillStyle=ink;ctx.fill();stroke([[-3,1],[3,-3]],paper,1.15);
        }else if(s.bud==="citrus"){
          ctx.beginPath();ctx.arc(0,-2,5.7,.10,Math.PI-.10);ctx.strokeStyle=ink;ctx.lineWidth=4.4;ctx.stroke();ctx.strokeStyle=red;ctx.lineWidth=2.9;ctx.stroke();
          ctx.beginPath();ctx.arc(0,-2,4,.15,Math.PI-.15);ctx.strokeStyle=paper;ctx.lineWidth=1;ctx.stroke();
        }else{
          for(let i=0;i<4;i++){const a=i*Math.PI*.5;ellipse(Math.cos(a)*2.4,Math.sin(a)*2,2.6,2,paper)}
          ellipse(0,0,1.7,1.5,ink);
        }
        ctx.restore();
      }
      ctx.restore();
    }
    return {x:cx-2,y:cy};
  }
  return{
    resize(w,h){canvas.width=w;canvas.height=h;H=h*W/w},
    hit(x,y){const found=hotspots.find(r=>x*W>=r.x&&x*W<=r.x+r.w&&y*H>=r.y&&y*H<=r.y+r.h);return found?.id||null},
    draw(s){
      ctx.setTransform(canvas.width/W,0,0,canvas.width/W,0,0);
      const dt=Math.min(.1,s.time-lastT);lastT=s.time;
      const d=clamp(s.delivery),travel=ease(d/.54),lift=ease((d-.66)/.34),t=s.reducedMotion?0:s.time;
      const board=H*.62,guest=people[s.guest],grip=PrintTeaGrips[s.guest];
      const gh=Math.max(100,Math.min(249,board-70)),gw=gh*(guest.naturalWidth/guest.naturalHeight||.95);
      const exit=ease((s.departure-1.51)/.68),arrival=ease(s.arrival/.49);
      const drift=s.reducedMotion?0:(exit-(1-arrival))*435;
      const gx=211+drift,gy=board-gh+7+Math.sin(t*1.9)*.65;
      const nod=s.reducedMotion?0:Math.sin(Math.PI*clamp((s.departure-.94)/.53))*s.reaction;
      const rect={x:gx-gw/2,y:gy+nod*1.4,w:gw,h:gh-nod*1.4};
      const openX=rect.x+grip[0]*gw,openY=rect.y+grip[1]*rect.h;
      const raise=s.reducedMotion?0:lift*7;const gripY=openY-raise;
      landscape(s,board);person(guest,rect,raise);counter(board);
      const restX=281,restY=.838*H,catchX=openX,catchBase=board+8;
      const restW=76,catchW=Math.max(39,Math.min(83,gw*grip[2]*1.20)),w=mix(restW,catchW,travel);
      const ch=w*(bowl.height/bowl.width||.8),cupX=mix(restX,catchX,travel);
      const trayX=mix(restX,211+(grip[0]-.5)*gw,travel),trayY=mix(restY,catchBase,travel);
      const cupBottom=mix(trayY,gripY+ch*.50,lift);
      shadow(trayX+2,trayY+3,w*.66,w*.135);
      image(dish,trayX-w*.76,trayY-w*.255,w*1.52,w*.50);
      const landing=teaCup(s,cupX,cupBottom,w);
      if(d>.43)person(hands[s.guest],rect,raise);
      const kw=Math.min(153,H*.315),kh=kw*(pot.height/pot.width||1.04);
      const tip=ease(s.tip||0)*(1-ease(d/.40)),ang=tip*.54;
      const spX=.923*kw,spY=.451*kh;
      const baseX=90,baseY=H*.828;
      const potX=mix(baseX,restX-10-(Math.cos(ang)*(spX-kw*.5)-Math.sin(ang)*(spY-kh)),tip);
      const potY=mix(baseY,landing.y-37-(Math.sin(ang)*(spX-kw*.5)+Math.cos(ang)*(spY-kh)),tip);
      shadow(baseX,baseY+2,kw*.37,kw*.055);
      ctx.save();ctx.translate(potX,potY);ctx.rotate(ang);
      image(pot,-kw*.5,-kh,kw,kh);
      const bx=kw*.105,by=-kh*.15;
      if(s.selected){
        ellipse(bx,by,kw*.098,kw*.073,ink);ellipse(bx,by,kw*.083,kw*.059,s.strength>.60?red:gold);
        for(let i=0;i<3;i++){const a=i*2.1+(s.steeping?t*5:s.strength*11);ellipse(bx+Math.cos(a)*kw*.045,by+Math.sin(a)*kw*.030,kw*.015,kw*.008,ink)}
      }
      ctx.restore();
      const lip={x:potX+Math.cos(ang)*(spX-kw*.5)-Math.sin(ang)*(spY-kh),y:potY+Math.sin(ang)*(spX-kw*.5)+Math.cos(ang)*(spY-kh)};
      const flow=s.pouring&&tip>.18;
      if(flow){
        ctx.beginPath();ctx.moveTo(lip.x,lip.y);ctx.quadraticCurveTo(landing.x+1,lip.y+6,landing.x,landing.y);ctx.strokeStyle=ink;ctx.lineWidth=4.1;ctx.stroke();
        ctx.strokeStyle=gold;ctx.lineWidth=2.4;ctx.stroke();dripStart=lip;
      }
      if(wasPour&&!s.pouring)released=s.time;wasPour=s.pouring;
      const after=(s.time-released)/.17;
      if(!s.reducedMotion&&dripStart&&after>=0&&after<1)ellipse(mix(dripStart.x,landing.x,after),mix(dripStart.y,landing.y,after*after),1.5,2.4,gold);
      ripple+=((flow?1:0)-ripple)*(1-Math.exp(-dt*(flow?18:4.1)));
      if(!s.reducedMotion&&s.selected){
        if(s.volume>.05&&s.temperature==="warm")steam(landing.x+w*.25,landing.y-1,t,.92);
        else if(s.steeping||s.temperature==="warm")steam(potX-kw*.06,potY-kh*.62,t,s.steeping?1:.48);
      }
      if(s.payment>0){const y=board+18-8*Math.sin(s.payment*Math.PI);for(let i=0;i<3;i++){ellipse(347+i*5,y-i*2,6,2.4,ink);ellipse(347+i*5,y-i*2-1.2,5.5,1.8,gold)}}
      hotspots=[{id:"steep",x:baseX-kw*.54,y:baseY-kh,w:kw*1.06,h:kh+6},{id:"pour",x:restX-restW*.69,y:restY-restW*.89,w:restW*1.38,h:restW*1.08}];
    }
  };
}};
