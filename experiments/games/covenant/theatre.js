'use strict';
const scenes=[
 {sky:'#69769b',earth:'#444665',moon:'#f4c889',ridge:'#88a6aa',near:'#665a78',beam:'#9ee4ce',ink:'#29324a'},
 {sky:'#4b7887',earth:'#3f5362',moon:'#d4d991',ridge:'#7fa89b',near:'#56697a',beam:'#b8efac',ink:'#23464d'},
 {sky:'#946581',earth:'#5c455c',moon:'#f1ae75',ridge:'#bd8b91',near:'#886779',beam:'#ffe09b',ink:'#422e4a'}
];
function sceneBackdrop(g,w,h,c,center,base){
 g.fillStyle=c.sky;g.fillRect(0,0,w,h);const sunX=w*.69,sunY=h*.21,rad=Math.min(w,h)*.18;disc(g,sunX,sunY,rad,rad,c.moon);
 for(let i=0;i<41;i++){const x=(i*81+13)%w,y=(i*61+9)%(h*.57);if((x-sunX)**2+(y-sunY)**2<rad**2)continue;const size=i%9===0?2:1;disc(g,x,y,size,size,'#f6dbad')}
 for(let layer=0;layer<2;layer++){const y=h*(.49+layer*.11);let d='M-1 '+(h+2)+' L-1 '+y;for(let x=0,j=0;x<w+28;x+=23,j++){const k=(Math.sin(j*1.72+layer*2)*.5+.5)*h*.23;d+=' L'+x+' '+(y-k)}d+=' L'+(w+30)+' '+(h+2)+'Z';cut(g,d,layer?c.near:c.ridge,null)}
 for(const side of [-1,1]){g.save();g.translate(side===-1?w*.07:w*.94,h*.61);g.scale(side*1,1);const s=Math.min(w,h)/300;g.scale(s,s);
 cut(g,'M-21 18 L-21-15 L-12-19 L-12-27 Q-15-34-8-41 Q-2-44 0-51 Q1-44 8-41 Q17-34 13-27 L13-20 L22-16 L22 18Z',c.ink,null);for(const x of [-12,-2,8])cut(g,'M'+x+' 0 v-9 q2-6 4 0 v9 Z',c.moon,null);g.restore()}
 g.fillStyle=c.earth;g.beginPath();g.ellipse(center,base+h*.3,w*.85,h*.45,0,0,Math.PI*2);g.fill();g.strokeStyle='#d8b58f';g.lineWidth=2;g.stroke();
 for(let j=0;j<4;j++){g.beginPath();g.ellipse(center,base+h*.27,w*(.36+j*.16),h*(.13+j*.05),0,0,Math.PI*2);g.strokeStyle='#dac29a55';g.lineWidth=j===1?1.7:1;g.stroke()}
 for(let i=0;i<18;i++){const x=(i*47+21)%w,y=h*.69+((i*19)%(h*.26));g.fillStyle='#d6ad8452';g.fillRect(x,y,2.6,.8)}
}
function paintOpponent(g,x,y,scale,t,foeIndex){
 const flash=flinch/.38;g.save();g.translate(x+Math.sin(flash*18)*flash*8,y+Math.sin(t*1.9)*1.5);g.rotate((flash?Math.sin(flash*12)*.09:0));g.scale(scale*(1+flash*.04),scale*(1-flash*.035));
 if(run.phase==='reward'||run.phase==='won'){g.globalAlpha=.28;g.translate(0,-6)}
 [owlPuppet,serpentPuppet,regentPuppet][foeIndex](g,t,flash);g.restore();
}
function actionFX(g,e,source,target,index){
 const t=1-e.life,off=(index%2?1:-1)*4,hit=e.motion==='strike',from=hit?target:source,to=hit?source:target;
 const mx=(from[0]+to[0])/2+(hit?-25:22),my=Math.min(from[1],to[1])-23;
 const point=a=>[(1-a)*(1-a)*from[0]+2*(1-a)*a*mx+a*a*to[0],(1-a)*(1-a)*from[1]+2*(1-a)*a*my+a*a*to[1]];
 if(t<.53){const front=Math.min(1,t/.34),start=Math.max(0,front-.45);for(const [col,th] of [[ink,7],[hit?'#f58e7a':e.motion==='res'?'#ffd56b':'#a8edda',4]]){g.beginPath();for(let j=0;j<=12;j++){const p=point(start+(front-start)*j/12);if(j)g.lineTo(...p);else g.moveTo(...p)}g.strokeStyle=col;g.lineWidth=th;g.stroke()}
 const p=point(front);g.save();g.translate(...p);g.rotate(t*9);cut(g,'M0-9 L3-3 L9 0 L3 3 L0 9 L-3 3 L-9 0 L-3-3Z','#fff1b5',ink,1.5);g.restore()}
 if(t>.22&&t<.73){const a=(t-.22)/.51;g.save();g.translate(...to);g.rotate(off*.025);for(let k=0;k<9;k++){g.save();g.rotate(k*Math.PI*2/9);cut(g,'M-2 '+(-9-a*26)+' l2 -8 l2 8Z',e.color,null);g.restore()}g.restore()}
 if(t>.28){const xx=Math.max(48,Math.min(g.canvas.width/(devicePixelRatio||1)-45,to[0]+(hit?8:27))),yy=to[1]-19-t*18+off;g.save();g.globalAlpha=Math.min(1,e.life*3);g.translate(xx,yy);const width=68;cut(g,'M-34-10 L32-11 L34 6 L8 8 L2 13 L0 8 L-33 9Z',ink,'#efcc94',1.35);g.fillStyle='#ffedb5';g.font='bold 12px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(e.label,0,0,width-3);g.restore()}
}
function paintTheatre(now){
 const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h){requestAnimationFrame(paintTheatre);return}
 const size=w+'x'+h+'x'+dpr;const cx=w/2,cy=h*.36,floor=h*.74;
 if(size!==lastSize){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);lastSize=size;sealLayout=[[w*.2,h*.77],[w*.50,h*.70],[w*.80,h*.77]];
 [...$('#seals').children].forEach((b,i)=>{b.style.left=sealLayout[i][0]+'px';b.style.top=sealLayout[i][1]+'px'})}
 ctx.setTransform(dpr,0,0,dpr,0,0);const dt=prior?Math.min(.06,(now-prior)/1000):0;prior=now;tick+=dt;flinch=Math.max(0,flinch-dt);
 const c=scenes[run.enc],s=Math.min(w*.8/160,h*.64/110,2.25);sceneBackdrop(ctx,w,h,c,cx,floor);
 disc(ctx,cx,cy+s*46,s*44,s*7,'#312c4559');
 const target=sealLayout[threat().target];
 if(run.phase==='battle'){ctx.beginPath();ctx.moveTo(cx,cy+s*28);ctx.quadraticCurveTo(cx+34,(target[1]+cy)/2,target[0],target[1]);ctx.setLineDash([3,6]);ctx.strokeStyle='#fed4a292';ctx.lineWidth=1.4;ctx.stroke();ctx.setLineDash([])}
 paintOpponent(ctx,cx,cy,s,tick,run.enc);
 for(let i=0;i<3;i++){const p=sealLayout[i],next=run.lastSeal>=0&&(run.lastSeal+1)%3===i;if(next&&run.phase==='battle'){ctx.beginPath();ctx.ellipse(p[0],p[1]+12,29,14,0,0,Math.PI*2);ctx.setLineDash([4,4]);ctx.lineDashOffset=-tick*7;ctx.strokeStyle='#ffdb7e';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])}disc(ctx,p[0],p[1]+13,23,8,'#302b3e88')}
 if(run.lastSeal>=0){const a=sealLayout[run.lastSeal],b=sealLayout[(run.lastSeal+1)%3];ctx.beginPath();ctx.moveTo(a[0],a[1]+10);ctx.quadraticCurveTo(cx,h*.98,b[0],b[1]+10);ctx.setLineDash([4,5]);ctx.strokeStyle='#ffd985';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])}
 burst=burst.filter(e=>(e.life-=dt)>0);burst.slice(-2).forEach((e,i)=>actionFX(ctx,e,sealLayout[e.index],[cx,cy-s*7],i));
 requestAnimationFrame(paintTheatre);
}
