'use strict';
const ink='#282746',paper='#ffde97';
function cut(g,path,fill,outline=ink,weight=3){
 const shape=new Path2D(path);g.lineJoin='round';g.lineCap='round';g.fillStyle=fill;g.fill(shape);if(outline){g.strokeStyle=outline;g.lineWidth=weight;g.stroke(shape)}
}
function disc(g,x,y,rx,ry,color,edge=null,line=2){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=line;g.stroke()}
}
function owlPuppet(g,time,hit){
 const sway=Math.sin(time*1.9),blink=Math.cos(time*1.4)>.996?.16:1;
 for(const side of [-1,1]){
  g.save();g.scale(side,1);g.translate(30,7);g.rotate((sway*.045+hit*.35)*side);
  cut(g,'M-10-10 Q1-23 17-16 Q27-10 39-20 Q37-5 27 3 Q37 0 43-3 Q37 12 23 16 L36 14 Q24 31 5 33 L12 22 Q-4 28-10 21Z','#ba5c4d');
  cut(g,'M0-7 Q15-8 27-12 Q21-3 9 1 Q20 0 26-2 Q19 8 6 10 L16 9 Q6 17-3 17Z','#f3a356',null);
  g.restore();
 }
 cut(g,'M-32 5 Q-22-13 0-13 Q29-13 35 10 L43 42 L27 37 L30 50 L12 41 L5 49 L-5 40 L-23 49 L-21 39 L-39 44Z','#3e848a');
 cut(g,'M-24 9 Q1 18 22 8 Q21 31 2 40 Q-18 34-24 9Z','#ffe0a0');for(let j=0;j<3;j++)cut(g,'M-5 0 L0 3 L5 0 L0 7Z','#d7955c',null),g.translate(0,0);
 for(const x of [-16,16]){g.save();g.translate(x,42);cut(g,'M-6-3 L6-3 L8 5 Q16 6 17 10 L-8 10Z','#e5aa55');g.restore()}
 g.save();g.translate(0,-11+Math.sin(time*2)*1.5);g.rotate(sway*.035);
 cut(g,'M-41-24 Q-31-22-23-16 Q-12-28 1-26 Q16-27 26-17 L41-28 Q43-8 34 4 Q37 21 16 27 Q0 31-20 25 Q-40 22-37 5Z','#f6bd6b');
 cut(g,'M-41-23 Q-33-19-24-16 Q-17-23-3-23 L-8-16 L4-22 L11-16 L20-19 Q28-18 38-24 Q36-10 27-6 Q14-10 1-1 Q-14-12-28-7Z','#be6852',null);
 for(const side of [-1,1]){g.save();g.scale(side,1);g.translate(15,1);disc(g,0,0,14,12*blink,'#fff4d6',ink);disc(g,-2,1,6,7*blink,'#387c83',ink);disc(g,-3,1,2.5,3.9*blink,ink);disc(g,-4,-1,1.5,1.5,'#fff5da');cut(g,'M-13-4 Q0-13 16-11 L10-5 Q-3-7-13-1Z','#765075',ink,1.6);g.restore()}
 cut(g,'M-6 8 Q0 3 7 8 L1 18Z','#e78146',ink,2);cut(g,'M-10-23 L-6-37 L0-30 L6-39 L10-23Z','#fac45c');disc(g,0,-27,3,3,'#70d0bc');g.restore();
}
function serpentPuppet(g,time,hit){
 const wave=Math.sin(time*2.1);cut(g,'M-29 30 C-70 25-60 0-27 4 C2 6 48 34 23 41 C-1 46-34 31-14 23 C0 16 31 21 45 13 C53 30 31 48 3 50 C-37 51-52 36-29 30Z','#4ca994');
 cut(g,'M-28 31 Q-8 46 20 43 Q35 41 43 30 Q39 45 14 49 Q-11 51-29 37Z','#bad17f',null);
 for(const side of [-1,1]){g.save();g.scale(side,1);g.rotate(wave*.06+hit*.18);
 cut(g,'M-4 36 C32 32 35 15 21 1 C9-10 8-22 14-33 L27-35 C19-19 29-13 37-3 C57 24 32 42 4 44Z','#48a187');
 cut(g,'M12 30 Q36 22 26 5 Q19-3 17-10 Q22-4 29 2 Q48 24 15 37Z','#a9ce80',null);
 g.save();g.translate(19,-25+wave*(side===1?3:-3));cut(g,'M-16-1 Q-20-16-8-20 L-13-31 L0-25 L4-34 L10-23 L20-26 L18-15 Q33-10 30-1 L15 7 Q4 15-10 6Z','#84c999');
 cut(g,'M-16-12 L-24-22 L-15-21 L-14-32 L-4-23 L1-31 L7-19 L14-23 L14-13Z','#eb806d');
 disc(g,7,-6,8.4,6,paper,ink);disc(g,9,-6,2.4,4,ink);cut(g,'M10 2 Q21 4 31-1 Q27 9 14 9Z','#75485a',ink,1.5);
 cut(g,'M22 3 L24 7 L26 2Z','#fff0c8',null);
 for(let k=0;k<3;k++)disc(g,-9+k*4,0+k%2*2,1.1,1.1,'#3f7c7a');g.restore();g.restore()}
}
function regentPuppet(g,time,hit){
 const sway=Math.sin(time*2)*.05;
 cut(g,'M-19 4 Q-42 3-52 31 Q-59 40-68 38 Q-55 55-32 40 Q-24 53-4 44 Q13 52 33 42 Q45 49 59 41 Q46 37 45 22 Q40 8 20 3Z','#a94866');
 cut(g,'M-15 6 Q0 15 16 6 L29 42 L17 38 L12 50 L-1 43 L-15 51 L-18 38 L-33 44Z','#ef8b6d');
 cut(g,'M-4 10 L5 10 L10 43 L0 50 L-6 40Z','#f2c56a');for(const side of [-1,1]){g.save();g.scale(side,1);g.rotate(sway+hit*.17);cut(g,'M19 7 Q36 0 48-15 Q50 0 41 8 L51 5 Q46 17 30 22 L23 19Z','#c7b2ab');cut(g,'M29 8 L44-6 L36 9Z','#fff0bd',null);g.restore()}
 g.save();g.translate(0,-13);g.rotate(sway*.8);for(let k=0;k<10;k++){g.save();g.rotate(k*Math.PI/5);cut(g,'M-4-26 L0-42 L5-26Z','#eca965',ink,2);g.restore()}
 disc(g,0,0,28,29,'#f5a965',ink,3);disc(g,1,0,22,23,'#494365',ink);cut(g,'M-15-7 Q-5-3-1 1 L-5 5 Q-12 1-15-7Z','#ffca8a',null);cut(g,'M15-7 Q6-3 2 1 L6 5 Q12 1 15-7Z','#ffca8a',null);
 cut(g,'M-25-19 L-29-37 L-14-30 L-9-45 L0-34 L10-49 L17-32 L29-38 L25-18 Q0-28-25-19Z','#f6c16a');disc(g,3,-33,4,5,'#cb6078',ink,1.5);g.restore();
}
function sigilArt(g,id,scale){
 g.save();g.scale(scale,scale);const hue=['#f0a657','#8acac0','#cb8fbe'][id];
 if(id===0){for(let k=0;k<8;k++){g.save();g.rotate(k*Math.PI/4);cut(g,'M-2-9 L0-14 L2-9Z',hue,ink,1);g.restore()}disc(g,0,0,8.5,8.5,hue,ink,1.8);disc(g,-2,-2,2.5,2.5,'#ffe5a6')}
 if(id===1)cut(g,'M5-12 Q-12-7-7 5 Q-2 14 10 5 Q7 14-3 13 Q-15 13-15 1 Q-16-10-4-13Z',hue,ink,1.8);
 if(id===2)cut(g,'M0-15 L4-5 L14-3 L7 4 L9 14 L0 9 L-9 14 L-7 4 L-14-3 L-4-5Z',hue,ink,1.8);g.restore();
}
function cardArt(g,id){
 const kind=['wall','tide','prism','veil'].includes(id)?1:['spark','nova'].includes(id)?2:0;
 const palette=[['#f7bb6a','#e77f61'],['#a8d6bb','#69a9a4'],['#dab3d4','#aa739f']][kind];g.fillStyle=palette[1];g.fillRect(0,0,150,63);
 for(let i=0;i<21;i++){disc(g,(i*37+3)%150,(i*47+9)%63,1.4,1.4,palette[0])}g.translate(78,30);g.rotate(-.12);
 if(kind===0){cut(g,'M-30 19 L12-21 L29-25 L23-8 L-21 23Z','#fff3c5',ink,2.5);cut(g,'M-19 12 L-9 22 L-13 26 L-23 17Z','#695177',ink,2);cut(g,'M-25 15 L-16 21 L-32 33 L-38 28Z','#b68158',ink,2);cut(g,'M-20 1 Q-9-10 2-12 L15-25 Q5-21 3-28 Q-2-17-13-17Z','#f4d16d',null)}
 else if(kind===1){cut(g,'M0-23 Q10-16 23-15 Q25 7 0 24 Q-21 16-24-12 Q-8-14 0-23Z','#366f78',ink,3);cut(g,'M0-17 Q7-12 17-10 Q17 4 0 16 Q-15 9-17-8Z','#9bd0b7','#dec991',2);g.scale(.64,.64);sigilArt(g,1,1)}
 else{cut(g,'M-17 15 L-23 4 L-14-3 L12-3 L21 5 L14 17Z','#e9bc6c',ink,2.8);cut(g,'M-8-3 Q-16-13-6-20 Q-6-12 0-16 Q7-19 7-30 Q23-13 7-3Z','#ffe7b6',ink,2);disc(g,0,9,5,5,'#d979a6',ink)}
}
