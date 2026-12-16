import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { sanitizeAnalyticsEvent, compressorEvent, createCompressionRun } from '../assets/js/analytics-core.mjs';
const origin='https://vi.freetools.best';
const context={origin,referrer:'',eventsEnabled:true};
test('pageview strips query, fragment and unexpected properties; unknown paths fail closed',()=>{
 assert.deepEqual(sanitizeAnalyticsEvent({type:'pageview',url:origin+'/nen-anh.html?name=private.jpg#secret',secret:'text'},context),{type:'pageview',url:origin+'/nen-anh.html'});
 for(const url of ['garbage',origin+'/secret-name', 'https://other.example/nen-anh.html','https://name:password@vi.freetools.best/nen-anh.html',origin+'/docx-font-repair/index.html'])assert.equal(sanitizeAnalyticsEvent({type:'pageview',url},context),null);
});
test('potentially sensitive incoming referrers suppress analytics, not tools',()=>{
 for(const referrer of ['https://source.example/private-name?secret=1','https://source.example/#secret','invalid','https://u:p@source.example/'])assert.equal(sanitizeAnalyticsEvent({type:'pageview',url:origin+'/'},{...context,referrer}),null);
 for(const referrer of ['', 'https://source.example/'])assert.ok(sanitizeAnalyticsEvent({type:'pageview',url:origin+'/'},{...context,referrer}));
});
test('only fixed enums are emitted, no filenames, sizes, arbitrary errors or values',()=>{
 const event=compressorEvent('image_compress_completed',{target:'custom',format:'image/jpeg',metTarget:true,fileName:'private.jpg',value:'secret',stack:'private text'});
 assert.deepEqual(event,{name:'image_compress_completed',data:{target:'custom',format:'jpg',result:'met'}});
 assert.equal(compressorEvent('private name',{}),null);
 assert.deepEqual(compressorEvent('image_compress_failed',{target:'private',format:'private',reason:'private stack'}),{name:'image_compress_failed',data:{target:'unknown',format:'unknown',reason:'processing'}});
});
test('custom events default off; beforeSend rejects unexpected event names and strips extra properties',()=>{
 const payload=compressorEvent('image_compress_completed',{target:'200kb',format:'image/jpeg',metTarget:false});
 const event={type:'event',url:origin+'/nen-anh.html?secret=x',payload:{...payload,data:{...payload.data,fileName:'secret'}},__cdp:'private'};
 assert.equal(sanitizeAnalyticsEvent(event,{origin,referrer:''}),null);
 assert.deepEqual(sanitizeAnalyticsEvent(event,context),{type:'event',url:origin+'/nen-anh.html',payload});
 assert.equal(sanitizeAnalyticsEvent({...event,payload:{name:'private',data:{}}},context),null);
 assert.equal(sanitizeAnalyticsEvent({...event,type:'identify'},context),null);
});
test('one start/terminal event per attempt; one download request per completed result',()=>{
 const events=[];const run=createCompressionRun(e=>events.push(e),{target:'100kb',format:'image/webp'});
 run.download();run.complete(false);run.complete(true);run.fail('processing');run.download();run.download();
 assert.deepEqual(events.map(e=>e.name),['image_compress_started','image_compress_completed','image_download_requested']);
 assert.equal(events[2].data.result,'unmet');
 run.cancel();run.download();assert.equal(events.length,3);
});
test('failure, cancellation, separate attempts and broken analytics cannot produce false success',()=>{
 const events=[];const emit=e=>events.push(e);
 const a=createCompressionRun(emit,{target:'custom',format:'image/png'});a.fail('dimensions');a.fail('processing');a.complete(true);a.download();
 const b=createCompressionRun(emit,{});b.cancel();b.complete(true);b.fail('processing');b.download();
 const c=createCompressionRun(emit,{});c.complete(true);c.download();
 assert.deepEqual(events.map(e=>e.name),['image_compress_started','image_compress_failed','image_compress_started','image_compress_started','image_compress_completed','image_download_requested']);
 assert.doesNotThrow(()=>{const r=createCompressionRun(()=>{throw new Error('blocked');},{});r.complete(true);r.download();});
});

test('both game pages allow path-only views but no gameplay or custom events',()=>{
 for(const path of ['/orbit-hop.html','/orbit-hop-vi.html']){
  const url=origin+path+'?score=15&challenge=private#round';
  const view={type:'pageview',url,score:15};
  assert.deepEqual(sanitizeAnalyticsEvent(view,context),{type:'pageview',url:origin+path});
  assert.equal(sanitizeAnalyticsEvent(view,{...context,referrer:'https://source.example/private?score=15'}),null);
  assert.equal(sanitizeAnalyticsEvent({type:'event',url,payload:{name:'image_compress_started',data:{}}},context),null);
  assert.equal(sanitizeAnalyticsEvent({type:'event',url,payload:{name:'game_started',data:{score:15}}},context),null);
 }
});

test('each newly measured tool accepts path-only views and rejects all custom events', () => {
 const paths = ['/kiem-tra-anh-the-200kb.html', '/doi-kich-thuoc-logo-128x128.html', '/kiem-tra-ten-tep-ho-so.html', '/kiem-tra-dung-luong-tep-dinh-kem.html', '/kiem-tra-jsonl.html', '/kiem-tra-kich-thuoc-anh.html', '/kiem-tra-dung-luong-jpg.html'];
 for (const path of paths) {
  const url=origin+path+'?filename=private.pdf&utm_source=private#value';
  assert.deepEqual(sanitizeAnalyticsEvent({type:'pageview',url,secret:'private'},context),{type:'pageview',url:origin+path});
  assert.equal(sanitizeAnalyticsEvent({type:'pageview',url},{...context,referrer:'https://example.org/private?value=secret'}),null);
  assert.equal(sanitizeAnalyticsEvent({type:'event',url,payload:{name:'image_compress_started',data:{}}},context),null);
 }
});

test('SaigonFabric guide admits only clean pageviews with safe referrers', () => {
 const path = '/saigonfabric-2027.html', url = origin + path;
 for (const referrer of ['', 'https://google.com/', 'https://cn.sggp.org.vn/']) {
  assert.deepEqual(sanitizeAnalyticsEvent({type:'pageview',url:url+'?note=private#contact',note:'private'}, {...context,referrer}), {type:'pageview',url});
 }
 for (const referrer of ['https://cn.sggp.org.vn/article', 'https://cn.sggp.org.vn/?q=private']) {
  assert.equal(sanitizeAnalyticsEvent({type:'pageview',url}, {...context,referrer}), null);
 }
 assert.equal(sanitizeAnalyticsEvent({type:'event',url,payload:{name:'image_compress_started',data:{}}},context),null);
 assert.equal(sanitizeAnalyticsEvent({type:'pageview',url:url+'/preview'},context),null);
});

test('guide sets no-referrer before loading analytics to protect request headers', () => {
 const html = readFileSync(new URL('../saigonfabric-2027.html', import.meta.url), 'utf8');
 const policy = html.indexOf('<meta name="referrer" content="no-referrer">');
 const loader = html.indexOf('src="assets/js/analytics.mjs"');
 assert.ok(policy >= 0 && loader > policy);
});
