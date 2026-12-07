window.__ModuleLoader__.load({id:'dsh-esp32-connect',factory:require=>{
 'use strict';
 const React=require('react'),h=React.createElement;
 const profiles=[['s3-amoled-v2','S3 方形 AMOLED 1.8 V2'],['c6-amoled','C6 圆形 AMOLED 1.32'],['s3-epaper','S3 ePaper（请核对版本）'],['xiaozhi','小智兼容板（型号待核对）']];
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
 function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function Panel(){
  const [board,setBoard]=React.useState(profiles[0][0]),[baud,setBaud]=React.useState(115200),[status,setStatus]=React.useState('未连接'),[log,setLog]=React.useState(''),[busy,setBusy]=React.useState(false),[connected,setConnected]=React.useState(false);
  const ref=React.useRef(null);
  React.useEffect(()=>{let mounted=true;const session=new SerialSession(navigator.serial,text=>{if(mounted)setLog(old=>(old+text).slice(-32000));},text=>{if(mounted){setStatus(text);setConnected(text.startsWith('已连接'));}});ref.current=session;return()=>{mounted=false;session.dispose();};},[]);
  const button=(label,fn,disabled=false)=>h('button',{onClick:fn,disabled,style:{padding:'10px 16px',border:'1px solid #adc2d8',borderRadius:8,cursor:'pointer',background:'#eff6ff',color:'#153456'}},label);
  async function connect(){setBusy(true);try{await ref.current.connect(baud);}catch(e){setStatus(e.message);}finally{setBusy(false);}}
  const style={maxWidth:980,margin:'auto',padding:24,color:'var(--foreground, #24364d)',fontFamily:'system-ui',lineHeight:1.7};
  return h('section',{style},h('small',null,'DSH · ESP32 CONNECT / 0.1.0'),h('h1',null,'连接你的智能硬件'),h('p',null,'先选板型，再授权串口。日志仅留在当前页面，不上传云端。'),
   h('div',{style:{padding:18,background:'#edf5ff',color:'#24364d',borderRadius:12}},'当前为串口日志与配置方案测试版。选择板型不等于自动识别硬件；配置导出不会修改设备。打开串口可能因设备驱动触发重启。'),
   h('p',null,h('label',null,'板型 ',h('select',{value:board,onChange:e=>setBoard(e.target.value),disabled:connected||busy},profiles.map(([id,label])=>h('option',{key:id,value:id},label))))),
   h('p',null,h('label',null,'波特率 ',h('select',{value:baud,onChange:e=>setBaud(Number(e.target.value)),disabled:connected||busy},[9600,57600,115200,230400,460800,921600].map(n=>h('option',{key:n,value:n},n))))),
   h('div',{style:{display:'flex',flexWrap:'wrap',gap:10}},button(busy?'等待授权…':'选择串口并连接',connect,busy||connected),button('断开',()=>ref.current.disconnect(),!connected),button('清空日志',()=>setLog('')),button('导出配置方案',()=>download('esp32-connection-plan.json',{schemaVersion:1,boardProfile:board,boardSelection:'manual-unverified',baudRate:baud,transport:'web-serial',usb:ref.current.info(),appliedToDevice:false}))),
   h('p',{role:'status'},status),!navigator.serial?h('p',{role:'alert'},'此浏览器没有 Web Serial。请在 Chrome/Edge 以 localhost 或 HTTPS 打开 DSH Web；嵌入页可能需要串口权限。'):null,
   h('h2',null,'实时串口日志'),h('pre',{style:{height:260,overflow:'auto',whiteSpace:'pre-wrap',background:'#101d30',color:'#c7e3f9',padding:16,borderRadius:10},'aria-label':'串口日志'},log||'等待设备输出。已启动且空闲的固件可能没有日志；乱码时请核对波特率。'),
   h('h2',null,'接下来怎么测试'),h('ol',null,h('li',null,'使用 USB 数据线，关闭串口监视器、刷机工具等占用程序。'),h('li',null,'选择与板子对应的串口，观察日志；不要仅凭 USB VID/PID 判断芯片。'),h('li',null,'导出配置方案检查板型；它不含 Wi-Fi 密码，也不会自动配网。'),h('li',null,'在 DSH 对话中让 AI 调用 esp32_get_board_profile 查询板型检查清单。AI 无法读取此页的串口日志。')));
 }
 function apply(ctx){ctx.slots.inject('settings.section',()=>ctx.slots.register({name:'settings.section',id:'esp32-connect',order:19,label:()=> 'ESP32 硬件',inject:()=>({})},Panel));}
 return {inject:['slots'],apply,Panel,SerialSession};
}});
