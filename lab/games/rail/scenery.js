'use strict';
function riverAt(px){
 const t=px/(cnv.clientWidth||1);
 return geo.y+geo.sy*([2.84+Math.sin(t*5.5)*.28,2.7+t*.85+Math.sin(t*6.5)*.36,3.66-t*1.10+Math.sin(t*7.1)*.37][stage.palette]);
}
function riverWidth(){return geo.sy*[.45,.67,.51][stage.palette]}
function islandDetails(p,corners,w,h){
 const s=geo.s,river=riverWidth(),ar=stage.palette,top=[],bottom=[];
 for(let j=-1;j<=16;j++){const x=w*j/15,y=riverAt(x);top.push([x,y-river*.50]);bottom.push([x,y+river*.50])}
 g.save();g.beginPath();corners.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
 const bank=[...top,...bottom.slice().reverse()];shape(bank.map(([x,y])=>[x,y+3]),p.light||p.cliff);shape(bank,ar===1?'#995f4c':'#539ca3');
 shape([...top,...top.slice().reverse().map(([x,y])=>[x,y+Math.max(3,river*.23)])],ar===1?'#b1744e':p.shade);
 if(ar===1){shape([...bottom,...bottom.slice().reverse().map(([x,y])=>[x,y-river*.22])],'#71928e')}
 for(let j=0;j<33;j++){const x=((j*63+clockTime*3)%(w+6))-3,base=riverAt(x),y=base+Math.sin(j*2.31)*river*.28;line(x,y,x+2+j%4,y,ar===1?'#d09a6f':'#bce6d5',1)}
 // Two stepped parcels show changes in grade outside the usable rail bed.
 const parcel=[center(-.5,.10),center(.9,.10),center(1.22,.71),center(.43,1.15),center(-.5,.98)];shape(parcel.map(([x,y])=>[x,y+3.1]),p.shade);shape(parcel,ar===0?'#91b78a':ar===1?'#d79565':'#bfcdc4');
 for(let k=0;k<26;k++){const x=(k*69+4)%w,y=(k*97+9)%h;if(Math.abs(y-riverAt(x))<river||y<geo.y-8)continue;const n=ar===0?'#9dae7f':ar===1?'#d19f69':'#c3d0b6';ellipse(x,y,s*.042+(k%3),s*.014+1,n)}
 g.restore();
 // Exposed cliff faces carry strata and broken seams.
 for(let i=0;i<16;i++){const x=geo.x-geo.s*.22+i*(w-geo.s*.65)/15,y=center(0,5.49)[1];line(x,y+geo.s*.07,x+3.5,y+geo.s*.13,p.shade,1.2)}
}
function bridgeBed(points){
 const middle=points[8],dist=Math.abs(middle[1]-riverAt(middle[0]));if(dist>riverWidth()*.5+geo.sy*.38)return;
 const half=geo.s*.125;for(const side of [-1,1]){g.beginPath();points.forEach(([x,y,nx,ny],i)=>{const xx=x+nx*half*side,yy=y+ny*half*side+2;i?g.lineTo(xx,yy):g.moveTo(xx,yy)});g.strokeStyle='#795a47';g.lineWidth=3.3;g.stroke()}
 for(const j of [3,10,15]){const [x,y,nx,ny]=points[j];for(const side of [-1,1]){const px=x+nx*half*side,py=y+ny*half*side;line(px,py+1,px+1,py+6.5,'#785648',1.9)}}
}
function mill(x,y,s,p){g.save();g.translate(x,y);g.scale(s,s);ellipse(2,2,17,5,'#5b725549');prism(-8,0,14,7,16,'#f0d9a7','#e7c99a','#b99d79');shape([[-11,-16],[0,-29],[14,-20],[7,-16]],p.roof,'#88735d',.8);g.fillStyle='#574b45';g.fillRect(-4,-7,5,7);g.translate(0,-17);g.rotate(clockTime*.42);for(let i=0;i<4;i++){g.rotate(Math.PI/2);shape([[0,0],[0,-19],[4,-20],[4,-7]],'#f4d6a3','#977e60',.8);for(let j=0;j<3;j++)line(0,-8-j*3,4,-10-j*3,'#a89979',.7)}ellipse(0,0,2,2,'#855e47');g.restore()}
function beacon(x,y,s,p){g.save();g.translate(x,y);g.scale(s,s);ellipse(5,1,14,4,'#5b715a54');shape([[-7,0],[-4,-22],[4,-22],[8,0]],'#f0ddad','#846f5c',1);shape([[-5,-14],[5,-14],[5.7,-9],[-6,-9]],'#bf6858');prism(-5,-22,10,3,7,'#edd59d','#99b8a0','#678d85');shape([[-8,-28],[0,-36],[9,-29]],p.roof);const k=Math.cos(clockTime*.8);shape([[0,-25],[k*24,-29],[k*26,-24]],'#fff3a554');ellipse(0,-25,2,2,'#fff4ab');g.restore()}
function quarry(x,y,s,p){g.save();g.translate(x,y);g.scale(s,s);for(const [dx,dy,k] of [[-10,0,1],[2,3,.7],[9,-4,.8]]){g.save();g.translate(dx,dy);g.scale(k,k);shape([[-9,0],[-6,-9],[0,-12],[7,-9],[10,0],[4,3]],'#989d99','#697e7f',.8);shape([[-6,-9],[0,-12],[7,-9],[3,-5]],'#d6d6bb');g.restore()}prism(-12,9,13,5,4,p.roof,'#a58261','#735b4a');g.restore()}
function smallPort(x,y,s,p){g.save();g.translate(x,y);g.scale(s,s);prism(-16,0,23,10,9,'#d2bd92','#bb9c70','#927e62');shape([[-18,-9],[8,-9],[14,-17],[-11,-17]],p.roof);for(let i=0;i<3;i++)prism(-12+i*6,-1,4,1,5,'#d9d8ba','#517075','#3e5a5b');for(const [xx,yy,col] of [[10,2,'#b77359'],[13,6,'#70989a'],[6,7,'#c49d6b']])prism(xx,yy,8,3,4,col,col,'#746950');g.restore()}
function coach(x,y,dx,dy,id){
 const sc=geo.s/57,color=['#c28659','#65a2a5','#b689b2'][id];g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx)+Math.PI/2);g.scale(sc,sc);g.fillStyle='#3e494746';g.fillRect(-5.5,-4.5,13,13);prism(-5,7,10,3,11,color,color,'#55615d');for(let j=0;j<3;j++)line(-4,-3+j*3,5,-3+j*3,'#ead4a8',.8);g.restore()
}
function farHarbor(w,h,p){
 const shore=center(0,-.5)[1],ar=stage.palette;
 if(shore<23)return;
 const y=shore*.65;const peaks=[[-15,y+1],[w*.04,y-shore*.17],[w*.09,y-shore*.08],[w*.16,y-shore*.41],[w*.25,y-shore*.11],[w*.33,y-shore*.23],[w*.42,y+1]];
 shape([...peaks,[w*.42,y+5],[-15,y+5]],ar===2?'#8eabb0':'#91b2a1');shape([[w*.11,y-shore*.19],[w*.16,y-shore*.41],[w*.21,y-shore*.24],[w*.18,y-shore*.29],[w*.16,y-shore*.24],[w*.15,y-shore*.29]],ar===2?'#e5e7cf':'#b7c4ac');
 shape([[w*.63,y+4],[w*.70,y-shore*.08],[w*.78,y-shore*.31],[w*.87,y-shore*.07],[w*.94,y-shore*.20],[w+8,y-2],[w+8,y+8]],ar===1?'#b49677':'#a4b6a4');
 const sx=w*.25,sy=y+4;for(let i=0;i<3;i++){const xx=sx+i*7;g.fillStyle='#81968b';g.fillRect(xx,sy-4-i%2*2,5,4+i%2*2);shape([[xx-1,sy-4-i%2*2],[xx+2,sy-7-i%2*2],[xx+6,sy-4-i%2*2]],p.roof)}
 for(let j=0;j<9;j++){const xx=(w*.67+j*w*.027);line(xx,y+10+(j%3)*1.5,xx+7+j%2*4,y+10+(j%3)*1.5,p.foam+'9a',1)}
 const boatX=w*.63+Math.sin(clockTime*.11)*13;shape([[boatX-7,y+13],[boatX+8,y+13],[boatX+5,y+16],[boatX-4,y+16]],'#698a88');line(boatX,y+13,boatX,y+3,'#698580',1);shape([[boatX-1,y+4],[boatX-1,y+12],[boatX-6,y+12]],'#eedbac');
}
