import {respond} from './folder.mjs';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';

const server=createServer((req,res)=>{
  if(req.url==='/folder')return respond(req,res);
  const file={'/folder.js':'folder.js','/':'index.html','/app.js':'app.js','/style.css':'style.css','/sample.json':'sample.json'}[req.url];
  if(typeof file!=='string') return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':({'html':'text/html',css:'text/css',js:'text/javascript',json:'application/json'})[file.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(readFileSync(new URL(file,import.meta.url)));
});
let port=4173;
function start(){server.listen(port,'127.0.0.1')}
server.on('error',err=>{
  if(err.code==='EADDRINUSE' && port<4193){port++;start()} else throw err;
});
server.on('listening',()=>{
  const url='http://127.0.0.1:'+port;
  console.log('Game Localization QA  '+url+'   (Ctrl+C to stop)');
  if(!process.env.NO_OPEN){
    const cmd=process.platform==='win32'?'explorer.exe':process.platform==='darwin'?'open':'xdg-open';
    spawn(cmd,[url],{stdio:'ignore',detached:true}).on('error',()=>console.log('Open '+url)).unref();
  }
});
start();

