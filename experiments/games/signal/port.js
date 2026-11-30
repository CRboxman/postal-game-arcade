'use strict';
const ports=[
 {water:'#40879a',waves:'#96c5b8',ground:'#698577',light:'#a3ad83',edge:'#657264',wall:'#415455',roof:'#e88559',cold:'#5e8891',sky:'#e5a965'},
 {water:'#31566d',waves:'#82a6ad',ground:'#506d69',light:'#899785',edge:'#4f665f',wall:'#304851',roof:'#b65e65',cold:'#578590',sky:'#bab49b'},
 {water:'#53a5aa',waves:'#caf0d3',ground:'#92a588',light:'#c3c59d',edge:'#879779',wall:'#566d66',roof:'#dc8253',cold:'#67a5aa',sky:'#ffcd82'}
];
function block(x,y,w,d,h,top,face,side){
 const sk=d*.58;poly([[x,y],[x+w,y],[x+w,y-h],[x,y-h]],face);
 poly([[x+w,y],[x+w+sk,y-d],[x+w+sk,y-d-h],[x+w,y-h]],side);
 poly([[x,y-h],[x+w,y-h],[x+w+sk,y-d-h],[x+sk,y-d-h]],top);
}
function shed(x,y,w,d,h,c,p){
 ctx.fillStyle='#203a3c42';ctx.beginPath();ctx.ellipse(x+w*.6+4,y+1,w*.7,5,0,0,7);ctx.fill();
 block(x,y,w,d,h,p.light,'#cfb686','#947e66');const sk=d*.58;
 poly([[x-2,y-h],[x+w+2,y-h],[x+w+sk/2+2,y-h-d*.52-6],[x+sk/2-2,y-h-d*.52-6]],c);
 poly([[x+sk/2-2,y-h-d*.52-6],[x+w+sk/2+2,y-h-d*.52-6],[x+w+sk+2,y-h-d],[x+sk-2,y-h-d]],p.light);
 for(let k=3;k<w;k+=5)segment(x+k,y-h-1,x+k+sk/2,y-h-d*.52-5,'#f5c9976e',.8);
 for(let k=3;k<w-3;k+=7){ctx.fillStyle='#30484c';ctx.fillRect(x+k,y-h+3,4,5);ctx.fillStyle='#f7cf7d';ctx.fillRect(x+k+.8,y-h+3.6,2.5,2);}
}
function cargo(x,y,w,c){block(x+1,y+1,w,7,6,'#425b58','#475a56','#37454a');block(x,y,w,7,7,c,c,'#37505a');for(let j=2;j<w;j+=3)segment(x+j,y-5,x+j,y-1,'#172f365e',.8)}
function crane(x,y,reverse,p){
 ctx.save();ctx.translate(x,y);ctx.scale(reverse?-1:1,1);block(-5,1,13,6,3,p.light,p.edge,p.wall);
 for(const x of [-2,4]){segment(x,-2,x+1,-35,'#584e4d',3);segment(x-1,-1,x,-34,'#dd9b68',1)}
 for(let k=0;k<4;k++)segment(-1,-5-k*7,5,-12-k*7,'#bf8b68',1.1);
 block(-6,-32,12,5,5,'#ecd29b','#cf9c71','#796a62');segment(1,-37,26,-48,'#6b5550',4);segment(1,-37,26,-48,'#edab71',1.7);segment(3,-42,25,-49,'#daaa7c',1);segment(25,-48,25,-36+Math.sin(ambient*.7)*2,'#3b4b4e',.8);ctx.restore();
}
function renderYard(){
 const p=ports[idx];ctx.fillStyle=p.water;ctx.fillRect(0,0,W,H);
 for(let i=0;i<100;i++){const x=(i*53+ambient*2.5)%W,y=(i*71)%H;segment(x,y,x+2+i%6,y,p.waves+'88',.8)}
 // A layered toy harbour plinth; the two water channels leave clear space at the points.
 const shore=[[-4,12],[71,12],[92,25],[152,25],[158,-6],[217,-6],[217,14],[305,14],[323,28],[361,28],[361,335],[-4,335]];
 poly(shore.map(([x,y])=>[x+2,y+6]),p.wall);poly(shore.map(([x,y])=>[x,y+2]),p.edge);poly(shore,p.ground);
 const quay=[[0,188],[31,188],[48,206],[48,227],[36,239],[0,239]];poly(quay,p.wall);poly(quay.map(([x,y])=>[x-3,y+3]),p.water);
 for(let i=0;i<260;i++){const x=(i*97+47)%W,y=(i*67+19)%H;if(y<34||x<45&&y>188&&y<240)continue;ctx.fillStyle=i%3?p.light+'5c':p.wall+'32';ctx.fillRect(x,y,1+i%4,1)}
 // Embanked road with service lane and a pier bridge across the inlet.
 poly([[0,100],[78,100],[86,105],[0,105]],p.edge);for(let j=2;j<76;j+=11)segment(j,102,j+4,102,'#c8cbb384',.7);
 for(const [x,y,w,d,h,col] of [[0,55,30,16,13,p.roof],[38,67,23,14,11,p.cold],[285,69,30,17,14,p.roof],[310,91,25,16,18,p.cold],[3,157,25,14,12,p.cold],[150,203,31,15,13,p.roof],[186,213,20,10,8,p.cold],[-3,273,24,14,11,p.roof],[316,236,27,13,12,p.cold]])shed(x,y,w,d,h,col,p);
 for(const [x,y,c] of [[49,45,'#ca7958'],[52,52,'#578397'],[23,85,'#c8a670'],[296,100,'#d39c63'],[320,110,'#75a9a4'],[5,177,'#be795b'],[8,184,'#ddb473'],[154,222,'#739995'],[172,231,'#cca56b'],[326,217,'#b57d68']])cargo(x,y,15,c);
 for(const [x,y] of [[32,41],[181,188],[329,62]]){block(x,y,4,3,16,'#e8c59a','#ad7158','#795b54');ctx.fillStyle='#eee0bb';ctx.fillRect(x,y-13,4,2);for(let j=0;j<4;j++){const a=(ambient*.36+j*.24)%1;ctx.fillStyle='#f6dec1'+Math.round(65*(1-a)).toString(16).padStart(2,'0');ctx.beginPath();ctx.arc(x+3+a*9,y-17-a*19,1.4+a*3,0,7);ctx.fill()}}
 crane(22,135,false,p);crane(338,164,true,p);
 const boatX=14+Math.sin(ambient*.18)*7;poly([[boatX-9,217],[boatX+9,217],[boatX+12,214],[boatX+7,219],[boatX-6,220]],'#354b53');block(boatX-4,216,7,3,3,'#e5c993','#bf8b64','#966d5a');
 for(const [x,y] of [[89,47],[288,116],[31,252],[217,201],[145,241],[341,189]]){block(x,y,2,2,4,'#ba996e','#735f48','#64573f');for(let j=0;j<3;j++)block(x-3+j,y-4-j*3,8-j*2,4,3,j===2?'#acc188':'#7fa27c','#5f846a','#426858')}
}
