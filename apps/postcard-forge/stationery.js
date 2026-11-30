// SPDX-License-Identifier: GPL-2.0-only
import { escapeXml as e, validateProject } from './core.js';
export const SHEETS = Object.freeze([
  {id:'field-letter',name:'The field letter',note:'A new V-mail-inspired correspondence form. Not a reproduction or an official military form.'},
  {id:'folding-letter',name:'The folding letter',note:'An original three-panel letter with two fold guides. Add an envelope and valid postage.'},
  {id:'notecards',name:'Four small hellos',note:'Four original note cards per sheet, with cut guides. Not sized for retail postcard postage.'},
  {id:'mail-log',name:'The correspondence ledger',note:'A printable, twenty-line incoming / outgoing mail log. No personal data is stored.'},
  {id:'cipher-wheel',name:'A paper cipher wheel',note:'Two alphabet rings for a simple substitution game. This is not secure cryptography.'},
  {id:'date-keeper',name:'The perpetual date keeper',note:'An undated twelve-month birthday and anniversary list, to use year after year.'},
]);
function lines(value,max=70,total=25) {
  const all=[];
  for(const paragraph of value.split('\n')){
    if(!paragraph){all.push('');continue;}
    let line='';for(const word of paragraph.split(/\s+/u)){
      for(const part of (word.match(new RegExp('.{1,'+max+'}','gu'))??[''])){
        if(line&&(line+' '+part).length>max){all.push(line);line='';}line+=(line?' ':'')+part;
      }
    }all.push(line);
  }return all.slice(0,total);
}
function textLines(value,x,y,{max=68,total=25,size=14,step=23}={}){return `<g font-family="Georgia,serif" font-size="${size}" fill="#304a3b">${lines(value,max,total).map((l,i)=>`<text x="${x}" y="${y+i*step}">${e(l)}</text>`).join('')}</g>`;}
export function stationerySvg(id,project) {
  const p=validateProject(project);if(!SHEETS.some(s=>s.id===id))throw new Error('Unknown stationery sheet.');
  const head=(title,sub)=>`<text x="60" y="82" font-family="Georgia,serif" font-size="32" fill="#304a3b">${title}</text><text x="62" y="109" font-family="Arial,sans-serif" font-size="9" letter-spacing="2" fill="#9e563b">${sub}</text><path d="M60 130h730" stroke="#9ca991"/>`;
  const footer='<text x="60" y="1055" font-family="Arial,sans-serif" font-size="8" fill="#84917b">POSTCARD FORGE / ORIGINAL OPEN STATIONERY / PRINT AT 100% / NOT POSTAGE</text>';
  let body='';
  if(id==='field-letter')body=head('A letter from here.','PERSONAL CORRESPONDENCE / A NEW V-MAIL-INSPIRED FORM')+`<g fill="none" stroke="#9ca991"><rect x="60" y="158" width="350" height="112"/><rect x="430" y="158" width="360" height="112"/><path d="M60 300h730M60 982h730"/></g><g font-family="Arial,sans-serif" font-size="9" fill="#9e563b"><text x="76" y="182">TO</text><text x="446" y="182">FROM</text><text x="60" y="1011">A REUSABLE LETTER FORM — NOT AN OFFICIAL WARTIME DOCUMENT</text></g>`+textLines([p.recipient,p.street,p.unit,[p.city,p.state,p.zip].filter(Boolean).join(' ')].filter(Boolean).join('\n'),76,205,{max:39,total:4,size:12,step:17})+textLines(p.sender,446,205,{max:40,total:4,size:12,step:17})+textLines(p.message,76,340,{max:76,total:27,size:14,step:23});
  if(id==='folding-letter')body=head('A thought, folded for you.','WRITE / FOLD INTO THIRDS / PLACE IN AN ENVELOPE')+`<g fill="none" stroke="#a6b29c" stroke-dasharray="5 5"><path d="M35 366.667h780M35 733.333h780"/></g><g font-family="Arial,sans-serif" font-size="8" fill="#8b987f"><text x="65" y="355">FOLD 1</text><text x="65" y="722">FOLD 2</text></g>`+textLines(p.message,75,189,{max:74,total:22,size:14,step:24});
  if(id==='notecards'){
    body=head('Four small hellos.','CUT ON THE DOTTED LINES / NOTE CARDS, NOT POSTAGE');
    for(let i=0;i<4;i++){
      const x=60+(i%2)*375,y=170+Math.floor(i/2)*400;
      body+=`<rect x="${x}" y="${y}" width="355" height="380" fill="none" stroke="#a4af99" stroke-dasharray="3 5"/><circle cx="${x+177}" cy="${y+82}" r="25" fill="none" stroke="#b75232"/><path d="M${x+158} ${y+84}h38m-19-19v38" stroke="#b75232"/><text x="${x+177}" y="${y+145}" text-anchor="middle" font-family="Georgia,serif" font-size="27" fill="#314d3e">A small hello.</text><g stroke="#d5dacd">${[205,240,275,310].map(z=>`<path d="M${x+28} ${y+z}h300"/>`).join('')}</g>`;
    }
  }
  if(id==='mail-log'){
    body=head('The correspondence ledger.','GIVE YOUR LETTERS A LITTLE PLACE TO LAND')+`<g font-family="Arial,sans-serif" font-size="10" fill="#304a3b"><text x="70" y="175">DATE</text><text x="170" y="175">TO / FROM</text><text x="475" y="175">IN / OUT</text><text x="585" y="175">NOTES / REPLY</text></g><g fill="none" stroke="#c5cebc">${Array.from({length:21},(_,i)=>`<path d="M60 ${195+i*38}h730"/>`).join('')}<path d="M155 150v805M458 150v805M570 150v805"/></g>`;
  }
  if(id==='cipher-wheel'){
    body=head('A paper cipher wheel.','A LETTER-WRITING TOY / NOT SECURE ENCRYPTION');
    for(const[cx,cy,r]of[[425,390,200],[425,820,155]]){
      body+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#304a3b"/><circle cx="${cx}" cy="${cy}" r="3" fill="none" stroke="#b75232"/>`;
      for(let i=0;i<26;i++){
        const a=(i*360/26-90)*Math.PI/180,x=cx+Math.cos(a)*(r-25),y=cy+Math.sin(a)*(r-25);
        body+=`<text x="${x.toFixed(2)}" y="${(y+5).toFixed(2)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" fill="#304a3b">${String.fromCharCode(65+i)}</text>`;
      }
    }
    body+='<text x="425" y="389" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="#304a3b">Turn a letter into another.</text><text x="425" y="420" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#84917b">CUT BOTH CIRCLES / FASTEN THE CENTRES / ROTATE</text>';
  }
  if(id==='date-keeper'){
    body=head('A year of people to remember.','AN UNDATED BIRTHDAY & ANNIVERSARY KEEPER');
    const months=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    months.forEach((m,i)=>{
      const x=60+i%3*250,y=174+Math.floor(i/3)*205;
      body+=`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="10" letter-spacing="2" fill="#b75232">${m}</text><g stroke="#cbd2c4">${Array.from({length:5},(_,j)=>`<path d="M${x} ${y+28+j*30}h225"/>`).join('')}</g>`;
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="8.5in" height="11in" viewBox="0 0 850 1100" role="img" aria-label="${e(SHEETS.find(s=>s.id===id).name)}"><title>${e(SHEETS.find(s=>s.id===id).name)}</title><desc>Original Forge design, not a reproduced Letter Writers Alliance PDF. Not valid postage.</desc><rect width="850" height="1100" fill="#fffdf7"/>${body}${footer}</svg>`;
}
