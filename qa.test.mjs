import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const run = (...args) => spawnSync(process.execPath,['qa.mjs',...args],{encoding:'utf8'});
test('clean sample', () => assert.equal(run('sample.json').status,0));
test('26 targets and previous release', t => {
  const dir = mkdtempSync(join(tmpdir(),'lqa-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file = join(dir,'current.json');
  const data = {en:{play:'Play now',reward:'You won {0} coins',bonus:'500 gems'}};
  for(let i=0;i<26;i++) data['target'+i] = {reward:'Won',bonus:'100 gemmes'};
  writeFileSync(file,JSON.stringify(data));
  const result = run(file,'en','sample.json');
  assert.equal(result.status,1);
  assert.match(result.stdout,/52 errors, 26 warnings/);
  data.fr = {play:'Jouer',reward:'Gain {0}',bonus:'500 gemmes'};
  writeFileSync(file,JSON.stringify(data));
  assert.match(run(file,'en','sample.json').stdout,/fr play Source changed/);
});
test('rejects unknown source',()=>assert.equal(run('sample.json','unknown').status,2));

test('detects properties, JS and JSON independently of extension', async t=>{
  const {folder}=await import('./folder.mjs');
  const {mkdirSync}=await import('node:fs');
  const dir=mkdtempSync(join(tmpdir(),'lang-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'en.properties'),'# source\nmenu.play=Play\nreward=100\\\n   coins');
  writeFileSync(join(dir,'bg.anything'),'menu.play=Играй\nreward=100');
  writeFileSync(join(dir,'labels.fr'),'{"menu":{"play":"Jouer"}}');
  for(const l of ['es_es','common','zh-TW'])mkdirSync(join(dir,l));
  writeFileSync(join(dir,'es_es','game.js'),"var gameLiterals = { // intro\n 'menu.play': 'Jugar', };");
  writeFileSync(join(dir,'zh-TW','game.xyz'),'{"menu.play":"開始"}');
  writeFileSync(join(dir,'de.js'),'var gameLiterals = {test:process.exit(5)};');
  const result=await folder(join(dir,'bg.anything'));
  assert.equal(result.readCount,5);
  assert.equal(result.data.en.reward,'100coins');
  assert.equal(result.data.bg['menu.play'],'Играй');
  assert.equal(result.data.fr['menu.play'],'Jouer');
  assert.equal(result.data['es-es']['menu.play'],'Jugar');
  assert.equal(result.data['zh-tw']['menu.play'],'開始');
  assert.equal(result.skipped.length,2);
});
