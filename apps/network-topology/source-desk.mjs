import {UCSB_NOTES,RELATIONS,parseSourceNotes,validateSourceNotes,sourceRows,sourceBrief} from './news-evidence.mjs';
const $=id=>document.getElementById(id);let ledger=null,revision=0;
const status=message=>{$('source-status').textContent=message;};
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function render(){
 $('source-rows').replaceChildren();$('source-brief').textContent=ledger?sourceBrief(ledger):'No sources loaded. No historical claim has been treated as a live observation.';
 const rows=ledger?sourceRows(ledger,{query:$('source-query').value,relation:$('source-relation').value}):[];
 $('source-count').textContent=rows.length+' / '+(ledger?.claims.length??0)+' source claims · 0 live probes';
 for(const c of rows){const s=ledger.sources.find(s=>s.id===c.source),row=document.createElement('tr');for(const value of [c.asOf??'Undated / unknown',c.subject+' → '+c.object,c.relation,c.detail]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}const cell=document.createElement('td'),a=document.createElement('a');a.textContent=s.title;a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';cell.append(a);row.append(cell);$('source-rows').append(row);}
 $('source-export').disabled=!ledger;$('source-report').disabled=!ledger;
}
function load(text){try{const next=parseSourceNotes(text);ledger=next;render();status('Source ledger loaded. Claims remain source assertions, not verified devices, open ports or current peers.');}catch(error){status('Source import refused; previous ledger retained. '+error.message);}}
for(const value of RELATIONS){const o=document.createElement('option');o.value=value;o.textContent=value;$('source-relation').append(o);}
$('source-ucsb').onclick=()=>{revision++;ledger=validateSourceNotes(UCSB_NOTES);$('source-input').value=JSON.stringify(ledger,null,2);render();status('UCSB source desk: 1984 bang path, 1987 routes, 1996 report rows and an undated fetched mirror page. No current NNTP or UUCP service verified.');};
$('source-import').onclick=()=>{revision++;load($('source-input').value);};$('source-input').oninput=()=>{revision++;};
$('source-file').onchange=async()=>{const file=$('source-file').files?.[0],token=++revision;$('source-file').value='';if(!file)return;try{if(file.size>512*1024)throw new Error('512 KiB maximum.');const text=await file.text();if(token===revision)load(text);}catch(error){if(token===revision)status('Source import refused; previous ledger retained. '+error.message);}};
$('source-clear').onclick=()=>{revision++;ledger=null;$('source-input').value='';render();status('Source notes cleared from this session. Downloads are not erased.');};
$('source-query').oninput=render;$('source-relation').onchange=render;
$('source-export').onclick=()=>{if(ledger)download(JSON.stringify(validateSourceNotes(ledger),null,2)+'\n','network-source-notes.json','application/json');};
$('source-report').onclick=()=>{if(ledger)download(sourceBrief(ledger),'network-source-brief.txt','text/plain');};
render();
