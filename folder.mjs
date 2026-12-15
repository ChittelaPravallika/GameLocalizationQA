import {readdir,readFile,lstat} from 'node:fs/promises';
import {join,isAbsolute,basename,dirname} from 'node:path';
import JSON5 from 'json5';

function flatten(obj,out=Object.create(null),prefix=''){
  for(const [key,value] of Object.entries(obj)){
    const path=prefix+key;
    if(value && typeof value==='object') flatten(value,out,path+'.');
    else if(Object.hasOwn(out,path))throw Error('Ambiguous nested key: '+path);
    else if(typeof value==='string'||value===null) out[path]=value??'';
    else throw Error('Expected translated strings at '+path);
  }
  return out;
}

const code=/^[a-z]{2,3}(?:[-_][a-z]{4})?(?:[-_](?:[a-z]{2}|\d{3}))?$/i;
const normalize=s=>s.toLowerCase().replaceAll('_','-');
function language(name){
  const parts=name.replace(/^\./,'').split('.');
  const stem=parts[0];
  if(code.test(stem))return normalize(stem);
  const suffix=stem.match(/[-_]([a-z]{2}(?:[-_](?:[a-z]{2}|\d{3}))?)$/i);
  if(suffix)return normalize(suffix[1]);
  const middle=parts.slice(1,-1).find(p=>code.test(p));
  if(middle)return normalize(middle);
  const last=parts.at(-1);
  if(code.test(last)&&!/^(js|ts|txt|csv|xml|yml|ini|map|css|png|jpg|svg|gif|bin|log|dat)$/i.test(last))return normalize(last);
}
function decode(value){
  return value.replace(/\\(u[\da-fA-F]{4}|[\s\S])/g,(_,c)=>c.length===5?
    String.fromCharCode(parseInt(c.slice(1),16)):({t:'\t',n:'\n',r:'\r',f:'\f'}[c]??c));
}
function properties(text){
  const lines=text.split(/\r\n?|\n/),out=Object.create(null);
  for(let i=0;i<lines.length;i++){
    let line=lines[i].trimStart();
    if(!line||/^[#!]/.test(line))continue;
    while(/(?:^|[^\\])(?:\\\\)*\\$/.test(line)&&i+1<lines.length)
      line=line.slice(0,-1)+lines[++i].trimStart();
    const match=line.match(/^((?:\\.|[^\\:=\s])+)(?:\s*[:=]\s*|\s+)(.*)$/);
    if(!match)throw Error('Invalid property on line '+(i+1));
    out[decode(match[1])]=decode(match[2]);
  }
  if(!Object.keys(out).length)throw Error('No translations found');
  return out;
}
function parse(text,locale){
  const body=text.trimStart().replace(/^(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)+/,'');
  const object=body.replace(/^(?:export\s+default\s+|(?:export\s+)?(?:(?:var|const|let)\s+)?[\w$.]+\s*=\s*)(?=\{)/,'');
  if(!object.startsWith('{'))return properties(text);
  const raw=JSON5.parse(object.replace(/;\s*(?:\/\/[^\n]*)?\s*$/,''));
  const keys=Object.keys(raw);
  const first=raw[keys[0]];
  return flatten(keys.length===1&&normalize(keys[0])===locale&&first&&typeof first==='object'?first:raw);
}

export async function folder(input){
  let root=input.trim().replace(/^"(.+)"$/,'$1');
  if(!isAbsolute(root)||/^[\\/]{2}/.test(root))throw Error('Paste an absolute local path.');
  const info=await lstat(root);
  if(info.isSymbolicLink())throw Error('Use the actual folder path.');
  if(info.isFile())root=dirname(root);
  if(code.test(basename(root))&&(!info.isFile()||!language(basename(input.replaceAll('"',''))))){
    const siblings=await readdir(dirname(root),{withFileTypes:true});
    if(siblings.filter(e=>e.isDirectory()&&code.test(e.name)).length>1)root=dirname(root);
  }
  const files=Object.create(null),data=Object.create(null),skipped=[];
  let bytes=0,readCount=0;
  async function visit(dir,locale='',depth=0){
    const entries=await readdir(join(root,dir),{withFileTypes:true});
    for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
      const name=entry.name,relative=join(dir,name);
      if(entry.isSymbolicLink()){skipped.push(relative+' (link)');continue}
      if(entry.isDirectory()){
        if(!locale&&!code.test(name)){skipped.push(relative+' (non-language folder)');continue}
        if(depth>=5){skipped.push(relative+' (depth limit)');continue}
        await visit(relative,locale||normalize(name),depth+1);
        continue;
      }
      const lang=locale||language(name);
      if(!entry.isFile()||!lang){skipped.push(relative+' (unrecognized language)');continue}
      try{
        const path=join(root,relative),stat=await lstat(path);
        if(!stat.isFile()||stat.size>10000000)throw Error('Expected a regular file under 10 MB');
        bytes+=stat.size;
        if(bytes>60000000)throw Error('Folder exceeds 60 MB');
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await readFile(path));
        if(text.includes('\0'))throw Error('Binary or unsupported encoding');
        const table=parse(text,lang);
        const target=data[lang]??=Object.create(null);
        const conflicts=Object.keys(table).filter(k=>Object.hasOwn(target,k)&&target[k]!==table[k]);
        if(conflicts.length)skipped.push(relative+' — kept earlier values for '+conflicts.length+' duplicate keys');
        for(const [k,v] of Object.entries(table))if(!Object.hasOwn(target,k))target[k]=v;
        files[lang]=files[lang]?files[lang]+', '+relative:relative;
        readCount++;
      }catch(e){skipped.push(relative+' — '+e.message)}
    }
  }
  await visit('');
  return {data,files,skipped,readCount,title:basename(root)};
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

