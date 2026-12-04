import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { createCipherCore } from '../tools/utility-restoration/cipher-core.mjs';
import { CIPHER_SOURCE, CIPHER_VARIANTS, CIPHER_TABS, CIPHER_LIMITS, compareCipherVariants, createCipherBuild } from '../tools/utility-restoration/cipher.mjs';
import { ROOT, hash } from '../tools/utility-restoration/common.mjs';
import { cipherBindings } from './lib-cipher-bindings.mjs';
const core=createCipherCore();
const api=cipherBindings(['bo','Gc','vv','Fp','Yr','T1','Bc','Sn','D1','d0','fo','l0','c0','Zv','Xr','tv','sv','Q1','J1','$1','ev','Z0','EN','MN','RN','BN','UN','LN','zN','KN','GN','ON','_N','DN','IN','TN','AN','mv','hv','n0','a0','G2','_2','x0','gN','bN','hN','pN','xN','fN','yx','vx','XN','Zr','ox','u0']);
const one=(id,input,params={})=>api.bo.find(row=>row.id===id).run(input,params);
const params=row=>Object.fromEntries((row.params||[]).map(p=>[p.key,p.defaultValue]));
const plain='ATTACKATDAWN';

test('all five originals remain byte-identical; latest supplied complete 29-tab superset is retained',()=>{
  const rows=compareCipherVariants();assert.deepEqual(rows.map(r=>r.tabs.length),[16,23,27,27,29]);
  for(const pin of CIPHER_VARIANTS){const bytes=readFileSync(join(ROOT,pin.file));assert.equal(bytes.length,pin.bytes);assert.equal(hash(bytes),pin.sha256);}
  for(const old of rows)assert.ok(old.tabs.every(id=>CIPHER_TABS.includes(id)));
  assert.equal(CIPHER_SOURCE,CIPHER_VARIANTS.at(-1));assert.equal(api.bo.length,32);assert.equal(api.Gc.length,14);assert.equal(api.vv.length,38);
  assert.match(CIPHER_LIMITS.secom,/NOT exact historical/u);assert.match(CIPHER_LIMITS.kl7,/36-contact/u);
});
// Every actual Kitchen registry operation has a fixed assertion; directory entries
// are NOT counted as executable ciphers. Vectors are independent standard controls.
const kitchenCases=[
 ['to-base64','Berlin 🌍',{},Buffer.from('Berlin 🌍').toString('base64')],
 ['from-base64',Buffer.from('Berlin 🌍').toString('base64'),{},'Berlin 🌍'],
 ['to-hex','A🌍',{},'41 f0 9f 8c 8d'],['from-hex','41 f0 9f 8c 8d',{},'A🌍'],
 ['to-binary','é',{},'11000011 10101001'],['from-binary','11000011 10101001',{},'é'],
 ['url-encode','a b/é',{},'a%20b%2F%C3%A9'],['url-decode','a%20b%2F%C3%A9',{},'a b/é'],
 ['to-morse','SOS 2',{},'... --- ... / ..---'],['from-morse','... --- ... / ..---',{},'SOS 2'],
 ['a1z26-encode','AB Z',{},'1-2-/-26'],['a1z26-decode','1-2-/-26',{},'AB Z'],
 ['caesar','Abc XYZ!',{shift:'-29'},'Xyz UVW!'],['rot13','Hello!',{},'Uryyb!'],['rot47','Hello!',{},'w6==@P'],['atbash','Abc XYZ!',{},'Zyx CBA!'],
 ['vigenere-enc','ATTACKATDAWN',{key:'LEMON'},'LXFOPVEFRNHR'],['vigenere-dec','LXFOPVEFRNHR',{key:'LEMON'},'ATTACKATDAWN'],
 ['rail-fence','WEAREDISCOVEREDFLEEATONCE',{rails:'3'},'WECRLTEERDSOEEFEAOCAIVDEN'],
 ['affine','AFFINECIPHER',{a:'5',b:'8'},'IHHWVCSWFRCP'],['bacon','ABC',{},'AAAAA AAAAB AAABA'],
 ['substitute','Abc!',{alphabet:'ZYXWVUTSRQPONMLKJIHGFEDCBA'},'Zyx!'],['substitute-decode','Zyx!',{alphabet:'ZYXWVUTSRQPONMLKJIHGFEDCBA'},'Abc!'],
 ['hash-sha256','abc',{},'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],['hash-fnv1a','hello',{},'4f9f2cab'],
 ['reverse','A🌍B',{},'B🌍A'],['to-upper','Abc',{},'ABC'],['to-lower','Abc',{},'abc'],['remove-ws',' a\n b\t',{},'ab'],['remove-nonalpha','A1 é B2',{},'AB'],
 ['split-blocks','A🌍BC',{size:'2'},'A🌍 BC'],['xor','abc',{key:'K'},'*)(']
];
for(const[id,input,p,expected]of kitchenCases)test('Kitchen actual registry operation: '+id,()=>assert.equal(one(id,input,p),expected));

test('strict malformed, empty, oversized and expansion/bounds paths do not fake a successful recipe',()=>{
  for(const[id,input,p]of [['from-base64','QQ=',{}],['from-base64','QR==',{}],['from-hex','0xz1',{}],['from-hex','f',{}],['from-binary','0000000',{}],['from-binary','0000000x',{}],['url-decode','%E0%A4',{}],['from-morse','..--invalid',{}],['a1z26-decode','1junk',{}],['affine','A',{a:'2'}],['caesar','A',{shift:'1.5'}],['rail-fence','A',{rails:'999999999'}],['split-blocks','A',{size:'0'}],['substitute','A',{alphabet:'A'.repeat(26)}]])assert.throws(()=>one(id,input,p),id);
  assert.equal(one('from-base64',''), '');assert.equal(one('from-hex',''), '');assert.equal(one('from-binary',''), '');
  assert.match(core.pipeline('x'.repeat(16385),[],api.bo).error,/refused/u);
  assert.match(core.pipeline('abc',Array.from({length:33},()=>({opId:'rot13'})),api.bo).error,/32/u);
  assert.match(core.pipeline('A',[{opId:'missing'}],api.bo).error,/Unknown/u);
  const failed=core.pipeline('A',[{opId:'to-base64',params:{}},{opId:'from-hex',params:{}}],api.bo);assert.equal(failed.result,'');assert.ok(failed.error);assert.equal(failed.steps.length,1);
});
test('retained pure SHA-256 matches node:crypto at padding boundaries and for Unicode',()=>{
  for(const input of ['', '🌍 Berlin é','x'.repeat(55),'x'.repeat(56),'x'.repeat(63),'x'.repeat(64),randomBytes(1024).toString('hex')])assert.equal(one('hash-sha256',input),createHash('sha256').update(input).digest('hex'));
});
test('strict recipe schema preserves hostile text as inert data and rejects unknown keys/ops/params',()=>{
  const value={schema:'cipher-recipe/1',input:'<img src=x onerror=alert(1)>',recipe:[{opId:'caesar',params:{shift:'0'}}]};assert.deepEqual(core.recipe(JSON.stringify(value),api.bo),value);
  for(const bad of [{...value,extra:true},{...value,recipe:[{opId:'unknown',params:{}}]},{...value,recipe:[{opId:'caesar',params:{constructor:'attack'}}]},{...value,recipe:[{opId:'caesar',params:{shift:3}}]},{...value,input:'x'.repeat(16385)}])assert.throws(()=>core.recipe(bad,api.bo));
});
const portCases={
 autokey:['ATTACKATDAWN',{key:'QUEENLY'},'QNXEPVYTWTWP','ATTACKATDAWN'],
 beaufort:['ATTACKATDAWN',{key:'SECRET'},'SLJRCJSLZRIG','ATTACKATDAWN'],
 porta:['ATTACKATDAWN',{key:'COMMAND'},'OMATPQOFXTDA','ATTACKATDAWN'],
 scytale:['ATTACKATDAWN',{diameter:'4'},'ACDTKATAWATN','ATTACKATDAWN'],
 navajo:['AB',{},'WOL-LA-CHEE SHUSH','AB'],
 rc4:['Plaintext',{key:'Key'},'BBF316E8D940AF0AD3','Plaintext'],
 rle:['111AA🌍🌍',{},'rle1.[[3,"1"],[2,"A"],[2,"🌍"]]','111AA🌍🌍'],
 piglatin:['hello',{},'ellohay','hello'],
 base58:['Hello World',{},'JxF12TrwUP45BMd',null],
 adler32:['Wikipedia',{},'11E60398',null],crc32:['123456789',{},'CBF43926',null],elf32:['abc',{},'00006783',null],xor8:['abc',{},'60',null],sum8:['abc',{},'26',null]
};
for(const row of api.Gc)test('full supplied port registry operation: '+row.id,()=>{const[input,p,expected,back]=portCases[row.id];const actual=row.encrypt(input,p);assert.equal(actual,expected);if(back!==null)assert.equal(row.decrypt(actual,p),back)});

test('byte-oriented legacy demonstrations have truthful UTF-8 and bounded unambiguous RLE/RC4 behavior',()=>{
  const rc4=api.Gc.find(r=>r.id==='rc4');assert.equal(rc4.decrypt(rc4.encrypt('Berlin 🌍',{key:'é secret'}),{key:'é secret'}),'Berlin 🌍');
  for(const bad of ['999999999A','rle1.[[999999999,"A"]]','rle1.[[2,"AB"]]','rle1.[[-1,"A"]]'])assert.throws(()=>core.rleDecode(bad));
  for(const bad of ['a','zz'])assert.throws(()=>core.rc4(bad,'Key',true));assert.throws(()=>core.rc4('a',''));
  for(const row of api.Gc)assert.throws(()=>row.encrypt('a'.repeat(16385),params(row)));
  assert.throws(()=>api.Gc.find(r=>r.id==='autokey').encrypt('A',{key:'123'}));assert.throws(()=>api.Gc.find(r=>r.id==='scytale').encrypt('A',{diameter:'100000000'}));
});
test('all Enigma wirings are permutations/reflections, and five independent py-enigma vectors/step traces agree',()=>{
  for(const rotor of Object.values(api.Yr))assert.equal(core.permutation(rotor.wiring),rotor.wiring);
  for(const reflector of Object.values(api.T1))for(let i=0;i<26;i++){assert.equal(reflector.wiring[reflector.wiring.charCodeAt(i)-65],String.fromCharCode(65+i));assert.notEqual(reflector.wiring[i],String.fromCharCode(65+i));}
  const fixture=JSON.parse(readFileSync(join(ROOT,'tests/fixtures/cipher-enigma-reference.json'),'utf8'));
  for(const[id,wiring]of Object.entries(fixture.wiringReference.rotors))assert.equal(api.Yr[id].wiring,wiring,id);for(const[id,wiring]of Object.entries(fixture.wiringReference.reflectors))assert.equal(api.T1[{'B':'UKW-B','C':'UKW-C','B-Thin':'UKW-B Thin','C-Thin':'UKW-C Thin'}[id]].wiring,wiring,id);
  for(const row of fixture.rows){const machine=new api.Fp(row);assert.equal(machine.processText(row.plain),row.cipher,row.name);assert.equal(new api.Fp(row).processText(row.cipher),row.plain);const stepped=new api.Fp(row);const states=[...row.plain].map(c=>{stepped.encryptChar(c);return stepped.getConfig().rotorPositions.join('')});assert.deepEqual(states,row.states,row.name);}
  const config=fixture.rows[0];assert.throws(()=>new api.Fp({...config,rotors:['I','I','III']}));assert.throws(()=>new api.Fp({...config,plugboard:[['A','B'],['A','C']]}));
});
test('Lorenz model represents and round-trips ALL 32 teaching symbols; seeded pins are not claimed historical',()=>{
  for(let code=0;code<32;code++){assert.equal(typeof api.D1[code],'string');assert.equal(api.Sn[api.D1[code]],code);}
  const source=Array.from({length:32},(_,i)=>api.D1[i]).join('').repeat(3);assert.equal(new api.Bc().processText(new api.Bc().processText(source).output).output,source);
});
test('Chaocipher official standard alphabet known answer, trace continuity and malformed alphabet refusal',()=>{
  const left='HXUCZVAMDSLKPEFJRIGTWOBNYQ',right='PTLNBQDEOYSFAVZKGJRIHWXUMC',input='WELLDONEISBETTERTHANWELLSAID',cipher='OAHQHCNYNXTSZJRRHJBYHQKSOUJY';
  assert.equal(new api.d0(left,right).processText(input,'encrypt').output,cipher);assert.equal(new api.d0(left,right).processText(cipher,'decrypt').output,input);
  const m=new api.d0(left,right);const a=m.processText(input.slice(0,5),'encrypt'),b=m.processText(input.slice(5),'encrypt');assert.equal(a.output+b.output,cipher);assert.equal(a.traces.at(-1).leftAfter,b.traces[0].leftBefore);
  assert.throws(()=>new api.d0('A'.repeat(26),right));for(const preset of api.fo){core.permutation(preset.left);core.permutation(preset.right);}
});
test('synthetic rotor models retain actual inverse/state operations, with no historical fidelity inference',()=>{
  for(const wiring of api.Xr)core.permutation(wiring);
  const text='ROTORTESTMESSAGE',positions=Array(8).fill(0),ids=[1,4,7,12,15,3,9,11],notches=[1,2,3,4,5,6,7,8];const encrypted=new api.l0(ids,notches,positions).processText(text,'encrypt');assert.equal(new api.l0(ids,notches,positions).processText(encrypted,'decrypt'),text);
  assert.equal(new api.c0().processText(new api.c0().processText(text)),text);
  for(const model of ['C-52','CX-52'])assert.equal(new api.Zv(model).processText(new api.Zv(model).processText('A B')), 'AXB');
});
test('manual OTP never repeats short pads and secure random failure has no Math.random fallback',()=>{
  assert.equal(api.TN('HELLO','XMCKL').ciphertext,'EQNVZ');assert.equal(api.AN('EQNVZ','XMCKL'),'HELLO');assert.throws(()=>api.TN('HELLO','X'));assert.throws(()=>api.AN('HELLO',''));
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto');try{Object.defineProperty(globalThis,'crypto',{configurable:true,value:undefined});assert.throws(()=>core.randomText(1),/unavailable/u);}finally{Object.defineProperty(globalThis,'crypto',descriptor)}
  assert.throws(()=>core.randomText(16385));assert.throws(()=>core.splitDigits('1',9));
});
test('Playfair, four-square and Trifid correct vectors/round trips include X repeats, dots and odd decryption refusal',()=>{
  const known='BMODZBXDNABEKUDMUIXMMOUVIF';assert.equal(api.ON('HIDETHEGOLDINTHETREESTUMP','PLAYFAIR EXAMPLE'),known);assert.equal(api._N(known,'PLAYFAIR EXAMPLE'),'HIDETHEGOLDINTHETREXESTUMP');assert.equal(api.ON('XX','KEY').length,4);assert.throws(()=>api._N('ABC','KEY'));
  for(let length=0;length<60;length++){const s='ABCDEFGHIJKLMNOPQRSTUVWXYZ.'.repeat(3).slice(0,length);assert.equal(api.UN(api.BN(s,'TRIFID'), 'TRIFID'),s);const letters=s.replace(/[J.]/gu,'I');const squared=api.LN(letters,'EXAMPLE','KEYWORD');assert.equal(api.zN(squared,'EXAMPLE','KEYWORD'),letters+(letters.length%2?'X':''));}
  assert.throws(()=>api.BN('A','KEY',0));assert.throws(()=>api.UN('A','KEY',Infinity));assert.throws(()=>api.zN('ABC','A','B'));
});
test('manual checkerboard, tap and stable duplicate-key double transposition preserve their documented normalized alphabets',()=>{
  const board=api.EN();const data=api.MN(plain,board);assert.equal(api.RN(data,board),plain);
  assert.equal(api.KN('HELLO'),'2-3 / 1-5 / 3-1 / 3-1 / 3-4');assert.equal(api.GN(api.KN('HELLO')),'HELLO');assert.throws(()=>api.GN('1junk-2'));assert.throws(()=>api.GN('9-1'));
  for(const key of ['BALLOON','A','SECRET'])for(let length=0;length<60;length++){const s='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(3).slice(0,length);assert.equal(api.IN(api.DN(s,key,'BANANA'),key,'BANANA'),s)}
});
test('SECOM row-rotation MODEL repairs every partial-row occupancy and preserves digits/spaces, not exact historical SECOM',()=>{
  const key='MAKE NEW FRIENDS BUT KEEP THE OLD';assert.equal(api.Z0(key).firstDigits,'7162830495');assert.equal(api.Z0(key).seedDigits,'0880939030');
  for(const width of [2,3,7,11,20])for(let length=0;length<70;length++){const input='0123456789'.repeat(7).slice(0,length),k='1134567890'.repeat(2).slice(0,width);assert.equal(api.J1(api.Q1(input,k),k),input);assert.equal(api.ev(api.$1(input,k),k),input);}
  for(const input of ['', 'A','MEET AT 1400','RV TOMORROW AT 1400PM TO COMPLETE TRANSACTION'])assert.equal(api.sv(api.tv(input,key).ciphertext,key).decoded,input);
  assert.throws(()=>api.tv('unsupported *',key));assert.throws(()=>api.sv('not digits',key));assert.throws(()=>api.tv('A',key,2.5,11));
});
test('experimental Gödel/VIC and Gronsfeld variants retain real normalized encrypt/decrypt operations',()=>{
  for(const message of ['',plain,'HELLOWORLD'])for(const seed of ['12345','18002797866']){const e=api.mv(message,seed,4);assert.equal(api.hv(e.ciphertext,seed,4).plaintext,message);const g=api.n0(message,seed,4);assert.equal(api.a0(g.ciphertext,seed,4).plaintext,message);}
});
test('RS44 model refuses silent truncation/bad declared lengths and round-trips actual partial raster placements',()=>{
  const raster=api.x0(10,12,42);for(const s of ['', 'A',plain,'ABCDEFGHIJKLMNOPQRSTUVWXYZ']){const e=api.G2(s,raster,2,3);assert.equal(api._2(e.ciphertext,raster,2,3,s.length),s)}
  assert.throws(()=>api.G2('A'.repeat(1000),raster,0,0));assert.throws(()=>api._2('ABC',raster,0,0,4));assert.throws(()=>api.G2('A',raster,10,0));
});
test('additive sharing uses exact supported data and refuses inconsistent lengths/invalid text instead of fabricating reconstruction',()=>{
  const shares=core.splitDigits('0012 3456789',8);assert.equal(core.combineDigits(shares),'00123456789');assert.equal(new Set(shares).size,8);
  const text=core.encodeShareText('MEET AT DAWN');assert.equal(core.decodeShareText(core.combineDigits(core.splitDigits(text,3))),'MEET AT DAWN');
  for(const rows of [[],['1'],['12','1'],['12','1x'],Array(9).fill('12')])assert.throws(()=>core.combineDigits(rows));
  assert.throws(()=>core.encodeShareText('é!'));assert.throws(()=>core.decodeShareText('3'));assert.throws(()=>core.decodeShareText('99'));assert.throws(()=>core.splitDigits('12oops',3));
});
test('retained grid shifts, frequency/IoC instruments, MU rules and bounded Gödel demonstrations remain operational',()=>{
  const grid=api.Zr('ABCDEFGHIJKLMNOP',4);const moved=api.ox(grid,{type:'row',index:0,direction:'left'});assert.equal(moved[0].join(''),'BCDA');assert.equal(grid[0].join(''),'ABCD');assert.equal(api.ox(moved,{type:'row',index:0,direction:'right'})[0].join(''),'ABCD');
  assert.equal(api.yx('AAB!').counts.A,2);assert.equal(api.vx('AAAA'),1);assert.equal(api.vx('ABCD'),0);assert.equal(api.XN('ABC',4).length,4);
  assert.equal(api.hN('MI'),'MIU');assert.equal(api.pN('MI'),'MII');assert.equal(api.xN('MIII'),'MU');assert.equal(api.fN('MUUI'),'MI');
  const number=api.gN('0=0');assert.equal(api.bN(number.value),'0=0');assert.equal(api.gN('0'.repeat(21)).overflow,true);
});
test('full repaired app builds deterministically with a restrictive script hash, fresh DOM and no remote resources',()=>{
  const a=createCipherBuild(),b=createCipherBuild();assert.deepEqual(a,b);const html=a.get('index.html'),dom=new JSDOM(html),document=dom.window.document;
  assert.ok(html.length>1000000);assert.equal(document.getElementById('root').children.length,0);assert.equal(document.scripts.length,1);assert.equal(document.querySelector('link,script[src],iframe,object'),null);
  const csp=document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;assert.match(csp,/connect-src 'none'/u);assert.match(csp,/worker-src 'none'/u);assert.doesNotMatch(csp,/unsafe-eval/u);assert.match(csp,new RegExp(createHash('sha256').update(document.scripts[0].textContent).digest('base64').replace(/[+/$]/gu,'\\$&')));
  const receipt=JSON.parse(a.get('provenance.json'));assert.equal(receipt.outputs['index.html'].sha256,hash(html));assert.equal(receipt.acceptance.publicCatalogAdded,false);assert.equal(receipt.acceptance.historicalMachineFidelityAllVerified,false);assert.equal(receipt.acceptance.redistributionRightsVerified,false);
});
