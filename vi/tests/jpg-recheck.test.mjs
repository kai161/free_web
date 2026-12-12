import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as range from '../assets/js/jpg-range-core.mjs';

test('JPG limits carry only exact decimal-byte bounds in a URL fragment', () => {
  assert.equal(range.compressionFragment('20,001','500.123'), '#jpg-range=20001,500123');
  assert.deepEqual(range.readCompressionFragment('#jpg-range=20001,500123'), {low:'20.001',high:'500.123'});
  assert.deepEqual(range.readCompressionFragment('#jpg-range=0,10240'), {low:'0',high:'10.24'});
});

test('compression handoff rejects unsupported, reversed and malformed limits', () => {
  for (const value of ['', '#other', '#jpg-range=20000,19999',
    '#jpg-range=0,10239', '#jpg-range=0,31457281', '#jpg-range=0,25000,x']) {
    assert.equal(range.readCompressionFragment(value), null);
  }
  assert.equal(range.compressionFragment('wrong','500'), null);
  assert.equal(range.compressionFragment('0','10.239'), null);
  assert.equal(range.compressionFragment('0','31457.281'), null);
});
