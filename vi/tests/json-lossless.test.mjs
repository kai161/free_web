import test from 'node:test';
import assert from 'node:assert/strict';
import {formatJson,minifyJson,inspectJson} from '../assets/js/json-formatter-core.mjs';

const cases=[
  ['{"id":9007199254740993,"balance":0.12345678901234567890,"tiny":1e-400,"huge":1e400,"signed":-0}', 'number tokens'],
  ['{"2":1,"1":2,"a":3,"a":4}', 'key order and repeated names'],
  [String.raw`{"text":"\u0041\\\n\/","unicode":"你好","empty":"  \t "}`, 'string and escapes'],
  ['[[[],{}],true,false,null,3.1400,8E+012]', 'mixed values'],
  ['-900719925474099312345678901234567890', 'number at root'],
];
for(const [source,label] of cases){
  test('preserves '+label,()=>{
    assert.equal(minifyJson(source),source);
    for(const width of [2,4])assert.equal(minifyJson(formatJson(source,width)),source);
  });
}
test('matches expected indentation',()=>assert.equal(formatJson(' { "a" : [ {} , 2 ] } '),'{\n  "a": [\n    {},\n    2\n  ]\n}'));
test('does not accept invalid JSON',()=>{
 for(const value of ['','{"x":01}','{"x":NaN}','{"x":1,}','[1 2]','{"x":"\\z"}','\u00a0null']){
  assert.throws(()=>minifyJson(value),SyntaxError);
  assert.equal(inspectJson(value).valid,false);
 }
});
test('deep valid input still validates and minifies; expanded output is capped',()=>{
 const deep='['.repeat(12000)+'0'+']'.repeat(12000);
 assert.equal(inspectJson(deep).nodeCount,12001);
 assert.equal(minifyJson(deep),deep);
 assert.throws(()=>formatJson(deep,4),/json_output_too_large/);
});
test('5 MiB string is unchanged',()=>{const input='"'+'a'.repeat(5*1024*1024-2)+'"';assert.equal(minifyJson(input),input)});
