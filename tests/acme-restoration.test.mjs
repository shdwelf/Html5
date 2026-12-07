import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync, renameSync, symlinkSync, unlinkSync, linkSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { parse } from 'acorn';
import { ROOT, hash } from '../tools/utility-restoration/common.mjs';
import { ACME_SOURCE, extractAcmeSuite, bundleAcmeSuite, inspectAcmeDependencies, verifyAcmeDependencies, verifyAcmeHostToolchain, createAcmeBuild } from '../tools/utility-restoration/acme.mjs';
import { createAcmeCore } from '../tools/utility-restoration/acme-core.mjs';
import { SUITE_LIMITS, suiteText, reverseParagraphs, meanMoon, generateLyrics, createAcmeSession, serverConfig, vectorArt, serializeVector } from '../tools/utility-restoration/acme-suite-core.mjs';
import { stripCssSource } from '../tools/utility-restoration/acme-css-source.mjs';
import { createAcmeWorkerProtocol } from '../tools/utility-restoration/acme-worker.mjs';
const snapshot = extractAcmeSuite(), bundles = await bundleAcmeSuite(), files = await createAcmeBuild(), core = createAcmeCore();
const cli = (...args) => spawnSync(process.execPath, ['tools/utility-restoration/build-local.mjs', ...args], { cwd: ROOT, encoding: 'utf8' });

test('immutable complete ACME source, 23 registry identities, 17 routes and six manual-only rows are preserved, not counted as 23 working apps', () => {
  const bytes = readFileSync(join(ROOT, ACME_SOURCE.file)); assert.equal(bytes.length, 498003); assert.equal(hash(bytes), ACME_SOURCE.sha256);
  assert.equal(snapshot.data.registry.length, 23); assert.equal(snapshot.data.registry.filter(r => r.interactiveComponent).length, 17);
  assert.deepEqual(snapshot.data.registry.filter(r => !r.interactiveComponent).map(r => r.id), ['ablog','bigint','hgrep','leakfinder','mudecode','thumbnail_index']);
  assert.equal(snapshot.retainedBindings.length, 6); assert.equal(snapshot.originalStyles.length, 2);
  for (const row of snapshot.data.registry) { assert.equal(typeof row.manPageContent, 'string'); assert.ok(snapshot.retained.includes(JSON.stringify(row.manPageContent).replaceAll('<','\\u003c'))); }
});
test('all supplied literal pools, original globe and C/JS/Python/HTML samples remain inert data with their real mismatches', () => {
  assert.deepEqual(snapshot.data.lyrics.map(a => a.length), [7,7,4,4,4,4]); assert.equal(snapshot.data.globe.length, 15);
  assert.deepEqual(Object.keys(snapshot.data.quines), ['c','js','py','html5']); assert.match(snapshot.data.quines.html5, /onload=/u);
  assert.equal(snapshot.data.palindromeSample.length, 112); assert.equal(core.palindrome(snapshot.data.palindromeSample).firstMismatch, 3);
  assert.equal(core.palindrome(snapshot.data.palindromeSample).compiledOrExecuted, false);
});
test('ACME independently adopts nine exact legitimate npm packages and 95 source/notice files, with full Feather and Acorn supplements', () => {
  const actual = inspectAcmeDependencies(bundles), { lock, notices } = verifyAcmeDependencies(bundles);
  assert.deepEqual(actual, lock); assert.equal(lock.packages.length, 9); assert.equal(lock.files.length, 95);
  assert.deepEqual(Object.fromEntries(lock.packages.map(p => [p.name,p.version])), { acorn:'8.19.0', entities:'8.0.0', esbuild:'0.28.2', 'lucide-react':'0.468.0', parse5:'8.0.1', react:'19.2.6', 'react-dom':'19.2.6', scheduler:'0.27.0', tailwindcss:'4.1.17' });
  for (const p of lock.packages) { assert.match(p.integrity, /^sha512-/u); assert.equal(new URL(p.resolved).hostname,'registry.npmjs.org'); for (const file of p.licenses) assert.ok(notices.includes(readFileSync(join(ROOT,file),'utf8'))); }
  for (const file of lock.supplementalNotices) assert.ok(notices.includes(readFileSync(join(ROOT,file),'utf8')));
  assert.match(notices,/Cole Bemis/u); assert.match(notices,/Marijn Haverbeke/u); assert.match(lock.scope,/Not original embedded/u);
  const tampered=structuredClone(lock);tampered.files[0].sha256='0'.repeat(64);assert.throws(()=>verifyAcmeDependencies(bundles,tampered),/lock mismatch/u);
});
test('host compiler native identity is checked separately before bundling, refuses platform/byte/SRI/override drift and does not claim native source reproducibility', () => {
  const host=verifyAcmeHostToolchain();assert.equal(host.package.name,'@esbuild/linux-x64');assert.equal(host.files.length,4);assert.equal(host.receipt.allRegularMembersMatch,true);assert.equal(host.receipt.lifecycleRun,false);assert.match(host.scope,/Not source-to-binary/u);
  for(const change of [h=>h.arch='unsupported',h=>h.package.integrity='sha512-unreviewed',h=>h.files[1].sha256='0'.repeat(64),h=>h.files.pop()]){const bad=structuredClone(host);change(bad);assert.throws(()=>verifyAcmeHostToolchain(bad));}
  const old=process.env.ESBUILD_BINARY_PATH;try{process.env.ESBUILD_BINARY_PATH='/unreviewed/host';assert.throws(()=>verifyAcmeHostToolchain(),/overridden/u);}finally{if(old===undefined)delete process.env.ESBUILD_BINARY_PATH;else process.env.ESBUILD_BINARY_PATH=old;}
});
test('source review records actual registry tarball SRI/member identity and pinned documentation, not vulnerability/native or original-app rights approval', () => {
  const review=JSON.parse(readFileSync(join(ROOT,'tools/utility-restoration/acme-source-review.json'),'utf8'));
  assert.equal(review.npmSources.packages.length,9);for(const p of review.npmSources.packages){assert.equal(p.installedRegularFilesMatchTarball,true);assert.match(p.tarballSha256,/^[a-f0-9]{64}$/u);}
  for(const ref of review.references){assert.match(ref.commit,/^[a-f0-9]{40}$/u);assert.match(ref.rootTree,/^[a-f0-9]{40}$/u);assert.match(ref.blob,/^[a-f0-9]{40}$/u);assert.equal(ref.executed,false);}
  assert.equal(review.reviewGates.dependencySourceAndFullNoticesAdopted,true);for(const key of ['originalDependencyEqualityVerified','originalApplicationRightsVerified','independentSecurityAudit','fullHostNativeBinaryAudit','publicPackagingApproved','nativeDeviceAcceptance'])assert.equal(review.reviewGates[key],false);
});
test('retained full header/card/list/manual-history/main shell has no original storage/boot/raw-markup/self-snapshot side effects', () => {
  parse(snapshot.retained,{ecmaVersion:'latest',sourceType:'module'});
  assert.doesNotMatch(snapshot.retained,/localStorage|sessionStorage|dangerouslySetInnerHTML|setTimeout|documentElement\.outerHTML|btoa\(/u);
  for(const text of ['Suite home','Catalog sort order','Session theme','Supplied manual (unverified)','Original-app redistribution rights: UNVERIFIED','Routed panels:','Manual only','No completed result'])if(text!=='No completed result')assert.ok(snapshot.retained.includes(text),text);
  for(const row of snapshot.data.reviews.filter(r=>r.component))assert.ok(snapshot.retained.includes('Adapters.'+({phoon:'Phoon',globe:'Globe',e:'Editor',bigcal:'BigCal',closest_fractions:'Fractions',factor:'Factor',texttohtml:'TextHtml',text_manipulators:'TextTools',country:'Country',c_otto_c:'Palindrome',saytime:'SayTime',x11_doodles:'Doodles',timedate:'TimeDate',securepage:'SecurePage',postscript_hacks:'VectorHacks',http_servers:'HttpTools',quine:'Quine'}[row.id])));
});
test('full suite output is deterministic, offline, hash-CSP/no eval and contains complete notices, with truthful acceptance/provenance', async () => {
  assert.deepEqual(await createAcmeBuild(),files);const html=files.get('index.html'),dom=new JSDOM(html),d=dom.window.document;
  try{assert.equal(d.scripts.length,1);assert.equal(d.scripts[0].src,'');assert.equal(d.querySelectorAll('link,iframe,object,embed,base,form,[onclick]').length,0);assert.equal(d.querySelectorAll('style').length,1);
    const script=d.scripts[0].textContent;parse(script,{ecmaVersion:'latest',sourceType:'module'});const digest=createHash('sha256').update(script).digest('base64'),policy=d.querySelector('meta[http-equiv]').content;
    assert.ok(policy.includes("script-src 'sha256-"+digest+"'"));assert.match(policy,/connect-src 'none'/u);assert.match(policy,/worker-src blob:/u);assert.doesNotMatch(policy,/unsafe-eval|https:/u);assert.equal(d.getElementById('root').childElementCount,0);assert.ok(Buffer.byteLength(html)<SUITE_LIMITS.selfBytes);
    const p=JSON.parse(files.get('provenance.json'));assert.equal(p.utility,'acme-suite');assert.equal(p.originalExecuted,false);assert.equal(p.adaptedSuiteImplemented,true);assert.equal(p.worker.deadlineMilliseconds,4000);assert.equal(p.sourceRegions.length,6);assert.equal(p.acceptance.encryptionImplemented,false);assert.equal(p.acceptance.publicCatalogAdded,false);assert.equal(p.acceptance.nativeAcceptance,false);
  }finally{dom.window.close();}
});
test('suite Unicode/control/size/line policy refuses lossy or unbounded text without silently truncating', () => {
  assert.equal(suiteText('A😀e\u0301\r\n\t'),'A😀e\u0301\r\n\t');assert.equal(suiteText('x'.repeat(65536)).length,65536);
  for(const value of ['x'.repeat(65537),'\ud800','\udfff','a\0b','\x7f','a\n'.repeat(4096)])assert.throws(()=>suiteText(value));
  assert.equal(suiteText('a\n'.repeat(4095)).length,8190);
});
test('three independent buffers and complete plaintext JSON imports round-trip exactly and reject partial/extra-key/Unicode failure atomically', () => {
  const s=createAcmeSession();s.setBuffer('scratch.txt','\n<hostile>😀\n');s.setBuffer('notes.md','second');assert.equal(s.getBuffer('script.sh'),'');
  const original=s.exportBuffers(),copy=createAcmeSession();copy.importBuffers(original);assert.equal(copy.exportBuffers(),original);
  for(const bad of [JSON.stringify({schema:'acme-editor-buffers/1',buffers:{'scratch.txt':'changed','notes.md':'ok','script.sh':'\ud800'}}),JSON.stringify({schema:'acme-editor-buffers/1',buffers:{'scratch.txt':'changed','notes.md':'ok','script.sh':'ok',extra:'x'}}),'{}']){assert.throws(()=>s.importBuffers(bad));assert.equal(s.exportBuffers(),original);}
  for(const name of s.bufferNames)s.setBuffer(name,'漢'.repeat(65536));const large=s.exportBuffers();assert.ok(Buffer.byteLength(large)>SUITE_LIMITS.textFileBytes);assert.ok(Buffer.byteLength(large)<SUITE_LIMITS.collectionFileBytes);copy.importBuffers(large);assert.equal(copy.exportBuffers(),large);
  const escaped=large.replaceAll('漢','\\u6f22');assert.ok(escaped.length>1024*1024);copy.importBuffers(escaped);assert.equal(copy.exportBuffers(),large);assert.throws(()=>copy.importBuffers(' '.repeat(SUITE_LIMITS.collectionFileBytes+1)));assert.equal(copy.exportBuffers(),large);
  assert.throws(()=>s.getBuffer('__proto__'));s.clear();assert.equal(s.getBuffer('notes.md'),'');assert.notEqual(s.exportBuffers(),original);
});
test('dated notes preserve Unicode, Gregorian dates and strict all-or-nothing schema/capacity, never a partial imported prefix', () => {
  const s=createAcmeSession();s.setNote('2000-02-29','  <b>😀 & "');const saved=s.exportNotes(),copy=createAcmeSession();copy.importNotes(saved);assert.equal(copy.exportNotes(),saved);
  for(const bad of [JSON.stringify({schema:'acme-calendar-notes/1',notes:[{date:'2000-02-29',text:'changed'},{date:'1900-02-29',text:'bad'}]}),JSON.stringify({schema:'acme-calendar-notes/1',notes:[{date:'2000-02-29',text:'one'},{date:'2000-02-29',text:'duplicate'}]}),JSON.stringify({schema:'acme-calendar-notes/1',notes:[{date:'2000-02-29',text:'x\ny'}]})]){assert.throws(()=>s.importNotes(bad));assert.equal(s.exportNotes(),saved);}
  for(let i=0;i<255;i++)s.setNote(core.offsetDate('2001-01-01',String(i)).iso,'x');assert.throws(()=>s.setNote('2002-01-01','full'));
  s.setNote('2000-02-29','updated');assert.throws(()=>s.setNote('2000-02-29','x'.repeat(121)));s.setNote('2000-02-29','');s.setNote('2002-01-01','room');assert.equal(Object.keys(s.getNotes()).length,256);
});
test('paragraph reversal has independently fixed delimiter/newline semantics and does not masquerade as binary reversal', () => {
  for(const [input,output]of[['a\n\nb\n','b\n\na\n'],['one\r\ntwo\r\n\r\nthree','three\n\none\ntwo'],['a\n\n\nb','b\n\na'],['',''],['😀\n\nx','x\n\n😀']])assert.equal(reverseParagraphs(input),output);
  assert.throws(()=>reverseParagraphs('\ud800'));assert.throws(()=>reverseParagraphs('x'.repeat(65537)));
});
test('finite lyric generation uses every retained pool without changing those payloads, bounds verse counts and stores one action result', () => {
  const pools=snapshot.data.lyrics,before=JSON.stringify(pools);
  for(const n of ['2','3','4','5']){let draws=0;const out=generateLyrics(pools,n,()=>{draws++;return 0});assert.equal((out.match(/\[VERSE /gu)||[]).length,Number(n));assert.equal((out.match(/\[CHORUS\]/gu)||[]).length,2);assert.ok(out.includes(pools[0][0]));assert.ok(out.includes(pools[1][0]));assert.equal(draws,4+4*Number(n));}
  assert.ok(generateLyrics(pools,'2',()=>0.99999).includes(pools[0].at(-1)));assert.equal(JSON.stringify(pools),before);for(const n of ['1','6','2.0','02','20000000'])assert.throws(()=>generateLyrics(pools,n));assert.throws(()=>generateLyrics(pools,'2',()=>1));
});
test('illustrative mean Moon model has independent coarse phase controls from pinned Skyfield/USNO-reference tests, not ephemeris accuracy', () => {
  for(const [date,name]of[['2018-09-16','First Quarter'],['2018-09-25','Full Moon'],['2019-01-06','New Moon'],['2019-01-21','Full Moon']]){const r=meanMoon(date);assert.equal(r.name,name);assert.equal(r.sample,date+'T12:00:00Z');assert.ok(r.phase>=0&&r.phase<1);assert.match(r.model,/not an ephemeris/u);}
  assert.ok(meanMoon('2019-01-06').illuminationPercent<10);assert.ok(meanMoon('2019-01-21').illuminationPercent>90);
  for(const d of ['1899-12-31','2100-01-01','1900-02-29','0000-01-01','tomorrow'])assert.throws(()=>meanMoon(d));
});
test('local thttpd/mini_httpd configuration uses separately reviewed documented keys and throttle FILE semantics, with strict injection/variant refusals', () => {
  const fields={port:'8080',root:'/var/www/html',cgi:'**.cgi',throttleFile:'/var/www/throttle.conf',chroot:false};
  const result=serverConfig('thttpd',fields),parsed=Object.fromEntries(result.split('\n').filter(s=>s&&!s.startsWith('#')).map(s=>s.split('=')));
  assert.deepEqual(parsed,{host:'127.0.0.1',port:'8080',dir:'/var/www/html',cgipat:'**.cgi',nochroot:undefined,user:'nobody',throttles:'/var/www/throttle.conf'});assert.match(result,/no server was started or tested/u);
  assert.throws(()=>serverConfig('mini_httpd',fields));assert.ok(!serverConfig('mini_httpd',{...fields,throttleFile:'',chroot:true}).includes('throttles='));
  for(const patch of [{port:'80'},{port:'65536'},{port:'8080x'},{root:'/tmp\nport=80'},{root:'/tmp/../etc'},{cgi:'**.cgi\nuser=root'},{throttleFile:'1000000'},{chroot:'true'},{extra:'x'}])assert.throws(()=>serverConfig('thttpd',{...fields,...patch}));
});
test('all four fixed SVG trees escape hostile fields and round-trip XML text without script, image, URL, ID or PostScript execution', () => {
  const hostile='</text><script>alert(1)</script>&"😀';
  for(const kind of ['nameplate','dot_crypto','disk','cd_cover']){const svg=serializeVector(vectorArt(kind,hostile,'second','radioactive')),dom=new JSDOM(svg,{contentType:'image/svg+xml'});try{const d=dom.window.document;assert.equal(d.querySelector('script,image,foreignObject,a,style,link'),null);assert.ok(d.documentElement.textContent.includes(hostile));assert.ok(d.documentElement.textContent.includes('NOVELTY / NOT CERTIFIED'));assert.equal(d.querySelector('text').getAttribute('onload'),null);}finally{dom.window.close();}}
  assert.throws(()=>vectorArt('fake_ids','a','b'));assert.throws(()=>vectorArt('nameplate','x\ny','b'));assert.throws(()=>vectorArt('disk','x'.repeat(129),'b'));assert.throws(()=>serializeVector({width:400,height:400,elements:[{tag:'script',attrs:{}}]}));
});
test('DeCSS parses actual HTML/template/SVG source structurally, preserves non-CSS active source only as text and refuses excessive trees', () => {
  const input='<!doctype html><style>body{color:red}</style><LINK rel="alternate stylesheet" href="https://invalid.example/x"><script>const x="<style>keep this literal</style>";</script><div STYLE="color:red" onclick="bad()">&amp;😀</div><template><p style="color:blue">template</p><style>x</style></template><svg><style>svg</style><text style="fill:red">x</text></svg>';
  const r=stripCssSource(input);assert.equal(r.sanitized,false);assert.equal(r.removedElements,4);assert.equal(r.removedAttributes,3);assert.match(r.source,/<script>const x="<style>keep this literal<\/style>";<\/script>/u);assert.match(r.source,/onclick="bad\(\)"/u);
  const d=new JSDOM(r.source);try{assert.equal(d.window.document.querySelectorAll('style,link[rel~=stylesheet],[style]').length,0);const t=d.window.document.querySelector('template');assert.equal(t.content.querySelectorAll('[style],style').length,0);}finally{d.window.close();}
  assert.throws(()=>stripCssSource('<div>'.repeat(100)+'x'+'</div>'.repeat(100)),/levels/u);assert.throws(()=>stripCssSource('x'.repeat(65537)));
});
test('suite worker extends only explicit data operations; standalone core still refuses uninstalled CSS/paragraph adapters and unsafe operation names', () => {
  const run=(implementation,operation,input,argument)=>{const queue=[],events=[],p=createAcmeWorkerProtocol({core:implementation,post:e=>events.push(e),defer:fn=>queue.push(fn)});p.handle({type:'run',id:1,operation,input,...(argument===undefined?{}:{argument})});while(queue.length)queue.shift()();p.dispose();return events.at(-1);};
  assert.equal(run(core,'strip-css','<style>x</style>').type,'error');assert.equal(run(core,'reverse-paragraphs','a\n\nb').type,'error');
  const extended={...core,stripCssSource,transformText:(s,op)=>op==='reverse-paragraphs'?reverseParagraphs(s):core.transformText(s,op)};
  assert.equal(run(extended,'reverse-paragraphs','a\n\nb').value,'b\n\na');assert.equal(run(extended,'strip-css','<p style="color:red">x</p>').value.removedAttributes,1);assert.equal(run(extended,'strip-css','x','extra').type,'error');
  for(const operation of ['securepage','http_ping','eval','import','__proto__'])assert.equal(run(extended,operation,'x').type,'error');
});
test('maintained fixed-output CLI rejects unknown paths/options and detects stale, symbolic and hard-linked output without touching original source', () => {
  assert.equal(cli('acme-suite').status,0);assert.equal(cli('acme-suite','--check').status,0);
  for(const args of [['../acme-suite'],['acme-suite','--execute'],['acme-suite','--out','public/acme']])assert.notEqual(cli(...args).status,0);
  const dir=join(ROOT,'.cache/utility-restoration/acme-suite'),file=join(dir,'index.html'),backup=join(dir,'index-test-backup.html');renameSync(file,backup);
  try{writeFileSync(file,'stale');assert.notEqual(cli('acme-suite','--check').status,0);unlinkSync(file);symlinkSync(backup,file);assert.notEqual(cli('acme-suite').status,0);unlinkSync(file);linkSync(backup,file);assert.notEqual(cli('acme-suite').status,0);unlinkSync(file);}finally{renameSync(backup,file);}
  assert.equal(hash(readFileSync(join(ROOT,ACME_SOURCE.file))),ACME_SOURCE.sha256);
});
test('suite build freshness is byte-exact under independent Honolulu and Berlin timezone processes', () => {
  for(const TZ of ['Pacific/Honolulu','Europe/Berlin']){const p=spawnSync(process.execPath,['tools/utility-restoration/build-local.mjs','acme-suite','--check'],{cwd:ROOT,encoding:'utf8',env:{...process.env,TZ}});assert.equal(p.status,0,p.stderr);}
});
