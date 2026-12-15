import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIELD_STREAK, speedAt, makeCourse, nextWave, collectStar, missStar, hitSpike } from '../assets/js/orbit-hop-core.mjs';

test('opening starts with a free star, teaches both lanes and rewards the tutorial streak', () => {
  const course = makeCourse(() => .3);
  const intro = Array.from({length:6}, () => nextWave(course));
  assert.deepEqual(intro[0], [{t:.64, r:190, danger:false}]);
  assert.equal(intro.flat().filter(o => !o.danger).length, 5);
  assert.deepEqual(new Set(intro.flat().filter(o => !o.danger).map(o => o.r)), new Set([132,190]));
  assert.equal(intro[2].length, 2);
});

test('every paired obstacle leaves one safe lane, with reaction time even at maximum speed', () => {
  for (const random of [() => 0, () => .26, () => .57, () => .99]) {
    const course = makeCourse(random);
    let last = 0;
    let paired = 0;
    for (let i = 0; i < 160; i++) {
      const wave = nextWave(course);
      const t = wave[0].t;
      assert.ok(t - last >= .64 - 1e-9);
      assert.ok((t - last) / speedAt(1e6) > .30);
      assert.ok(wave.filter(o => o.danger).length <= 1);
      assert.equal(new Set(wave.map(o => o.r)).size, wave.length);
      if (wave.length === 2) paired++;
      last = t;
    }
    assert.ok(paired > 10);
  }
});

test('speed ramps continuously and caps; formations change over time', () => {
  assert.ok(speedAt(0) < speedAt(20));
  assert.ok(speedAt(20) < speedAt(55));
  assert.equal(speedAt(1e6), 2.1);
  const patterns = n => {
    const c = makeCourse(() => n);
    return Array.from({length:35}, () => nextWave(c).map(o => [o.r,o.danger]));
  };
  assert.notDeepEqual(patterns(.12), patterns(.9));
});

test('a complete streak earns one nonstacking shield; the next two hits absorb then end', () => {
  const run = {pts:0, combo:0, shield:false};
  for(let i=0;i<SHIELD_STREAK-1;i++) assert.equal(collectStar(run).charged,false);
  assert.equal(collectStar(run).charged,true);
  assert.equal(run.pts, 10);
  for(let i=0;i<10;i++) collectStar(run);
  assert.equal(hitSpike(run),'blocked');
  assert.equal(run.combo,0);
  assert.equal(run.shield,false);
  assert.equal(hitSpike(run),'over');
});

test('missing a star resets the streak, not a shield that was already earned', () => {
  const run = {pts:1, combo:3, shield:false};
  assert.equal(missStar(run),true);
  assert.equal(run.combo,0);
  assert.equal(collectStar(run).charged,false);
  run.shield=true;
  assert.equal(missStar(run),true);
  assert.equal(run.shield,true);
});

import { DAILY_WAVES, dailyKey, makeDailyCourse, dailyProgress, readDailyRecord, saveDailyRecord } from '../assets/js/orbit-hop-core.mjs';

test('daily layout is stable for that Vietnam date and changes on the next date', () => {
  const prior=dailyKey(Date.parse('2026-12-12T16:59:59Z'));
  const after=dailyKey(Date.parse('2026-12-12T17:00:00Z'));
  assert.equal(prior,'2026-12-12');
  assert.equal(after,'2026-12-13');
  const first=makeDailyCourse(prior), repeated=makeDailyCourse(prior), tomorrow=makeDailyCourse(after);
  assert.deepEqual(first,repeated);
  assert.notDeepEqual(first,tomorrow);
  assert.equal(first.length,DAILY_WAVES);
  assert.equal(dailyProgress(first,first.at(-1)[0].t),DAILY_WAVES-1);
  assert.equal(dailyProgress(first,first.at(-1)[0].t+.20),DAILY_WAVES);
});

test('daily records keep best and clear independently, and do not change endless records', () => {
  const cache=new Map([['orbithigh','40']]);
  const store={getItem:key=>cache.get(key)??null,setItem:(key,v)=>cache.set(key,v)};
  assert.deepEqual(readDailyRecord(store,'2026-12-12'),{best:0,cleared:false});
  saveDailyRecord(store,'2026-12-12',31,false);
  assert.deepEqual(saveDailyRecord(store,'2026-12-12',24,true),{best:31,cleared:true});
  assert.deepEqual(readDailyRecord(store,'2026-12-13'),{best:0,cleared:false});
  assert.equal(cache.get('orbithigh'),'40');
  assert.deepEqual(saveDailyRecord(undefined,'2026-12-12',4,false),{best:4,cleared:false});
});

import { LEVEL_COUNT, makeLevel, levelSpeed, levelProgress, saveLevelClear } from '../assets/js/orbit-hop-core.mjs';

test('authored stages have distinct pacing, a path through each pair and progressively more waves', () => {
  let previousLength=0;
  for(let i=0;i<LEVEL_COUNT;i++){
    const waves=makeLevel(i);
    assert.ok(waves.length>previousLength);
    previousLength=waves.length;
    let last=0;
    for(const wave of waves){
      assert.equal(new Set(wave.map(o=>o.r)).size,wave.length);
      assert.ok(wave.filter(o=>o.danger).length<=1);
      assert.ok((wave[0].t-last)/levelSpeed(i,1e3)>.35);
      last=wave[0].t;
    }
    if(i>0)assert.ok(levelSpeed(i,0)>levelSpeed(i-1,0));
  }
  assert.deepEqual(makeLevel(LEVEL_COUNT),[]);
});

test('stages unlock sequentially, replay never drops progress and unavailable storage does not stop play', () => {
  const data=new Map(), storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  assert.equal(levelProgress(storage),0);
  assert.equal(saveLevelClear(storage,2,0),0);
  assert.equal(saveLevelClear(storage,0,0),1);
  assert.equal(saveLevelClear(storage,1,1),2);
  assert.equal(saveLevelClear(storage,0,2),2);
  assert.equal(levelProgress(storage),2);
  assert.equal(saveLevelClear(undefined,2,2),3);
});

test('fifth stage uses spaced pairs and keeps the older four-stage save rollback compatible', () => {
  assert.equal(LEVEL_COUNT,5);
  const waves=makeLevel(4);
  const gaps=waves.slice(1).map((wave,i)=>+(wave[0].t-waves[i][0].t).toFixed(2));
  assert.deepEqual([...new Set(gaps)].sort(),[0.78,1.3]);
  const data=new Map([['orbit-levels-v1','4']]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.equal(levelProgress(storage),4);
  assert.equal(saveLevelClear(storage,4,4),5);
  assert.equal(data.get('orbit-levels-v1'),'4');
  assert.equal(levelProgress(storage),5);
  assert.equal(saveLevelClear(storage,1,5),5);
  data.set('orbit-levels-v1','3');
  assert.equal(levelProgress(storage),3);
  assert.equal(saveLevelClear(storage,4,3),3);
});

test('fork schedule separates the blue star, pairs alternate stars and keeps one neutral wave', async () => {
  const {makeReplayCourse,nextForkWave}=await import('../assets/js/orbit-hop-core.mjs');
  for(let seed=0;seed<32;seed++){
    const course=makeReplayCourse(seed), waves=Array.from({length:62},()=>nextForkWave(course));
    for(const start of [6,24,42]){
      const [gold,purple]=waves[start+12];
      assert.equal(waves[start][0].clearTrack,true);
      assert.equal(gold.fork,purple.fork);
      assert.equal(gold.r+purple.r,322);
      assert.equal(purple.bonus,3);
      assert.ok((purple.t-waves[start][0].t)/2.1>4.05);
      assert.deepEqual(waves[start+13],[]);
      assert.ok(waves[start+14].some(item=>item.danger&&item.r===purple.r));
    }
  }
});

test('either fork choice counts once; neither resets once; a shield only saves a late retreat once', async () => {
  const {makeReplayCourse,nextForkWave,settleFork}=await import('../assets/js/orbit-hop-core.mjs');
  for(const choice of [-1,0,1]){
    const course=makeReplayCourse(10), [gold,purple]=Array.from({length:19},()=>nextForkWave(course)).at(-1);
    const run={pts:0,combo:3,shield:false};
    const result=settleFork(run,choice===1?purple:gold,choice>=0);
    assert.equal(run.pts,choice<0?0:choice===1?7:4);
    assert.equal(run.combo,choice<0?0:4);
    assert.equal(run.shield,choice>=0);
    assert.equal(settleFork(run,choice===1?gold:purple,false),null);
    assert.equal(run.combo,choice<0?0:4);
    if(result.charged){
      assert.equal(hitSpike(run),'blocked');
      assert.equal(run.combo,0);
      assert.equal(hitSpike(run),'over');
    }
  }
});
