import test from 'node:test';
import assert from 'node:assert/strict';
import {CLEAR_TRACK_SECONDS,clearTrackSpikes,nextClearTrackWave,makeReplayCourse,nextWave,speedAt} from '../assets/js/orbit-hop-core.mjs';
test('clears approaching hazards on only the original track during the full 3 active seconds',()=>{
 const near={danger:true,r:132,t:1.1},far={...near,t:2},other={...near,r:190},star={...near,danger:false};
 assert.equal(CLEAR_TRACK_SECONDS,3);
 assert.deepEqual(clearTrackSpikes({lane:132,left:3},[near,far,other,star],1),[near]);
 assert.deepEqual(clearTrackSpikes({lane:132,left:0},[near],1),[]);
 assert.deepEqual(clearTrackSpikes({lane:132,left:2},[{...near,gone:true}],1),[]);
});
test('tutorial preserves the first six waves then offers a track-clear pickup before two avoidable spikes',()=>{
 const seed=42,c=makeReplayCourse(seed),b=makeReplayCourse(seed);
 const waves=Array.from({length:30},()=>nextClearTrackWave(c));
 assert.deepEqual(waves.slice(0,6),Array.from({length:6},()=>nextWave(b)));
 const [pickup]=waves[6];assert.equal(pickup.clearTrack,true);
 for(const w of waves.slice(7,9)){
   const spike=w.find(o=>o.danger), star=w.find(o=>!o.danger);
   assert.equal(spike.r,pickup.r);assert.notEqual(star.r,pickup.r);
   assert((spike.t-pickup.t+.34)/speedAt(pickup.t)<3);
 }
 assert(waves[24][0].clearTrack);
 assert.deepEqual(waves,Array.from({length:30},()=>nextClearTrackWave(repeat)));
});
const repeat=makeReplayCourse(42);
