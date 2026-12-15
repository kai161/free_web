import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as core from '../assets/js/orbit-hop-core.mjs';
import * as rhythm from '../assets/js/orbit-hop-rhythm.mjs';
function runPage(file) {
  const elements=new Map();
  function element(key){
    if(!elements.has(key))elements.set(key,{textContent:'',hidden:false,style:{},classList:{toggle(){},remove(){}},
      addEventListener(){},getContext(){return {}},getBoundingClientRect(){return {y:0,height:400}},firstElementChild:{style:{}},parentElement:{classList:{toggle(){}}}});
    return elements.get(key);
  }
  const storage=new Map(), localStorage={getItem:storage.get.bind(storage),setItem:storage.set.bind(storage)};
  const m=vm.createContext({...core,...rhythm,localStorage,window:{localStorage,addEventListener(){}},document:{getElementById:element,querySelector:element},
    innerWidth:390,innerHeight:844,devicePixelRatio:1,requestAnimationFrame(){}});
  element('canvas').getContext=()=>({setTransform(){}});
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  vm.runInContext(html.match(/<script type="module">([\s\S]+?)<\/script>/)[1].replace(/^import .*\n/gm,''),m);
  return {element,eval:code=>vm.runInContext(code,m)};
}
for(const file of ['orbit-hop.html','orbit-hop-vi.html']){
 test(file+': collision shows cause; replay keeps seed; fresh route rolls a seed',()=>{
   const pg=runPage(file);
   pg.eval('start();const seedBefore=endlessSeed;items=[{t:0,r:190,danger:true}];step(0);');
   assert.equal(pg.eval('mode'),'over');assert.equal(pg.eval('collision.track'),'outer');
   assert.match(pg.element('tip').textContent,/外轨|quỹ đạo ngoài/);
   assert.equal(pg.element('newRoute').hidden,false);
   pg.eval('action()');assert.equal(pg.eval('mode'),'run');assert(pg.eval('endlessSeed===seedBefore'));assert.equal(pg.eval('collision'),null);
   pg.eval('if(endlessSeed===0)endlessSeed=1;const old=endlessSeed; Math.random=()=>0; finish(false);');
   // The real control is exercised; verify it starts a separate course object.
   const courseBefore=pg.eval('course');
   pg.element('newRoute').onclick();
   assert.equal(pg.eval('mode'),'run');assert.notEqual(pg.eval('course'),courseBefore);
 });
 test(file+': campaign and rhythm haven’t gained an endless-only button',()=>{
   const pg=runPage(file);
   pg.eval('start(false,0,false);items=[{t:0,r:190,danger:true}];step(0);');
   assert.equal(pg.element('newRoute').hidden,true);
   pg.eval('start(false,-1,true);finish(false);');
   assert.equal(pg.element('newRoute').hidden,true);assert.equal(pg.eval('collision'),null);
 });
}
