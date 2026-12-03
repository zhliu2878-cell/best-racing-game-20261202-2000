import { strict as a } from 'node:assert';
const { Race }=await import('../game/src/race.js');
const { TRACKS,CARS,SEGMENT_LENGTH,TOTAL_LAPS }=await import('../game/src/config.js');
const { findSegment }=await import('../game/src/track.js');
const none={down:()=>false};
const key=(...keys)=>({down:(...codes)=>codes.some(k=>keys.includes(k))});
const dt=1/60;
function pilot(track,car){
 const r=new Race(track,car,7);
 a.equal(r.positionRank(),8);
 for(let i=0;!r.finished&&i<60*130;i++){
   const seg=findSegment(r.track,r.position+SEGMENT_LENGTH*6);
   const target=Math.max(-0.5,Math.min(0.5,seg.curve*.12));
   r.update(dt,{down:(...codes)=>codes.some(k=>k==='ArrowUp'||k==='ArrowLeft'&&r.playerX>target+.15||k==='ArrowRight'&&r.playerX<target-.15||k==='Space'&&r.boost>.9)});
   a.ok(Number.isFinite(r.playerX) && Number.isFinite(r.speed));
   a.ok(r.boost>=0 && r.boost<=1);
 }
 a.ok(r.finished);a.equal(r.lapTimes.length,TOTAL_LAPS);a.ok(Math.abs(r.finishTime*1000-r.lapTimes.reduce((a,b)=>a+b,0))<1e-6);
 a.equal(r.positionRank(),r.standings.findIndex(s=>s.isPlayer)+1);
 return [r.finishTime,r.positionRank(),...r.lapTimes];
}
for(const t of TRACKS)for(const c of CARS){
 const m=pilot(t,c);a.deepEqual(m,pilot(t,c));console.log(t.id,c.id,m[0].toFixed(2),m[1]);
}
{
 const r=new Race(TRACKS[0],CARS[0]);r.opponents=[];
 const size=r.track.length;
 function place(z,l){r.distance=z;r.position=(z+size)%size;r.lap=l;}
 place(size-3,1);r.speed=2600;r.update(dt,key('ArrowUp'));a.equal(r.lap,2);
 place(size+3,2);r.speed=-2600;r.update(dt,key('ArrowDown'));a.ok(r.distance<size);a.equal(r.lap,2);
 r.speed=2600;r.update(dt,key('ArrowUp'));a.ok(r.distance>size);a.equal(r.lap,2);a.equal(r.lapTimes.length,1);
 place(0,1);r.speed=0;r.update(dt,none);a.equal(r.speed,0);
 place(120*SEGMENT_LENGTH-30,1);r.speed=10000;r.playerX=0;r.boost=0;r.update(dt,key('ArrowUp'));a.equal(r.boost,.18);
 const tail=r.track.segments.at(-1);a.equal(tail.p2.world.y,r.track.segments[0].p1.world.y);
}
console.log('9/9 deterministic combinations; reverse lap, pad crossing and loop seam all PASS');
