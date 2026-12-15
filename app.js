const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const paths={up:'M12 16V3m-6 6 6-6 6 6M4 15v6h16v-6',down:'M12 3v13m-6-6 6 6 6-6M4 17v4h16v-4',search:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',keys:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',Error:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 7v6m0 4v.1',Warning:'M12 3 1 21h22zM12 10v4m0 3v.1'};
const icon=k=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('i').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const names=new Intl.DisplayNames(['en'],{type:'language'});
function nameOf(l){if(l==="jp")return "Japanese";try{return names.of(l.replaceAll('_','-'))||l}catch{return l}}
let issues=[],filtered=[],page=0,selected='',languages=[],counts={},size=8;
const tokens=(s,re)=>JSON.stringify((s.match(re)||[]).sort());
const variables=/\{[\w.-]+\}|%(?:\d+\$)?[sdf]/g;
const numbers=s=>tokens(s.replace(variables,''),/\d+/g);
function scan(data,source,file,old,demo=false,folderMode=false){
 const keys=Object.keys(data[source]);
 if(!keys.length)throw Error('The source language has no keys.');
 if(old&&!Object.hasOwn(old,source))throw Error('Previous file is missing the source language.');
 $('reports').hidden=true; if(!folderMode){$('skips').hidden=true;$('folderStatus').textContent='Paste a locale file or folder path. Formats are detected from content.'} issues=[];selected='';counts=Object.create(null);
 languages=Object.keys(data).filter(l=>l!==source);
 let filled=0;
 for(const lang of languages){
   let n=0;
   for(const key of keys){
     const text=data[source][key],value=Object.hasOwn(data[lang],key)?data[lang][key]:'';
     if(value.trim())n++;
     const add=(type,level='Error')=>issues.push({level,type,key,text,lang,value});
     if(!text.trim()){if(lang===languages[0])issues.push({level:'Error',type:'Blank source',key,text,lang:source,value:''});continue}
     if(!value.trim()){add('Missing translation');continue}
     if(tokens(text,variables)!==tokens(value,variables))add('Placeholder mismatch');
     if(numbers(text)!==numbers(value))add('Number mismatch','Warning');
     if(text.trim()===value.trim())add('Same as source','Warning');
     if(old&&Object.hasOwn(old[source],key)&&old[source][key]!==text&&old[lang]?.[key]===value)add('Source changed','Warning');
   }
   filled+=n;counts[lang]=Math.floor(n*100/keys.length);
 }
 if(folderMode)for(const lang of languages){
   for(const [key,value] of Object.entries(data[lang])){
     if(!Object.hasOwn(data[source],key))issues.push({level:'Warning',type:'Key absent from source',key,text:'',lang,value});
   }
 }
 issues.sort((a,b)=>a.level.localeCompare(b.level));
 const errors=issues.filter(i=>i.level==='Error').length;
 const coverage=Math.floor(filled*100/(languages.length*keys.length));
 $('file').innerHTML=(demo?'<span class="tag">Demo</span>':'')+esc(file)+' · Source: '+esc(nameOf(source))+' · '+languages.length+' target languages';
 $('metrics').innerHTML=[['Coverage',coverage+'%',''],['Source keys',keys.length,'keys'],['Errors',errors,'Error'],['Warnings',issues.length-errors,'Warning']].map(([title,v,k])=>'<div class="metric">'+(k?'<i class="'+k+'">'+icon(k)+'</i>':'<span class="ring" style="background:conic-gradient(#16aa89 '+coverage+'%,#e3f3ef 0)"></span>')+'<div>'+title+'<b>'+v+'</b></div></div>').join('');
 $('count').textContent=languages.length;
 $('type').replaceChildren(new Option('All issue types',''),...Array.from(new Set(issues.map(i=>i.type)),t=>new Option(t,t)));
 $('severity').value=$('query').value='';
 drawLanguages();filter();
}
function drawLanguages(){
 $('langs').replaceChildren(...['',...languages].map(l=>{
   const btn=document.createElement('button');
   btn.className='lang'+(selected===l?' active':'');
   btn.innerHTML='<span class="code">'+esc(l||'All')+'</span><div>'+esc(l?nameOf(l):'All languages')+(l?'<span class="track"><span style="width:'+counts[l]+'%"></span></span>':'')+'</div><small>'+(l?counts[l]+'%':issues.length)+'</small>';
   btn.onclick=()=>{selected=l;drawLanguages();filter()};
   return btn;
 }));
}
function filter(){
 const q=$('query').value.trim().toLowerCase();
 filtered=issues.filter(i=>(!selected||i.lang===selected||i.type==="Blank source")&&(!$('severity').value||$('severity').value===i.level)&&(!$('type').value||$('type').value===i.type)&&[i.key,i.text,i.value,i.lang,nameOf(i.lang)].some(s=>s.toLowerCase().includes(q)));
 page=0;render();
}
function render(){
 const start=page*size,n=filtered.length;
 $('total').textContent=n;
 $('rows').innerHTML=filtered.slice(start,start+size).map(i=>'<tr><td><span class="badge '+i.level+'">'+i.level+'</span><small>'+i.type+'</small></td><td><b>'+esc(i.key)+'</b><small dir="auto">'+esc(i.text)+'</small></td><td>'+esc(nameOf(i.lang))+'<small>'+esc(i.lang)+'</small></td><td dir="auto">'+(i.value.trim()?esc(i.value):'<em>Empty</em>')+'</td></tr>').join('')||'<tr><td class="empty" colspan="4">'+(issues.length?'No issues match these filters.':'No structural issues found.')+'</td></tr>';
 $('range').textContent=n?(start+1)+'–'+Math.min(start+size,n)+' of '+n:'0 issues';
 $('prev').disabled=!page;$('next').disabled=start+size>=n;$('export').disabled=!n;
}
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
for(const id of ['type','severity','query'])$(id).oninput=filter;
$('export').onclick=()=>{
 const quote=v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';
 const csv=[['Severity','Issue','Key','Source','Locale','Translation'],...filtered.map(i=>[i.level,i.type,i.key,i.text,i.lang,i.value])].map(r=>r.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='translation-review.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
async function read(file){
 if(!file)throw Error('Choose a current JSON file.');
 const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
 const map=o=>o&&typeof o==='object'&&!Array.isArray(o);
 if(!map(data)||Object.keys(data).some(l=>!l.trim())||Object.values(data).some(t=>!map(t)||Object.values(t).some(s=>typeof s!=='string')))throw Error('Expected one flat dictionary of strings per language. See Format guide.');
 return data;
}
$('current').onchange=async()=>{
 $('source').replaceChildren();$('error').textContent='';
 const f=$('current').files[0];
 try{
 const data=await read(f);if(f!==$('current').files[0])return;
 const langs=Object.keys(data);if(langs.length<2)throw Error('Include a source and at least one target language.');
 $('source').replaceChildren(...langs.map(l=>new Option(nameOf(l)+' ('+l+')',l)));
 $('source').value=langs.includes('en')?'en':langs[0];
 }catch(e){$('error').textContent=e.message}
};
$('form').onsubmit=async e=>{
 e.preventDefault();
 try{
 const f=$('current').files[0],prev=$('old').files[0];
 scan(await read(f),$('source').value,f.name,prev?await read(prev):null);
 $('upload').close();
 }catch(e){$('error').textContent=e.message}
};
$('import').onclick=()=>{$('form').reset();$('source').replaceChildren();$('error').textContent='';$('upload').showModal()};
$('cancel').onclick=()=>$('upload').close();
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
function demo(){
 const keys=['menu.play','menu.settings','reward.coins','shop.gems','level.complete','daily.bonus','player.lives','menu.exit'];
 const data={};
 for(const [lang,values] of Object.entries({
 en:['Play','Settings','You won {0} coins','500 gems','Level complete','Daily bonus','Lives: {count}','Exit'],
 fr:['Jouer','Paramètres','Vous avez gagné des pièces','500 gemmes','Niveau terminé','Bonus quotidien','Vies : {count}','Quitter'],
 de:['Spielen','Einstellungen','Du hast {0} Münzen gewonnen','50 Edelsteine','Level abgeschlossen','','Leben: {count}','Beenden'],
 ja:['プレイ','設定','コインを{0}枚獲得','宝石500個','レベルクリア','デイリーボーナス','ライフ：{0}','終了'],
 es:['Jugar','Ajustes','Ganaste {0} monedas','500 gemas','Nivel completado','Daily bonus','Vidas: {count}','Salir'],
 pt:['Jogar','Configurações','Você ganhou {0} moedas','500 gemas','','Bônus diário','Vidas: {count}','Exit'],
 it:['Gioca','Impostazioni','Hai vinto {0} monete','500 gemme','Livello completato','Bonus giornaliero','Vite: {count}','Esci'],
 ko:['플레이','설정','코인 {0}개 획득','보석 100개','레벨 완료','일일 보너스','생명: {count}','종료'],
 ar:['العب','الإعدادات','ربحت {0} عملات','500 جوهرة','اكتمل المستوى','مكافأة يومية','المحاولات: {count}','خروج']
 }))data[lang]=Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
 scan(data,'en','Adventure Quest.json',null,true);
}
$('demo').onclick=()=>{demo();$('guide').close()};demo();




