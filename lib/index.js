export const name = 'esp32-connect';
export const inject = ['tools'];
export const boards = [
 {id:'ai-passport',name:'FoloToy AI Passport',chip:'ESP32-C3',notes:'官方桌面版以 8 MB Flash 为目标；支持 USB 日志和浏览器蓝牙服务探测，实际硬件/固件需核对。'},
 {id:'s3-amoled-v2',name:'ESP32-S3-Touch-AMOLED-1.8 V2',chip:'ESP32-S3',notes:'方形 AMOLED；需匹配 V2 屏幕和触摸驱动。'},
 {id:'c6-amoled',name:'ESP32-C6-Touch-AMOLED-1.32',chip:'ESP32-C6',notes:'圆形 AMOLED；不可刷入 S3 镜像。'},
 {id:'s3-epaper',name:'ESP32-S3-ePaper',chip:'ESP32-S3',notes:'请核对厂商、屏幕版本和引脚；型号名称不足以确定分区。'},
 {id:'xiaozhi',name:'小智兼容板（型号待核对）',chip:'unknown',notes:'小智是固件生态，不是单一板型；先确认芯片、板型和固件协议。'}
];
export function boardInfo(id) {
 const board=boards.find(b=>b.id===id); if(!board) throw new Error('未知板型');
 return {board,verifiedDevice:false,capabilities:['浏览器串口日志','本地配置方案导出','项目预设 JSON 导入导出',...(id==='ai-passport'?['蓝牙 GATT 连接与服务探测']:[])],unsupported:['自动识别固件','通用配网','固件刷写','AI 直接控制串口'],checklist:['核对丝印与硬件版本','使用数据线连接','关闭占用串口的其他程序','确认固件日志波特率（默认 115200）']};
}
export function apply(ctx) {
 const defs=[
  {name:'esp32_list_board_profiles',description:'列出支持的 ESP32 手动板型预设，不是已连接设备列表。',parameters:{type:'object',properties:{},additionalProperties:false},execute:async()=>({boards})},
  {name:'esp32_get_board_profile',description:'查询选定板型的连接检查清单和能力边界；不会读取或修改硬件。',parameters:{type:'object',properties:{id:{type:'string',enum:boards.map(b=>b.id)}},required:['id'],additionalProperties:false},execute:async args=>boardInfo(args?.id)}
 ];
 for(const def of defs){def.output={schema:{type:'object',additionalProperties:true},render:(_args,value)=>[{type:'text',text:JSON.stringify(value)}]};ctx.effect(()=>ctx.tools.register(def),'esp32-connect: '+def.name);}
}
