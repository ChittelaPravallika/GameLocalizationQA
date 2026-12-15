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
