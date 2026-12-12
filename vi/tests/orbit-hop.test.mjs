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
