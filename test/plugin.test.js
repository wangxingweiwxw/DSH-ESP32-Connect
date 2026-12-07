import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {apply,boardInfo} from '../lib/index.js';
const source=await readFile(new URL('../client/client.js',import.meta.url),'utf8');
let client;
vm.runInNewContext(source,{window:{__ModuleLoader__:{load:({factory})=>{client=factory(()=>({createElement(){}}));}}},TextDecoder,setTimeout,console});
test('host tools register, execute and dispose',async()=>{
 const registered=[],disposers=[];let removed=0;
 apply({tools:{register:d=>{registered.push(d);return()=>removed++;}},effect:fn=>disposers.push(fn())});
 assert.equal(registered.length,2);assert.equal((await registered[0].execute()).boards.length,4);
 assert.equal((await registered[1].execute({id:'s3-amoled-v2'})).verifiedDevice,false);
 assert.throws(()=>boardInfo('../../secret'));assert.ok(registered.every(d=>d.output.render({},{}).length===1));
 disposers.forEach(fn=>fn());assert.equal(removed,2);
});
test('client registers actual settings panel',()=>{let section;client.apply({slots:{inject:(name,fn)=>fn(),register:(spec,component)=>{section={spec,component};}}});assert.equal(section.spec.id,'esp32-connect');assert.equal(typeof section.component,'function');});
test('serial rejects unsupported browser and invalid baud',async()=>{const s=new client.SerialSession(null,()=>{},()=>{});await assert.rejects(s.connect(115200),/Web Serial/);const s2=new client.SerialSession({},()=>{},()=>{});await assert.rejects(s2.connect(12),/波特率/);});
test('serial reads split UTF8, releases lock, closes and reconnects',async()=>{
 const bytes=new TextEncoder().encode('你好 ESP32');let closed=0,release=0,opened=0,out='';
 const port={async open(){opened++;},async close(){closed++;},getInfo(){return{usbVendorId:123};},readable:{getReader(){let i=0;return {async read(){return i++===0?{value:bytes.slice(0,2)}:i===2?{value:bytes.slice(2)}:{done:true};},releaseLock(){release++;},async cancel(){}};}}};
 const s=new client.SerialSession({requestPort:async()=>port},t=>out+=t,()=>{});await s.connect(115200);await s.task;assert.equal(out,'你好 ESP32');assert.equal(closed,1);assert.equal(release,1);assert.equal(s.port,null);await s.connect(115200);await s.task;assert.equal(opened,2);
});
test('cancel pending read closes once',async()=>{let settle,closed=0;const p={async open(){},async close(){closed++;},readable:{getReader(){return{read:()=>new Promise(r=>settle=r),cancel:async()=>settle({done:true}),releaseLock(){}};}}};const s=new client.SerialSession({requestPort:async()=>p},()=>{},()=>{});await s.connect(115200);await s.disconnect();assert.equal(closed,1);assert.equal(s.running,false);});
test('unmount while permission pending never opens device',async()=>{let resolve,opened=0;const s=new client.SerialSession({requestPort:()=>new Promise(r=>resolve=r)},()=>{},()=>{});const task=s.connect(115200);await s.dispose();resolve({open:async()=>opened++});await task;assert.equal(opened,0);});
test('permission denial allows a retry',async()=>{const s=new client.SerialSession({requestPort:async()=>{throw Error('denied');}},()=>{},()=>{});await assert.rejects(s.connect(115200),/denied/);assert.equal(s.busy,false);await assert.rejects(s.connect(115200),/denied/);});
