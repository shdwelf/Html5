import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { createAcmeCore } from '../tools/utility-restoration/acme-core.mjs';
import { createAcmeWorkerProtocol } from '../tools/utility-restoration/acme-worker.mjs';
import { createAcmeJobClient } from '../tools/utility-restoration/acme-jobs.mjs';
const core = createAcmeCore(), pair = (numerator, denominator) => ({ numerator: String(numerator), denominator: String(denominator) });
const refused = (fn, code) => assert.throws(fn, e => e instanceof Error && e.code === code);
function drain(iterator) { let value; do { value = iterator.next(); } while (!value.done); return value.value; }
function worker() {
  const emitted = [], pending = [], protocol = createAcmeWorkerProtocol({ core, post: v => emitted.push(v), defer: fn => pending.push(fn) });
  return { emitted, pending, protocol, tick() { const fn = pending.shift(); assert.ok(fn); fn(); }, finish() { while (pending.length) this.tick(); } };
}
function client(factory) {
  const events = [], workers = [], timers = [], cleared = [];
  const workerFactory = factory || (() => {
    const listeners = {}, w = { listeners, terminated: 0, released: 0, posted: [], addEventListener(n, fn) { listeners[n] = fn; }, removeEventListener(n, fn) { if (listeners[n] === fn) delete listeners[n]; }, terminate() { this.terminated++; }, postMessage(v) { this.posted.push(v); } };
    workers.push(w); return { worker: w, release() { w.released++; } };
  });
  return { events, workers, timers, cleared, jobs: createAcmeJobClient({ workerFactory, onEvent: e => events.push(e), setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimer: id => cleared.push(id) }) };
}

test('exact rational reduction, best-bound semiconvergents, signs and ties replace floating parseFloat/converged-success claims', () => {
  for (const [input, bound, n, d] of [['0.1','10',1,10], ['-2.7500','100',-11,4], ['3.141592653589793','100',311,99], ['3.141592653589793','113',355,113], ['-355/113','100',-311,99], ['1/2','1',0,1], ['3/2','1',1,1], ['-3/2','1',-1,1], ['-0.000','1',0,1], ['15/3','100',5,1]]) {
    const result = core.closestFraction(input, bound); assert.deepEqual(result.closest, pair(n, d), input); assert.equal(result.exact, result.error.numerator === '0');
    assert.ok(result.convergents.length > 0 && result.convergents.length < 128); assert.ok(result.convergents.every(v => BigInt(v.denominator) <= BigInt(bound)));
  }
  const huge = '12345678901234567890123456789'; assert.deepEqual(core.closestFraction(huge + '/7','7').closest, pair('1763668414462081127160493827', 1));
  assert.deepEqual(core.closestFraction('12345678901234567890123456790/7','7').closest, pair('12345678901234567890123456790', 7));
});

test('independent exhaustive denominator search agrees on 19,703 positive/signed best-fraction controls, including nonconvergents', () => {
  // Independent exhaustive p/q candidates, no continued fractions, production
  // helper or floating epsilon. Enumerating q upwards also resolves equal ties.
  for (let n = 0n; n <= 60n; n++) for (let d = 1n; d <= 19n; d++) for (let bound = 1n; bound <= 17n; bound++) {
    let best;
    for (let q = 1n; q <= bound; q++) {
      const floor = n * q / d;
      for (const p of [floor, floor + 1n]) {
        const error = n * q - p * d, e = error < 0n ? -error : error;
        if (!best || e * best.q < best.e * q || (e * best.q === best.e * q && (q < best.q || (q === best.q && p < best.p)))) best = { p, q, e };
      }
    }
    for (const sign of n === 0n ? [1n] : [1n, -1n]) assert.deepEqual(core.closestFraction(String(sign * n) + '/' + String(d), String(bound)).closest, pair(sign * best.p, best.q), `${sign*n}/${d}, max ${bound}`);
  }
});

test('rational/integer parsers refuse coercions, partials, infinities, giant inputs and impossible bounds atomically', () => {
  for (const input of ['1e3','Infinity','NaN','1/0','1/-2','01','+1','.5','1.',' 1','1\n','1junk','1/2/3','9'.repeat(31),'0.'+'1'.repeat(19),null,1,{},'x'.repeat(97)]) refused(() => core.closestFraction(input,'10'),'rational');
  for (const max of ['0','1000000001']) refused(() => core.closestFraction('1/3',max),'range');
  for (const max of ['01','1.5','1e3',1,'-1',' 2']) refused(() => core.closestFraction('1/3',max),'integer');
});

test('exact factorization has independent small-prime-sieve/product controls and correct zero/unit/negative semantics', () => {
  const composite = Array(1000).fill(false), primes = [];
  for (let i = 2; i < 1000; i++) if (!composite[i]) { primes.push(i); for (let j = i*i; j < 1000; j += i) composite[j] = true; }
  for (let i = 1; i < 1000; i++) {
    const result = drain(core.factor(String(i))); let product = 1n;
    for (const { prime, exponent } of result.factors) { assert.ok(primes.includes(Number(prime))); assert.ok(Number.isInteger(exponent) && exponent > 0); product *= BigInt(prime) ** BigInt(exponent); }
    assert.equal(product, BigInt(i)); assert.equal(result.kind, i === 1 ? 'unit' : composite[i] ? 'composite-magnitude' : 'prime-magnitude');
  }
  assert.deepEqual(drain(core.factor('-360')).factors, [{ prime:'2', exponent:3 },{ prime:'3', exponent:2 },{ prime:'5', exponent:1 }]);
  assert.equal(drain(core.factor('-1')).kind,'unit'); assert.equal(drain(core.factor('-7')).kind,'prime-magnitude'); assert.equal(drain(core.factor('-7')).sign,-1);
  assert.deepEqual(drain(core.factor('4398046511104')).factors,[{prime:'2',exponent:42}]);
  refused(() => drain(core.factor('0')),'zero-factors');
});

test('factor iterator yields bounded checkpoints and refuses unfinished work without calling a remainder prime', () => {
  const values = [], iterator = core.factor('1000036000099'); // 1,000,003 × 1,000,033; both factors beyond trial budget.
  refused(() => { while (true) { const n = iterator.next(); if (n.done) assert.fail('Incomplete factorization must not return a result'); values.push(n.value); } },'factor-work');
  assert.equal(values.length, Math.floor(core.limits.factorTrials/core.limits.factorYieldEvery));
  assert.ok(values.every((v,i) => v.trials === (i+1)*2048 && v.trialLimit === 150000));
  for (const input of ['12junk','1e4','01',1,null]) refused(() => drain(core.factor(input)),'integer');
  refused(() => drain(core.factor('10000000000000')),'range');
});

test('binary reversal is byte-exact, bounded, view-aware and copies Uint8Array and Node Buffer instead of corrupting the input', () => {
  const input = Uint8Array.from([0,255,0xc3,0xa9,10,0]), copy = new Uint8Array(input), output = core.reverseBytes(input);
  assert.deepEqual([...output],[0,10,0xa9,0xc3,255,0]); assert.deepEqual(input,copy); output[0]=88; assert.equal(input[5],0);
  const buffer = Buffer.from([1,2,3,4]); assert.deepEqual([...core.reverseBytes(buffer.subarray(1,3))],[3,2]); assert.deepEqual([...buffer],[1,2,3,4]);
  assert.equal(core.reverseBytes(new Uint8Array(1048576)).length,1048576); assert.equal(core.reverseBytes(new Uint8Array()).length,0);
  for (const value of [new Uint8Array(1048577),[],new ArrayBuffer(1),'bytes',null]) refused(() => core.reverseBytes(value),'byte-size');
});

test('line/code-point reversal and one-action toy shuffle preserve defined trailing-newline and Unicode semantics', () => {
  for (const [input,expected] of [['a\nb\n','b\na\n'],['a\r\nb\r\n','b\na\n'],['a\n\nb\n','b\n\na\n'],['',''],['\n','\n'],['a\nb','b\na']]) assert.equal(core.transformText(input,'reverse-lines'),expected);
  assert.equal(core.transformText('A😀e\u0301','reverse-codepoints'),'\u0301e😀A');
  let calls=0; const shuffled = core.transformText('a\nb\nc\n','shuffle-lines',()=>{calls++;return 0;});
  assert.equal(shuffled,'b\nc\na\n'); assert.equal(calls,2); assert.equal(shuffled,shuffled,'result is stored text, not rerun during copy/render');
});

test('text/Unicode/line/RNG errors refuse rather than silently replacing bytes, running regex or returning partial output', () => {
  for (const input of ['\ud800','\udfff','a\ud800b']) refused(() => core.transformText(input,'reverse-codepoints'),'text-unicode');
  for (const input of ['\0','a\x1fb','\x7f']) refused(() => core.transformText(input,'reverse-lines'),'text-control');
  for (const input of [null,[],1,'a'.repeat(65537)]) refused(() => core.transformText(input,'reverse-lines'),'text-size');
  refused(() => core.transformText('x\n'.repeat(4097),'reverse-lines'),'text-lines');
  for (const random of [()=>1,()=>-0.1,()=>NaN,()=>Infinity,null]) refused(() => core.transformText('a\nb','shuffle-lines',random),'random');
  refused(() => core.transformText('x','byte-reverse'),'operation');
});

test('text-to-HTML escapes hostile markup/attribute/delimiter data and creates a saved inert document, not a sanitizer claim', () => {
  const payload = '<img src="https://invalid.example/" onerror="globalThis.bad=1">\n</script><script>bad()</script> & \' " 😀';
  for (const mode of ['pre','paragraphs']) {
    const html = core.textToHtml(payload,mode), dom = new JSDOM(html);
    try { const d=dom.window.document; assert.equal(d.querySelector('script,img,form,iframe,object'),null); assert.equal(d.body.textContent,payload); assert.match(d.querySelector('[http-equiv]').content,/default-src 'none'/u); assert.ok(html.includes('&lt;script&gt;')); }
    finally { dom.window.close(); }
  }
  assert.equal(core.textToHtml('a\r\nb').includes('<pre>\na\nb</pre>'),true);
  for (const value of ['', '\nleading', '\n\nleading\n', 'trailing\n']) { const dom=new JSDOM(core.textToHtml(value)); try {assert.equal(dom.window.document.querySelector('pre').textContent,value);} finally {dom.window.close();} }
  assert.equal(core.textToHtml('a\n\nb','paragraphs').includes('<p>a</p>\n<p>b</p>'),true);
  assert.ok(core.textToHtml('&'.repeat(65536)).length < 400000);
  refused(() => core.textToHtml('x','unsafe-preview'),'operation');
});

test('literal highlighting is bounded inert data, case-sensitive, Unicode-preserving and never an interpolated RegExp', () => {
  const input = '😀 [.*+?(a)] <b> [.*+?(a)] 😀', result=core.highlightLiteral(input,'[.*+?(a)]');
  assert.equal(result.occurrences,2); assert.equal(result.regexExecuted,false); assert.equal(result.parts.map(p=>p.text).join(''),input);
  assert.deepEqual(result.parts.filter(p=>p.match).map(p=>p.text),['[.*+?(a)]','[.*+?(a)]']);
  assert.equal(core.highlightLiteral('AaA','a').occurrences,1); assert.equal(core.highlightLiteral('aaa','aa').occurrences,1);
  assert.equal(core.highlightLiteral('','x').parts[0].text,'');
  for (const needle of ['', 'x'.repeat(257)]) refused(()=>core.highlightLiteral('x',needle),'literal');
  refused(()=>core.highlightLiteral('a'.repeat(1025),'a'),'literal-matches');
});

test('palindrome compares Unicode code points without normalization, implicit CR deletion, compiler or execution claims', () => {
  assert.deepEqual(core.palindrome('😀a😀'),{palindrome:true,codePoints:3,firstMismatch:null,normalization:'none',carriageReturns:'preserved',compiledOrExecuted:false});
  assert.equal(core.palindrome('abca').firstMismatch,1); assert.equal(core.palindrome('éxe\u0301').palindrome,false);
  assert.equal(core.palindrome('a\ra\r').palindrome,false); assert.equal(core.palindrome('').palindrome,true);
});

test('Gregorian civil-date/offset bounds handle years 1–99, century leap rules and real day arithmetic without local-time rollover', () => {
  for (const [input,delta,expected] of [['2000-02-28','1','2000-02-29'],['1900-02-28','1','1900-03-01'],['2026-12-31','1','2027-01-01'],['2026-03-29','1','2026-03-30'],['0099-12-31','1','0100-01-01'],['0001-01-02','-1','0001-01-01'],['9999-12-30','1','9999-12-31']]) assert.equal(core.offsetDate(input,delta).iso,expected);
  assert.equal(core.civil('1970-01-01').epochDay,0); assert.equal(core.civil('0001-01-01').epochDay,-719162); assert.equal(core.civil('9999-12-31').epochDay,2932896);
  for (const value of ['0000-01-01','1900-02-29','2100-02-29','2026-02-30','2026-13-01','2026-00-01','2026-01-00','26-1-1','2026-1-01',' 2026-01-01',null,1]) refused(()=>core.civil(value),'date');
  refused(()=>core.offsetDate('0001-01-01','-1'),'date-range'); refused(()=>core.offsetDate('9999-12-31','1'),'date-range');
});

test('strict explicit-offset ISO parser has independent epoch vectors and refuses ambiguous/now/length-based fabricated dates', () => {
  for (const [value,expected] of [['1970-01-01T00:00:00Z',0],['1970-01-01T01:00:00+01:00',0],['1969-12-31T19:00:00-05:00',0],['1970-01-01T00:00:00.1Z',100],['2000-01-01T00:00:00Z',946684800000],['0001-01-01T00:00:00Z',-62135596800000]]) assert.equal(core.parseDate(value).epochMilliseconds,expected,value);
  assert.equal(core.parseDate('2026-11-17').kind,'civil-date');
  for (const value of ['tomorrow','next Friday','01/02/2026','2026-01-01T00:00:00','2026-01-01 00:00:00Z','now','a'.repeat(41),null,1,'2026-01-01T00:00:00.1234Z']) refused(()=>core.parseDate(value),'date-parse');
  for (const value of ['2026-01-01T24:00:00Z','2026-01-01T00:60:00Z','2026-01-01T00:00:60Z','2026-01-01T00:00:00+14:01','2026-01-01T00:00:00-15:00']) refused(()=>core.parseDate(value),'date-time');
  refused(()=>core.parseDate('0001-01-01T00:00:00+00:01'),'date-range'); refused(()=>core.parseDate('9999-12-31T23:59:59-00:01'),'date-range');
});

test('78-column ASCII month calendars match independent Gregorian/Zeller weekday/leap fixtures, including December 9999', () => {
  for (const year of [1,4,99,100,400,1900,2000,2024,2026,9999]) for (let month=1;month<=12;month++) {
    const value=String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0'), result=core.calendar(value);
    let y=year,m=month;if(m<3){m+=12;y--;}
    const k=y%100,j=Math.floor(y/100), saturdayFirst=(1+Math.floor(13*(m+1)/5)+k+Math.floor(k/4)+Math.floor(j/4)+5*j)%7, sundayFirst=(saturdayFirst+6)%7;
    const leap=year%4===0&&(year%100!==0||year%400===0), days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
    assert.equal(result.days,days); assert.equal(result.weeks.flat().indexOf(1),sundayFirst); assert.deepEqual(result.weeks.flat().filter(x=>x!==null),Array.from({length:days},(_,i)=>i+1));
    assert.equal(result.weeks.length,6); for(const line of result.ascii.slice(0,-1).split('\n')) {assert.equal(line.length,78);assert.match(line,/^[\x20-\x7e]+$/u);}
  }
  assert.deepEqual(core.calendar('2026-11').weeks[0],[1,2,3,4,5,6,7]);
});

test('date/calendar outputs are byte-identical under UTC, Berlin DST and Honolulu independent subprocess environments', () => {
  const program=`import {createAcmeCore} from './tools/utility-restoration/acme-core.mjs';const c=createAcmeCore();console.log(JSON.stringify([c.offsetDate('2026-03-28','2'),c.parseDate('2026-10-25T02:30:00+02:00'),c.calendar('2026-11'),c.civil('0099-01-01')]));`;
  let first;
  for(const TZ of ['UTC','Europe/Berlin','Pacific/Honolulu']){const p=spawnSync(process.execPath,['--input-type=module','-e',program],{cwd:new URL('../',import.meta.url),env:{...process.env,TZ},encoding:'utf8',timeout:10000});assert.equal(p.status,0,p.stderr);if(first)assert.equal(p.stdout,first);first=p.stdout;}
});

test('countdown measures monotonic elapsed time, not interval ticks; stop and invalid starts do not extend/restart it', () => {
  let now=100;const timer=core.createCountdown(()=>now);assert.equal(timer.sample().state,'idle');assert.equal(timer.start('2').remainingSeconds,2);
  now=1101;assert.equal(timer.sample().remainingMilliseconds,999);assert.equal(timer.sample().remainingSeconds,1);
  refused(()=>timer.start('0'),'range');assert.equal(timer.sample().remainingMilliseconds,999);
  now=2750;assert.equal(timer.sample().state,'completed');assert.equal(timer.sample().remainingSeconds,0);
  assert.equal(timer.start('10').token,2);now+=2450;const stopped=timer.stop();assert.equal(stopped.state,'stopped');assert.equal(stopped.remainingSeconds,8);
  now+=20000;assert.deepEqual(timer.sample(),stopped);
});

test('countdown rejects missing/backwards/nonfinite/negative/overflow clocks, preserving the prior valid generation', () => {
  refused(()=>core.createCountdown(null),'clock');
  for(const value of [-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])refused(()=>core.createCountdown(()=>value).start('1'),'clock');
  refused(()=>core.createCountdown(()=>Number.MAX_SAFE_INTEGER).start('1'),'clock');
  let now=100;const t=core.createCountdown(()=>now);t.start('10');now=99;refused(()=>t.sample(),'clock');now=101;assert.equal(t.sample().remainingMilliseconds,9999);assert.equal(t.sample().token,1);
});

test('worker protocol invalidates captured cancelled/replaced callbacks and rejects malformed/stale envelopes', () => {
  const w=worker();assert.equal(w.protocol.handle({type:'run',id:1,operation:'fraction',input:'1/3',argument:'2'}),true);
  assert.equal(w.protocol.handle({type:'run',id:2,operation:'fraction',input:'1/3',argument:'3'}),true);
  assert.equal(w.protocol.handle({type:'cancel',id:1}),false);w.tick();assert.deepEqual(w.emitted,[]);w.tick();assert.deepEqual(w.emitted[0].value.closest,pair(1,3));
  assert.equal(w.protocol.handle({type:'run',id:2,operation:'factor',input:'2'}),false);
  w.protocol.handle({type:'run',id:3,operation:'factor',input:'7'});assert.equal(w.protocol.handle({type:'cancel',id:3}),true);w.finish();assert.deepEqual(w.emitted.map(v=>v.type),['result','cancelled']);
  for(const message of [null,[],{type:'run',id:0},{type:'run',id:1.5},{type:'run',id:1000001},{type:'run',id:4,extra:true}])assert.equal(w.protocol.handle(message),false);
  w.protocol.dispose();assert.equal(w.protocol.handle({type:'run',id:5,operation:'factor',input:'2'}),false);
});

test('worker yields real factor checkpoints and cancellation, reports bounded errors, and never fabricates insecure/network/natural-language success', () => {
  const w=worker();w.protocol.handle({type:'run',id:1,operation:'factor',input:'1000036000099'});w.tick();assert.equal(w.emitted[0].type,'progress');assert.equal(w.emitted[0].value.trials,2048);w.protocol.handle({type:'cancel',id:1});w.finish();assert.equal(w.emitted.at(-1).type,'cancelled');assert.equal(w.emitted.some(e=>e.type==='result'),false);
  let id=2;for(const [operation,input,argument] of [['securepage','secret'],['http_ping','localhost'],['date-parse','tomorrow'],['date-parse','2026-01-01','unexpected'],['factor','0'],['factor','2','unexpected'],['text-html','x','raw'],['__proto__','x']]){w.protocol.handle({type:'run',id:id++,operation,input,...(argument===undefined?{}:{argument})});w.finish();assert.equal(w.emitted.at(-1).type,'error');assert.ok(w.emitted.at(-1).error.message.length<=400);}
  w.protocol.handle({type:'run',id:id++,operation:'byte-reverse',input:Uint8Array.from([0,255,1])});w.finish();assert.deepEqual([...w.emitted.at(-1).value],[1,255,0]);
});

test('job client owns workers/URLs/deadlines, terminates/revokes once, and ignores captured stale events/timers after replace or disposal', () => {
  const c=client();const one=c.jobs.run('factor','7'),w1=c.workers[0],old=w1.listeners.message,oldTimer=c.timers[0].fn;
  const two=c.jobs.run('factor','11'),w2=c.workers[1];assert.equal(w1.terminated,1);assert.equal(w1.released,1);assert.deepEqual(c.cleared,[1]);
  old({data:{type:'result',id:one,value:'stale'}});oldTimer();w2.listeners.message({data:{type:'result',id:one,value:'wrong id'}});assert.equal(c.jobs.activeId,two);assert.deepEqual(c.events,[]);
  w2.listeners.message({data:{type:'progress',id:two,value:{trials:2048,trialLimit:150000}}});assert.equal(c.jobs.activeId,two);
  const current=w2.listeners.message;current({data:{type:'result',id:two,value:'accepted'}});assert.equal(c.jobs.activeId,null);assert.equal(w2.terminated,1);assert.equal(w2.released,1);assert.equal(c.events.at(-1).value,'accepted');
  current({data:{type:'result',id:two,value:'duplicate'}});assert.equal(c.events.length,2);
  c.jobs.run('factor','13');const w3=c.workers[2],late=w3.listeners.message;c.jobs.dispose();late({data:{type:'result',id:3,value:'disposed'}});assert.equal(c.events.length,2);assert.equal(w3.terminated,1);assert.equal(w3.released,1);assert.throws(()=>c.jobs.run('factor','17'),/disposed/u);
  assert.ok(c.timers.every(t=>t.ms===4000));
});

test('client startup/message/progress/deadline errors and explicit Stop release every owned resource with no false successful result', () => {
  const failed=client(()=>{throw Error('worker unavailable');});failed.jobs.run('factor','2');assert.equal(failed.events[0].error.code,'worker-start');
  let terminated=0,released=0; const postFail=client(()=>({worker:{addEventListener(){},removeEventListener(){},terminate(){terminated++;},postMessage(){throw Error('clone/start failed');}},release(){released++;}})); postFail.jobs.run('factor','2'); assert.equal(postFail.events[0].error.code,'worker-start'); assert.equal(terminated,1); assert.equal(released,1);
  let releasedBad=0; const badOwned=client(()=>({worker:{},release(){releasedBad++;}})); badOwned.jobs.run('factor','2'); assert.equal(badOwned.events[0].error.code,'worker-start'); assert.equal(releasedBad,1);
  for(const kind of ['deadline','error','messageerror','invalid','progress','cancel']){
    const c=client();c.jobs.run('factor','13');const w=c.workers[0];
    if(kind==='deadline')c.timers[0].fn();else if(kind==='error'||kind==='messageerror')w.listeners[kind]({preventDefault(){}});else if(kind==='invalid')w.listeners.message({data:{id:1,type:'html'}});else if(kind==='progress')w.listeners.message({data:{id:1,type:'progress',value:{trials:Infinity,trialLimit:150000}}});else if(kind==='cancel')c.jobs.cancel('stop');else{c.jobs.cancel('replaced',false);c.jobs.dispose();}
    assert.equal(c.jobs.activeId,null);assert.equal(w.terminated,1);assert.equal(w.released,1);assert.ok(c.events.every(e=>e.type!=='result'));c.jobs.dispose();
  }
});

test('the core is serializable and usable with only standard JavaScript built-ins, without DOM/storage/network or imported execution', () => {
  const context=vm.createContext({});const c=vm.runInContext('('+createAcmeCore.toString()+')()',context);
  assert.equal(c.closestFraction('0.125','8').closest.numerator,'1');assert.equal(c.offsetDate('2000-02-28','1').iso,'2000-02-29');
  assert.equal(vm.runInContext('typeof document+":"+typeof localStorage+":"+typeof fetch',context),'undefined:undefined:undefined');assert.ok(Object.isFrozen(c.limits));
});
