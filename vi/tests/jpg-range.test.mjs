import test from 'node:test';
import assert from 'node:assert/strict';
import {parseKB,parseRange,checkRange} from '../assets/js/jpg-range-core.mjs';

test('range includes exact lower and upper boundaries in decimal KB',()=>{
 assert.equal(checkRange(19999,'20','500'),'below');
 assert.equal(checkRange(20000,'20','500'),'in-range');
 assert.equal(checkRange(470000,'20','500'),'in-range');
 assert.equal(checkRange(500000,'20','500'),'in-range');
 assert.equal(checkRange(500001,'20','500'),'above');
});
test('custom decimal comma limits are byte-exact and reject ambiguous separators',()=>{
 assert.equal(parseKB('20,001'),20001);
 assert.equal(parseKB(' 1.2 '),1200);
 for(const invalid of ['1 000','1.000,01','1e3','-1','1.0001','']) assert.equal(parseKB(invalid),null);
 assert.equal(checkRange(100,'5','1'),'invalid');
 assert.equal(checkRange(1,'0','0'),'invalid');
});

test('displayed limits preserve decimal meaning and clear invalid ranges',()=>{
 assert.deepEqual(parseRange('0','2.000'),{min:0,max:2000});
 assert.deepEqual(parseRange('0','2000'),{min:0,max:2000000});
 for(const value of ['500.001','500,001']) assert.deepEqual(parseRange('20',value),{min:20000,max:500001});
 for(const value of ['0','2.000,5','','19']) assert.equal(parseRange('20',value),null);
});
