import {readFileSync} from 'node:fs';

function load(file) {
  const data = JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  const map = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!map(data) || Object.values(data).some(t => !map(t) ||
      Object.values(t).some(s => typeof s !== 'string')))
    throw Error('Expected a dictionary of flat locale dictionaries');
  return data;
}

try {
  const [file,source='en',previous] = process.argv.slice(2);
  if (!file) throw Error('Usage: node qa.mjs file.json [source] [previous.json]');
  const data = load(file);
  const old = previous && load(previous);
  if (!Object.keys(data[source] ?? {}).length || Object.keys(data).length < 2 ||
      (old && !Object.hasOwn(old,source))) throw Error('Check source and target locales');
  let errors=0, warnings=0;
  const vars = /\{[\w.-]+\}|%(?:\d+\$)?[sdf]/g;
  const tokens = (s,re) => JSON.stringify((s.match(re)||[]).sort());
  const numbers = s => tokens(s.replace(vars,''),/\d+/g);
  for (const [key,text] of Object.entries(data[source])) {
    if (!text.trim()) {
      console.log('ERROR',source,key,'Blank source');
      errors++;
      continue;
    }
    for (const [locale,table] of Object.entries(data)) {
      if (locale === source) continue;
      const value = table[key];
      const warn = message => { warnings++; console.log('WARN',locale,key,message); };
      if (!Object.hasOwn(table,key) || !value.trim()) {
        console.log('ERROR',locale,key,'Missing translation');
        errors++;
        continue;
      }
      if (tokens(text,vars) !== tokens(value,vars)) {
        console.log('ERROR',locale,key,'Placeholder mismatch');
        errors++;
      }
      if (numbers(text) !== numbers(value)) warn('Check numbers');
      if (text.trim() === value.trim()) warn('Same as source');
      if (old && Object.hasOwn(old[source],key) && old[source][key] !== text &&
          old[locale]?.[key] === value) warn('Source changed but translation did not');
    }
  }
  console.log(errors,'errors,',warnings,'warnings');
  process.exitCode = errors ? 1 : 0;
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
