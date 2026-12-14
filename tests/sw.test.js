import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const {version,build}=JSON.parse(readFileSync(new URL('../version.json',import.meta.url),'utf8'));
function fixture(){
 const scope='https://100ratings.github.io/predify/', handlers={},calls=[],data=new Map();
 const response={ok:true,clone(){return this},async text(){return 'app.js?v='+version}};
 const cache={async match(url){return data.get(String(url))},async addAll(reqs){for(const req of reqs)data.set(req.url,response)},async put(url,value){data.set(String(url),value)}};
 const self={registration:{scope},location:{origin:new URL(scope).origin},clients:{async claim(){}},async skipWaiting(){},addEventListener(name,fn){handlers[name]=fn}};
 const network={ok:true,clone(){return this}};
 const caches={async open(){return cache},async keys(){return []},async delete(){}};
 vm.runInNewContext(code,{URL,Request,self,caches,fetch:async(req)=>{calls.push(req.url);return network}});
 return {scope,data,network,response,calls,async install(){let p;handlers.install({waitUntil:x=>p=x});await p},async request(path,mode='cors'){let p;handlers.fetch({request:{url:new URL(path,scope).href,mode,method:'GET'},respondWith:x=>p=x});return p?await p:undefined}};
}
test('cache-first ordinary launch and same-version modules, version checks and special navigations stay uncached',async()=>{
 const f=fixture();await f.install();
 assert.equal(await f.request('./','navigate'),f.response);
 assert.equal(await f.request('?v='+version+'&app-update='+build,'navigate'),f.response);
 assert.equal(await f.request('app.js?v='+version),f.response);
 assert.equal(await f.request('style.css?v='+version),f.response);
 assert.equal(f.calls.length,0);
 assert.equal(await f.request('version.json?_=123'),undefined);
 assert.equal(await f.request('app.js?v=0.0.1'),undefined);
 assert.equal(await f.request('?code=oauth','navigate'),f.network);
 assert.equal(await f.request('?v=9.9.9&app-update=future','navigate'),f.network);
 assert.equal(f.calls.length,2);
});
test('missing same-version resource falls back to network and is cached',async()=>{
 const f=fixture();await f.install();f.data.delete(f.scope+'app.js?v='+version);
 assert.equal(await f.request('app.js?v='+version),f.network);
 assert.equal(await f.request('app.js?v='+version),f.network);
 assert.equal(f.calls.length,1);
});
