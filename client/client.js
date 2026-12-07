window.__ModuleLoader__.load({id:'dsh-esp32-connect',factory:require=>{
 'use strict';
 const React=require('react'),h=React.createElement;
 const profiles=[['ai-passport','FoloToy AI Passport（ESP32-C3）'],['s3-amoled-v2','S3 方形 AMOLED 1.8 V2'],['c6-amoled','C6 圆形 AMOLED 1.32'],['s3-epaper','S3 ePaper（请核对版本）'],['xiaozhi','小智兼容板（型号待核对）']];
 // Read-only serial transport: no writer, reset signals, bootloader or firmware operations.
 class SerialSession{
  constructor(serial,onText,onState){this.serial=serial;this.onText=onText;this.onState=onState;this.port=null;this.reader=null;this.running=false;this.busy=false;this.closed=false;}
  async connect(baudRate){
   if(this.closed||this.busy||this.port)throw Error('连接不可用或已有会话');
   if(!this.serial)throw Error('当前环境不支持 Web Serial，请用 Chrome/Edge 打开本机 DSH Web。');
   if(![9600,57600,115200,230400,460800,921600].includes(baudRate))throw Error('不支持的波特率');
   this.busy=true;let port;
   try{port=await this.serial.requestPort();if(this.closed)return;await port.open({baudRate});if(this.closed){await port.close();return;}this.port=port;this.running=true;this.onState('已连接（串口打开，不代表固件已识别）');this.task=this.read();}
   catch(e){this.onState('连接失败：'+e.message);throw e;}finally{this.busy=false;}
  }
  async read(){
   const decoder=new TextDecoder();
   try{if(!this.port.readable)throw Error('串口没有可读流');this.reader=this.port.readable.getReader();while(this.running){const {value,done}=await this.reader.read();if(done)break;if(value)this.onText(decoder.decode(value,{stream:true}));}}
   catch(e){if(this.running)this.onState('串口中断：'+e.message);}
   finally{this.running=false;this.reader?.releaseLock();this.reader=null;const p=this.port;this.port=null;try{await p?.close();}catch{}this.onState('已断开');}
  }
  async disconnect(){this.running=false;await this.reader?.cancel().catch(()=>{});await this.task;}
  async dispose(){this.closed=true;await this.disconnect();}
  info(){return this.port?.getInfo()||null;}
 }

 const bleServices=[['0000fff0-0000-1000-8000-00805f9b34fb','安装模式'],['0000ffff-0000-1000-8000-00805f9b34fb','BluFi'],['54524145-4341-5244-0000-000000000000','通行证']];
 class PassportBLE {
  constructor(bluetooth,onState){this.bluetooth=bluetooth;this.onState=onState;this.device=null;this.busy=false;this.closed=false;this.generation=0;this.lost=()=>{this.generation++;this.device?.removeEventListener('gattserverdisconnected',this.lost);this.device=null;this.onState('蓝牙已断开');};}
  async connect(){
   if(this.closed||this.busy||this.device)throw Error('已有蓝牙连接或请求');
   if(!this.bluetooth)throw Error('此环境不支持 Web Bluetooth，请使用支持蓝牙的 Chrome/Edge。');
   this.busy=true;const generation=++this.generation;let device;
   try{
    device=await this.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:bleServices.map(x=>x[0])});
    if(this.closed||generation!==this.generation)return;
    this.device=device;device.addEventListener('gattserverdisconnected',this.lost);
    const server=await device.gatt.connect();
    if(this.closed||generation!==this.generation){device.gatt.disconnect();return;}
    const modes=[];
    for(const [id,label] of bleServices){try{await server.getPrimaryService(id);modes.push(label);}catch{}}
    if(this.closed||generation!==this.generation){device.gatt.disconnect();return;}
    if(!server.connected||!modes.length)throw Error('没有发现支持的 AI Passport 服务；请核对设备及固件模式。');
    this.onState('蓝牙已连接：'+(device.name||'未命名设备')+' · '+modes.join(' / ')+'（服务识别，不等于身份认证）');
   }catch(e){this.disconnect();throw e;}finally{this.busy=false;}
  }
  disconnect(){this.generation++;const d=this.device;this.device=null;d?.removeEventListener('gattserverdisconnected',this.lost);d?.gatt?.disconnect();this.onState('蓝牙已断开');}
  dispose(){this.closed=true;this.disconnect();}
 }
 function normalizePreset(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('预设必须是 JSON 对象');
  // Official play-detail snapshots are metadata only. Never carry firmware/commands/secrets over.
  if(raw.ok===true&&raw.play){const play=raw.play;if(typeof play.slug!=='string'||!/^[a-z0-9-]{1,100}$/.test(play.slug))throw Error('玩法 slug 无效');raw={schemaVersion:1,kind:'dsh-esp32-project',name:typeof play.title==='string'?play.title:play.title?.zh||play.title?.en,boardProfile:'ai-passport',transport:'web-serial',baudRate:115200,projectUrl:'https://ai-passport.folotoy.cn/plays/'+play.slug,notes:'从 AI Passport 玩法详情导入，仅包含项目元数据。'};}
  if(raw.schemaVersion!==1||raw.kind!=='dsh-esp32-project')throw Error('不支持的预设格式或版本');
  if(typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>100)throw Error('项目名称需为 1–100 字');
  if(!profiles.some(x=>x[0]===raw.boardProfile))throw Error('未知板型');
  if(!['web-serial','web-bluetooth'].includes(raw.transport))throw Error('未知连接方式');
  if(raw.transport==='web-bluetooth'&&raw.boardProfile!=='ai-passport')throw Error('蓝牙适配目前只支持 AI Passport');
  if(![9600,57600,115200,230400,460800,921600].includes(raw.baudRate))throw Error('波特率无效');
  let url='';if(raw.projectUrl){const u=new URL(raw.projectUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error('项目链接必须为无凭据 HTTPS');url=u.href;}
  if(raw.notes!==undefined&&(typeof raw.notes!=='string'||raw.notes.length>2000))throw Error('说明过长或无效');
  return {schemaVersion:1,kind:'dsh-esp32-project',name:raw.name.trim(),boardProfile:raw.boardProfile,transport:raw.transport,baudRate:raw.baudRate,projectUrl:url,notes:raw.notes||'',appliedToDevice:false};
 }
 const builtins=[
 {name:'AI Passport USB 日志',boardProfile:'ai-passport',transport:'web-serial',projectUrl:'https://github.com/FoloToy/ai-passport'},
 {name:'AI Passport 蓝牙连接',boardProfile:'ai-passport',transport:'web-bluetooth',projectUrl:'https://github.com/FoloToy/ai-passport-desktop'},
 {name:'AI Passport 小智开发',boardProfile:'ai-passport',transport:'web-serial',projectUrl:'https://github.com/FoloToy/folo-ai-passport-xiaozhi'},
 {name:'S3 方形 AMOLED V2',boardProfile:'s3-amoled-v2',transport:'web-serial'},
 {name:'C6 圆形 AMOLED',boardProfile:'c6-amoled',transport:'web-serial'}
 ].map(p=>normalizePreset({schemaVersion:1,kind:'dsh-esp32-project',baudRate:115200,...p}));

 function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function Panel(){
  const [board,setBoard]=React.useState(profiles[0][0]),[baud,setBaud]=React.useState(115200),[status,setStatus]=React.useState('未连接'),[log,setLog]=React.useState(''),[busy,setBusy]=React.useState(false),[connected,setConnected]=React.useState(false);
  const ref=React.useRef(null),bleRef=React.useRef(null);
  const [bleStatus,setBleStatus]=React.useState('蓝牙未连接'),[bleBusy,setBleBusy]=React.useState(false),[bleConnected,setBleConnected]=React.useState(false),[preset,setPreset]=React.useState(null),[notice,setNotice]=React.useState('');
  React.useEffect(()=>{let mounted=true;const ble=new PassportBLE(navigator.bluetooth,t=>{if(mounted){setBleStatus(t);setBleConnected(t.startsWith('蓝牙已连接'));}});bleRef.current=ble;return()=>{mounted=false;ble.dispose();};},[]);
  function loadPreset(value){if(connected||busy||bleConnected||bleBusy){setNotice('请先断开连接再导入预设');return;}try{const p=normalizePreset(value);setPreset(p);setBoard(p.boardProfile);setBaud(p.baudRate);setNotice('已载入项目：'+p.name+'；尚未连接或写入设备');}catch(e){setNotice(e.message);}}
  async function importFile(e){const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>65536){setNotice('预设文件不能超过 64 KB');return;}setBusy(true);try{loadPreset(JSON.parse(await f.text()));}catch(err){setNotice('导入失败：'+err.message);}finally{setBusy(false);}}
  async function connectBLE(){setBleBusy(true);try{await bleRef.current.connect();}catch(e){setBleStatus(e.message);}finally{setBleBusy(false);}}
  React.useEffect(()=>{let mounted=true;const session=new SerialSession(navigator.serial,text=>{if(mounted)setLog(old=>(old+text).slice(-32000));},text=>{if(mounted){setStatus(text);setConnected(text.startsWith('已连接'));}});ref.current=session;return()=>{mounted=false;session.dispose();};},[]);
  const button=(label,fn,disabled=false)=>h('button',{onClick:fn,disabled,style:{padding:'10px 16px',border:'1px solid #adc2d8',borderRadius:8,cursor:'pointer',background:'#eff6ff',color:'#153456'}},label);
  async function connect(){setBusy(true);try{await ref.current.connect(baud);}catch(e){setStatus(e.message);}finally{setBusy(false);}}
  const style={maxWidth:980,margin:'auto',padding:24,color:'var(--foreground, #24364d)',fontFamily:'system-ui',lineHeight:1.7};
  return h('section',{style},h('small',null,'DSH · ESP32 CONNECT / 0.2.0'),h('h1',null,'连接你的智能硬件'),h('p',null,'先选板型，再授权串口。日志仅留在当前页面，不上传云端。'),
   h('div',{style:{padding:18,background:'#edf5ff',color:'#24364d',borderRadius:12}},'当前为串口日志与配置方案测试版。选择板型不等于自动识别硬件；配置导出不会修改设备。打开串口可能因设备驱动触发重启。'),
   h('h2',null,'项目预设'),h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},builtins.map(p=>h('span',{key:p.name},button(p.name,()=>loadPreset(p),connected||busy||bleConnected||bleBusy)))),h('p',null,h('label',null,'导入项目 JSON ',h('input',{type:'file',accept:'.json,application/json',onChange:importFile,disabled:connected||busy||bleConnected||bleBusy}))),h('p',{role:'status'},notice),preset?h('div',null,h('strong',null,preset.name),h('p',null,preset.notes),h('p',null,'建议连接方式：'+preset.transport),preset.projectUrl?h('a',{href:preset.projectUrl,target:'_blank',rel:'noopener noreferrer'},'打开项目资料'):null,button('导出当前项目预设',()=>download('esp32-project.json',{...preset,boardProfile:board,baudRate:baud}))):null,
   h('p',null,h('label',null,'板型 ',h('select',{value:board,onChange:e=>{setBoard(e.target.value);setPreset(null);},disabled:connected||busy||bleConnected||bleBusy},profiles.map(([id,label])=>h('option',{key:id,value:id},label))))),
   h('p',null,h('label',null,'波特率 ',h('select',{value:baud,onChange:e=>setBaud(Number(e.target.value)),disabled:connected||busy||bleConnected||bleBusy},[9600,57600,115200,230400,460800,921600].map(n=>h('option',{key:n,value:n},n))))),
   h('div',{style:{display:'flex',flexWrap:'wrap',gap:10}},button(busy?'等待授权…':'选择串口并连接',connect,busy||connected||bleBusy||bleConnected),button('断开',()=>ref.current.disconnect(),!connected),button('清空日志',()=>setLog('')),button('导出配置方案',()=>download('esp32-connection-plan.json',{schemaVersion:1,boardProfile:board,boardSelection:'manual-unverified',baudRate:baud,transport:'web-serial',usb:ref.current.info(),appliedToDevice:false}))),
   board==='ai-passport'?h('div',null,h('h2',null,'AI Passport 蓝牙'),h('p',null,'在系统设备选择器中选择你的 AI Passport；连接后探测通行证、安装模式和 BluFi 服务。此版本不发送配网或刷机命令。'),button('选择蓝牙设备并连接',connectBLE,bleBusy||bleConnected||busy||connected),button('断开蓝牙',()=>bleRef.current.disconnect(),!bleConnected&&!bleBusy),h('p',{role:'status'},bleStatus)):null,
   h('p',{role:'status'},status),!navigator.serial?h('p',{role:'alert'},'此浏览器没有 Web Serial。请在 Chrome/Edge 以 localhost 或 HTTPS 打开 DSH Web；嵌入页可能需要串口权限。'):null,
   h('h2',null,'实时串口日志'),h('pre',{style:{height:260,overflow:'auto',whiteSpace:'pre-wrap',background:'#101d30',color:'#c7e3f9',padding:16,borderRadius:10},'aria-label':'串口日志'},log||'等待设备输出。已启动且空闲的固件可能没有日志；乱码时请核对波特率。'),
   h('h2',null,'接下来怎么测试'),h('ol',null,h('li',null,'使用 USB 数据线，关闭串口监视器、刷机工具等占用程序。'),h('li',null,'选择与板子对应的串口，观察日志；不要仅凭 USB VID/PID 判断芯片。'),h('li',null,'导出配置方案检查板型；它不含 Wi-Fi 密码，也不会自动配网。'),h('li',null,'在 DSH 对话中让 AI 调用 esp32_get_board_profile 查询板型检查清单。AI 无法读取此页的串口日志。')));
 }
 function apply(ctx){ctx.slots.inject('settings.section',()=>ctx.slots.register({name:'settings.section',id:'esp32-connect',order:19,label:()=> 'ESP32 硬件',inject:()=>({})},Panel));}
 return {inject:['slots'],apply,Panel,SerialSession,PassportBLE,normalizePreset,builtins};
}});
