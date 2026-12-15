import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReplayCourse,nextWave,spikeReplayFeedback} from '../assets/js/orbit-hop-core.mjs';
const route=seed=>{const c=makeReplayCourse(seed);return Array.from({length:80},()=>nextWave(c))};
test('same endless route reproduces every wave after practice, different seeds diverge',()=>{
  const first=makeReplayCourse(123);
  for(let n=0;n<27;n++)nextWave(first);
  assert.deepEqual(route(123),route(123));
  assert.notDeepEqual(route(123).slice(6),route(456).slice(6));
  assert.deepEqual(route(123).slice(0,6),route(456).slice(0,6));
});
test('collision feedback identifies the hazard track and intent',()=>{
  assert.deepEqual(spikeReplayFeedback({t:2.4,r:132},190),{t:2.4,r:132,track:'inner',wasLeaving:true});
  assert.deepEqual(spikeReplayFeedback({t:3.4,r:190},190),{t:3.4,r:190,track:'outer',wasLeaving:false});
});
