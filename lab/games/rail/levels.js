'use strict';
const pathOf=s=>s.split(' ').map(v=>[Number(v[0]),Number(v[1])]);
const contractData=[
 ['港口第一单','青崖 · 码头',0,['24 23 22 21 20'],[],['22'],'补好码头前的直线，让一号车驶到北站。'],
 ['绕过风车','青崖 · 风车坡',0,['05 04 14 24 23 22 32 31 30'],['05 04 14 24 34 33 32 31 30'],['04','24','32'],'黄框可以放轨。选轨型，点地块铺设，再点已铺轨旋转。'],
 ['快件先到','红谷 · 汇流台',1,['33 32 31 21 20','05 04 14 13 12 11 21 20'],[],['32','14','11'],'两车一起发车。检查公用站口，让一号快件先抵达。'],
 ['给邮车让路','红谷 · 双层栈桥',1,['03 02 01 11 21 20','42 32 33 23 22 21 20'],['42 32 31 21 20'],['32','23'],'二号车可走两条路。给它选短线，便可能抢在一号前面。'],
 ['山口捷径','雾岭 · 旧采石场',2,['42 32 31 21 20','03 02 01 11 21 20'],['42 32 33 23 22 21 20'],['32','11','22'],'这次一号车从右侧出发。试出一号先到的路线。'],
 ['三线交会','雾岭 · 总货站',2,['41 31 21 20','03 02 01 11 21 20','45 44 34 33 23 22 21 20'],['45 44 43 42 32 22 21 20'],['31','01','44','23'],'合同要求一号、二号、三号依次进站。三个坡口共用北站。']
];
const keys=['N','E','S','W'],delta=[[0,-1],[1,0],[0,1],[-1,0]],key=(x,y)=>x+','+y;
function direction(a,b){return delta.findIndex(v=>v[0]===b[0]-a[0]&&v[1]===b[1]-a[1])}
function makeContract(index){
 const [name,chapter,palette,source,alt,slots,instruction]=contractData[index],paths=source.map(pathOf),all=[...paths,...alt.map(pathOf)],network=new Map();
 for(const points of all)points.forEach((p,j)=>{const k=key(...p);if(!network.has(k))network.set(k,{arms:new Set(),exits:new Map()});const t=network.get(k);if(j)t.arms.add(direction(p,points[j-1]));if(j+1<points.length)t.arms.add(direction(p,points[j+1]));if(j&&j+1<points.length)t.exits.set(direction(p,points[j-1]),direction(p,points[j+1]))});
 return {name,chapter,palette,paths,network,slots:slots.map(v=>[+v[0],+v[1]]),goal:paths[0].at(-1),instruction};
}
