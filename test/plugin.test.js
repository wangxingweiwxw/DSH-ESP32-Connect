import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {apply,boardInfo} from '../lib/index.js';
const source=await readFile(new URL('../client/client.js',import.meta.url),'utf8');
let client;
vm.runInNewContext(source,{window:{__ModuleLoader__:{load:({factory})=>{client=factory(()=>({createElement(){}}));}}},TextDecoder,URL,setTimeout,console});
test('host tools register, execute and dispose',async()=>{
 const registered=[],disposers=[];let removed=0;
 apply({tools:{register:d=>{registered.push(d);return()=>removed++;}},effect:fn=>disposers.push(fn())});
 assert.equal(registered.length,2);assert.equal((await registered[0].execute()).boards.length,5);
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

test('preset roundtrip and bundled JSON validation',async()=>{
 for(const p of client.builtins){assert.equal(client.normalizePreset(JSON.parse(JSON.stringify(p))).name,p.name);}
 for(const file of ['ai-passport-usb','ai-passport-ble','s3-amoled-v2','c6-amoled']){assert.equal(client.normalizePreset(JSON.parse(await readFile(new URL('../presets/'+file+'.json',import.meta.url),'utf8'))).appliedToDevice,false);}
});
test('presets reject invalid schema, unsupported boards, unsafe URLs and mismatched BLE',()=>{
 const base=client.builtins[0];
 for(const patch of [{schemaVersion:2},{boardProfile:'evil'},{transport:'exec'},{baudRate:1},{projectUrl:'javascript:alert(1)'},{projectUrl:'https://user:password@example.com'},{name:''},{notes:'x'.repeat(2001)},{boardProfile:'c6-amoled',transport:'web-bluetooth'}])assert.throws(()=>client.normalizePreset({...base,...patch}));
 const p=client.normalizePreset({...base,password:'secret',command:'erase_flash',firmware:'bad.bin'});assert.equal(p.password,undefined);assert.equal(p.command,undefined);assert.equal(p.firmware,undefined);
});
test('official play detail imports metadata only',()=>{const p=client.normalizePreset({ok:true,play:{slug:'bad-apple-player',title:{zh:'测试玩法'},firmware:{url:'https://bad.example/firmware'}}});assert.equal(p.boardProfile,'ai-passport');assert.equal(p.name,'测试玩法');assert.equal(p.firmware,undefined);assert.equal(p.appliedToDevice,false);});
function fakeBLE(services){let closed=0;const listeners=new Map();const server={connected:true,getPrimaryService:async id=>{if(!services.includes(id))throw Error('missing');return{};}};const device={name:'Passport',addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k),gatt:{connect:async()=>server,disconnect(){closed++;server.connected=false;}}};return{device,listeners,server,get closed(){return closed;},api:{requestDevice:async()=>device}};}
test('BLE connects by actual service discovery and disconnects',async()=>{const f=fakeBLE(['54524145-4341-5244-0000-000000000000']);let state='';const b=new client.PassportBLE(f.api,t=>state=t);await b.connect();assert.match(state,/通行证/);b.disconnect();assert.equal(f.closed,1);assert.equal(f.listeners.size,0);assert.equal(b.device,null);});
test('BLE rejects devices without compatible services',async()=>{const f=fakeBLE([]);const b=new client.PassportBLE(f.api,()=>{});await assert.rejects(b.connect(),/没有发现/);assert.equal(b.device,null);assert.equal(f.closed,1);assert.equal(b.busy,false);});
test('BLE disposal during pending permission never connects',async()=>{let resolve,called=false;const b=new client.PassportBLE({requestDevice:()=>new Promise(r=>resolve=r)},()=>{});const pending=b.connect();b.dispose();resolve({gatt:{connect(){called=true;}}});await pending;assert.equal(called,false);});
test('BLE radio disconnect clears state and listeners',async()=>{const f=fakeBLE(['0000ffff-0000-1000-8000-00805f9b34fb']);const b=new client.PassportBLE(f.api,()=>{});await b.connect();f.listeners.get('gattserverdisconnected')();assert.equal(b.device,null);assert.equal(f.listeners.size,0);});
