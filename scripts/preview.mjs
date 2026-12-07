import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
createServer(async(req,res)=>{const files={'/':'preview.html','/client/client.js':'client/client.js'};const file=files[req.url];if(!file){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8');res.end(await readFile(new URL(file,root)));}).listen(4186,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4186'));
