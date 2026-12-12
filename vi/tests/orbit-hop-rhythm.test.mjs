import test from 'node:test';
import assert from 'node:assert/strict';
import {RHYTHM_SPEED,RHYTHM_BEAT,RHYTHM_PASS,COUNT_IN,makeRhythmCourse,playRhythmBeat} from '../assets/js/orbit-hop-rhythm.mjs';

test('original motif has a fixed beat, two lead-in pulses and a solvable two-lane course',()=>{
 const course=makeRhythmCourse();
 assert.equal(course.length,16);
 assert.equal(RHYTHM_PASS,12);
 assert.equal(COUNT_IN.length,2);
 assert.ok(Math.abs((course[0][0].t-COUNT_IN[1])/RHYTHM_SPEED-RHYTHM_BEAT)<1e-9);
 const notes=course.flat();
 assert.deepEqual(new Set(notes.map(note=>note.r)),new Set([132,190]));
 assert.ok(new Set(notes.map(note=>note.frequency)).size>=7);
 for(let i=1;i<notes.length;i++)assert.ok(Math.abs((notes[i].t-notes[i-1].t)/RHYTHM_SPEED-RHYTHM_BEAT)<1e-9);
 assert.deepEqual(makeRhythmCourse(),course);
});

test('only matching a note lane plays its exact pitch and increases hits',()=>{
 const run={played:0,hits:0};
 const [first,second,third]=makeRhythmCourse().flat();
 assert.equal(playRhythmBeat(run,first,first.r),first.frequency);
 assert.equal(playRhythmBeat(run,second,second.r-58),null);
 assert.equal(playRhythmBeat(run,third,third.r+21),null);
 assert.deepEqual(run,{played:3,hits:1});
});

import {makeRhythmBacking,rhythmBeatPhase} from '../assets/js/orbit-hop-rhythm.mjs';

test('accompaniment is independent of the player and has a beat and offbeat for all 16 notes',()=>{
 const notes=makeRhythmCourse().flat();
 const track=makeRhythmBacking();
 assert.equal(track.length,32);
 assert.equal(track.filter(event=>event.accent).length,4);
 for (const [i,note] of notes.entries()){
  assert.equal(track[i*2].t,note.t);
  assert.ok(track[i*2].bass>=60&&track[i*2].bass<=130);
  assert.ok(Math.abs(track[i*2+1].t-note.t-RHYTHM_SPEED*RHYTHM_BEAT*.5)<1e-9);
  assert.equal(track[i*2+1].bass,undefined);
 }
 const next=notes[1].t;
 assert.equal(rhythmBeatPhase(0,next),0);
 assert.ok(Math.abs(rhythmBeatPhase((notes[0].t+next)/2,next)-.5)<1e-9);
 assert.equal(rhythmBeatPhase(next,next),1);
});
