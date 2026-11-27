import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,validRelease,newerRelease,canApplyUpdate,fetchRelease,updateURL,watchAppUpdates} from '../updates.js';
import {APP_VERSION} from '../version.js';
const newer={version:APP_VERSION.split('.').map((v,i)=>i===2?Number(v)+1:v).join('.'),build:'next-build'};
const current={version:APP_VERSION,build:'current-build'};
function fixture({release=current,href='https://100ratings.github.io/predify/#settings',fetcher,prepare,safe=true}={}){
 const events=new Map(),winEvents=new Map(),navigations=[];let calls=0,time=1000;
 const element=()=>({textContent:'',disabled:false,classList:{toggle(){}}});
 const elements={versionLabel:element(),button:element(),checkButton:element(),status:element()};
 const doc={hidden:false,addEventListener:(e,fn)=>events.set(e,fn),removeEventListener:e=>events.delete(e)};
 const win={addEventListener:(e,fn)=>winEvents.set(e,fn),removeEventListener:e=>winEvents.delete(e)};
 const net={onLine:true},state={safe};
 const controller=watchAppUpdates({...elements,doc,win,net,page:{href},now:()=>time,canReload:()=>state.safe,fetcher:async()=>{calls++;return fetcher?fetcher():release;},prepare:prepare||async function(){},navigate:url=>navigations.push(url)});
 return {...elements,doc,winEvents,events,net,state,controller,navigations,get calls(){return calls;},set time(value){time=value;}};
}
test('release versions compare numerically, reject malformed values and never downgrade',()=>{
 assert.equal(compareVersions('1.10.0','1.9.9'),1);assert.equal(compareVersions('2.0.0','1.99.99'),1);
 assert.equal(newerRelease({version:'1.2.0'},'1.2.0'),false);assert.equal(newerRelease({version:'1.1.0'},'1.2.0'),false);
 assert.equal(newerRelease({version:'1.2.1'},'1.2.0'),true);
 assert.deepEqual(validRelease({version:'1.2.0'}),{version:'1.2.0',build:'1.2.0'});
 for(const value of [{version:'1.2',build:'123'},{version:'1.2.0',build:'https://example.org'},null])assert.throws(()=>validRelease(value));
 assert.equal(canApplyUpdate({latest:newer}),true);
 for(const change of [{online:false},{busy:true},{safe:false}])assert.equal(canApplyUpdate({latest:newer,...change}),false);
});
test('version fetch bypasses cache and cache-busting URL preserves the app origin and location',async()=>{
 let request;
 await fetchRelease({base:'https://100ratings.github.io/predify/?test=1#settings',time:123,fetcher:async(url,options)=>{request={url,options};return {ok:true,json:async()=>current};}});
 assert.equal(request.url,'https://100ratings.github.io/predify/version.json?_=123');assert.equal(request.options.cache,'no-store');
 const url=new URL(updateURL('https://100ratings.github.io/predify/?test=1#settings',newer,123));
 assert.equal(url.origin,'https://100ratings.github.io');assert.equal(url.hash,'#settings');assert.equal(url.searchParams.get('test'),'1');
 assert.equal(url.searchParams.get('v'),newer.version);assert.equal(url.searchParams.get('t'),'123');assert.equal(url.searchParams.get('app-update'),newer.build);
});
test('startup checks once, same version does not reload, foreground and online events never check',async()=>{
 const f=fixture();await f.controller.ready;assert.equal(f.calls,1);assert.equal(f.navigations.length,0);assert.equal(f.status.textContent,'Atualizado');
 f.doc.hidden=true;f.events.get('visibilitychange')();f.doc.hidden=false;f.events.get('visibilitychange')();
 f.winEvents.get('online')();f.winEvents.get('offline')();assert.equal(f.calls,1);assert.equal(f.navigations.length,0);
 assert.equal(f.events.has('pageshow'),false);
});
test('untouched startup with a newer version refreshes the service worker then reloads only once',async()=>{
 let preparations=0;const f=fixture({release:newer,prepare:async()=>{preparations++;}});await f.controller.ready;
 assert.equal(f.calls,1);assert.equal(preparations,1);assert.equal(f.navigations.length,1);
 const stale=fixture({release:newer,href:f.navigations[0]});await stale.controller.ready;assert.equal(stale.navigations.length,0);assert.match(stale.status.textContent,/ainda não carregou/);
});
test('manual verification enables the update button without reload, apply uses existing result',async()=>{
 let release=current;const f=fixture({fetcher:()=>release});await f.controller.ready;release=newer;
 await f.checkButton.onclick();assert.equal(f.calls,2);assert.equal(f.navigations.length,0);assert.equal(f.button.disabled,false);assert.equal(f.status.textContent,'Nova versão disponível');
 await f.button.onclick();assert.equal(f.navigations.length,1);assert.equal(f.calls,2);
});
test('slow startup cannot reload after interaction, backgrounding, a session start or a preparation delay',async()=>{
 for(const scenario of ['input','hidden','unsafe','late']){
  let resolve;const f=fixture({fetcher:()=>new Promise(r=>{resolve=r;})});await Promise.resolve();
  if(scenario==='input')f.events.get('pointerdown')();
  if(scenario==='hidden'){f.doc.hidden=true;f.events.get('visibilitychange')();f.doc.hidden=false;}
  if(scenario==='unsafe')f.state.safe=false;
  if(scenario==='late')f.time=5000;
  resolve(newer);await f.controller.ready;assert.equal(f.navigations.length,0,scenario);assert.equal(f.calls,1);
 }
 let f;f=fixture({release:newer,prepare:async()=>{f.events.get('keydown')();}});await f.controller.ready;assert.equal(f.navigations.length,0);
 const oauth=fixture({release:newer,href:'https://100ratings.github.io/predify/?code=auth&state=state'});await oauth.controller.ready;assert.equal(oauth.navigations.length,0);
});
test('network failure or invalid release leaves the app usable and manual checks do not overlap',async()=>{
 for(const fetcher of [()=>{throw Error('offline');},()=>({version:'broken'})]){
  const f=fixture({fetcher});await f.controller.ready;assert.equal(f.navigations.length,0);assert.equal(f.button.disabled,true);assert.equal(f.checkButton.disabled,false);assert.notEqual(f.status.textContent,'Atualizado');
 }
 let resolve;const f=fixture({fetcher:()=>new Promise(r=>{resolve=r;})});await Promise.resolve();
 const one=f.controller.check(),two=f.controller.check();assert.equal(one,two);assert.equal(f.calls,1);
 resolve(current);await f.controller.ready;assert.equal(f.checkButton.disabled,false);
});
