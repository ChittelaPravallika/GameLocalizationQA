import {readdir,readFile,lstat} from 'node:fs/promises';
import {join,isAbsolute,basename} from 'node:path';

function flatten(obj,out=Object.create(null),prefix=''){
  for(const [key,value] of Object.entries(obj)){
    const path=prefix+key.replaceAll('\\','\\\\').replaceAll('.','\\.');
    if(value && typeof value==='object') flatten(value,out,path+'.');
    else if(typeof value==='string'||value===null) out[path]=value??'';
    else throw Error('Expected translated strings at '+path);
  }
  return out;
}
export async function folder(input){
  const root=input.trim().replace(/^"(.+)"$/,'$1');
  if(!isAbsolute(root)||/^[\\/]{2}/.test(root)) throw Error('Paste an absolute local folder path.');
  const entries=await readdir(root,{withFileTypes:true});
  const files=Object.create(null), data=Object.create(null), skipped=[];
  let bytes=0;
  for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
    const name=entry.name;
    if(!entry.isFile()||entry.isSymbolicLink()){skipped.push(name+' (not a regular file)');continue}
    const base=name.replace(/\.json$/i,'');
    const match=base.match(/(?:^|[._-])([a-z]{2,3}(?:[-_][a-z]{4})?(?:[-_](?:[a-z]{2}|\d{3}))?)$/i);
    if(!match||(!/\.json$/i.test(name)&&!name.includes('.')&&!/^[a-z]{2}$/i.test(name))){
      skipped.push(name+' (unrecognized filename)');continue;
    }
    const locale=match[1].toLowerCase().replaceAll('_','-');
    const file=join(root,name);
    if(files[locale]) throw Error('Duplicate locale: '+files[locale]+' and '+name);
    try{
      const info=await lstat(file);
      if(!info.isFile()||info.size>10_000_000)throw Error('Not a regular file under 10 MB');
      bytes+=info.size;
      if(bytes>60_000_000)throw Error('Folder exceeds 60 MB');
      const raw=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Expected a JSON dictionary');
      const table=Object.hasOwn(raw,match[1])&&Object.keys(raw).length===1&&raw[match[1]]&&typeof raw[match[1]]==='object'?raw[match[1]]:raw;
      data[locale]=flatten(table);
      files[locale]=name;
    }catch(e){skipped.push(name+' — '+e.message)}
  }
  return {data,files,skipped,title:basename(root)};
}

export async function respond(req,res){
  const origin='http://127.0.0.1:'+req.socket.localPort;
  if(req.method!=='POST'||req.headers.origin!==origin||'http://'+req.headers.host!==origin||req.headers['x-locale-qa']!=='scan')return res.writeHead(403).end();
  res.setHeader('Content-Type','application/json');
  res.setHeader('Cache-Control','no-store');
  try{
    let body='';
    req.setEncoding('utf8');
    for await(const part of req){body+=part;if(body.length>4096)throw Error('Path too long')}
    res.end(JSON.stringify(await folder(body)));
  }catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}
}
