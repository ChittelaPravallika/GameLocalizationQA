let batch;
const displayLang=l=>l==='jp'?'Japanese':nameOf(l);
function saveReport(locale,rows){
 const quote=s=>'"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
 const csv=rows.map(r=>r.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));
 a.download=locale+'-report.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function report(){
 const source=$('folderSource').value;
 const {data,files,title}=batch;
 const keys=Object.keys(data[source]);
 scan(data,source,title,null,false,true);
 $('reports').hidden=false;
 $('cards').replaceChildren(...languages.map(l=>{
   const list=issues.filter(i=>i.lang===l||i.lang===source);
   const errors=list.filter(i=>i.level==='Error').length;
   const byKey=new Map();
   for(const i of list){
     if(!byKey.has(i.key))byKey.set(i.key,[]);
     byKey.get(i.key).push(i.level+': '+i.type);
   }
   const card=document.createElement('div');card.className='report';
   card.innerHTML='<div class="bar"><b>'+esc(displayLang(l))+'</b><span class="tag">'+counts[l]+'%</span></div><small>'+esc(files[l])+'</small><span class="badge Error">'+errors+' errors</span><span class="badge Warning">'+(list.length-errors)+' warnings</span><div class="actions"><button>Review</button><button>CSV ↓</button></div>';
   const [view,download]=card.querySelectorAll('button');
   view.onclick=()=>{
     selected=l;
     $('type').value=$('query').value=$('severity').value='';
     drawLanguages();filter();
     document.querySelector('article').scrollIntoView({behavior:'smooth'});
   };
   download.onclick=()=>saveReport(l,[['Key',source,l,'Checks'],...[...new Set([...keys,...Object.keys(data[l])])].map(key=>[key,Object.hasOwn(data[source],key)?data[source][key]:'',Object.hasOwn(data[l],key)?data[l][key]:'',byKey.get(key)?.join(' | ')||'No flags'])]);
   return card;
 }));
}
$('folderSource').onchange=report;
$('folderForm').onsubmit=async event=>{
 event.preventDefault();
 const status=$('folderStatus');
 status.className='';status.textContent='Reading files…';
 $('scanFolder').disabled=true;$('skips').hidden=true;
 try{
   const result=await fetch('/folder',{method:'POST',headers:{'X-Locale-QA':'scan'},body:$('folderPath').value});
   const next=await result.json();
   if(!result.ok)throw Error(next.error||'Could not read folder.');
   const locales=Object.keys(next.data);
   const skipped=$('skips');
   skipped.hidden=!next.skipped.length;
   skipped.querySelector('summary').textContent=next.skipped.length+' skipped — show details';
   skipped.querySelector('p').textContent=next.skipped.join('\n');
   if(locales.length<2)throw Error('Need at least two readable languages. Select the locales folder or the parent of language folders.');
   const choices=locales.filter(l=>Object.keys(next.data[l]).length);
   if(!choices.length)throw Error('All locale files are empty.');
   const select=$('folderSource');
   const preferred=select.value||'en';
   select.replaceChildren(...choices.map(l=>new Option(displayLang(l)+' · '+next.files[l],l)));
   select.value=choices.includes(preferred)?preferred:choices.find(l=>/^en(-|$)/.test(l))||choices[0];
   batch=next;report();
   status.textContent=next.readCount+' files read · '+(locales.length-1)+' language reports. Check the source selection below.';
 }catch(e){status.className='bad';status.textContent=e.message+' Previous results unchanged.'}
 finally{$('scanFolder').disabled=false}
};


