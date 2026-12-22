const assert=require('node:assert/strict'),{run}=require('../automation.js');
const rows=[{date:'2026-12-14'},{date:'2026-12-16'},{date:'2026-12-18'}];
async function fixture(options={}){
 let cancelled=false,clicks=0,reads=0;const events=[],journal=options.journal||{};
 const adapters={rows,refresh:async()=>{reads++;if(options.readFails)throw Error('Leitura incompleta');},
 assess:async row=>({code:options.existing===row.date?'registered':options.review===row.date?'review':'ready',label:'Revisar calendário'}),
 open:async row=>{events.push('open:'+row.date);},prepare:async()=>({ok:!options.fillFails}),
 save:async row=>{assert.equal(journal[row.date].status,'saving');clicks++;events.push('save:'+row.date);if(options.cancelOnSave)cancelled=true;return {ok:true};},
 confirm:async row=>{events.push('confirm:'+row.date);return !options.unconfirmed;},
 record:async(date,entry)=>{if(options.storageFails)throw Error('Sem armazenamento');journal[date]=entry;},
 cancelled:()=>cancelled,journal};
 const result=await run(adapters);return {result,clicks,reads,events,journal};
}
(async()=>{
 let f=await fixture({existing:rows[0].date,review:rows[2].date});assert.equal(f.clicks,1);assert.equal(f.result.registered,1);assert.equal(f.result.existing,1);assert.equal(f.result.review,1);assert.equal(f.result.status,'completed');
 f=await fixture();assert.equal(f.clicks,3);assert.deepEqual(f.events,['open:2026-12-14','save:2026-12-14','confirm:2026-12-14','open:2026-12-16','save:2026-12-16','confirm:2026-12-16','open:2026-12-18','save:2026-12-18','confirm:2026-12-18']);
 f=await fixture({unconfirmed:true});assert.equal(f.clicks,1);assert.equal(f.result.status,'interrupted');assert.equal(f.journal[rows[0].date].status,'uncertain');
 let retry=await fixture({journal:f.journal});assert.equal(retry.clicks,0);assert.equal(retry.journal[rows[0].date].status,'uncertain');
 retry=await fixture({journal:f.journal,readFails:true});assert.equal(retry.clicks,0);assert.equal(retry.journal[rows[0].date].status,'uncertain');
 retry=await fixture({journal:f.journal,existing:rows[0].date});assert.equal(retry.result.existing,1);assert.equal(retry.journal[rows[0].date].status,'existing');
 f=await fixture({fillFails:true});assert.equal(f.clicks,0);assert.equal(f.result.status,'interrupted');
 f=await fixture({readFails:true});assert.equal(f.clicks,0);
 f=await fixture({cancelOnSave:true});assert.equal(f.clicks,1);assert.equal(f.result.registered,1);assert.equal(f.result.status,'stopped');assert.ok(f.events.includes('confirm:2026-12-14'));
 await assert.rejects(()=>run({rows:[rows[0],rows[0]]}),/distintas/);
 await assert.rejects(()=>fixture({storageFails:true}),/armazenamento/);
 console.log('PASS: sequential saves, durable pre-save journal, positive reread, existing/review skips, no resend on uncertainty/restart/read failure, cancellation and persistence failure.');
})().catch(e=>{console.error(e);process.exitCode=1});
