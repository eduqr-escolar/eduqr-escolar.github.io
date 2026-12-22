const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),{webcrypto}=require('crypto'),idb=require('./helpers/indexeddb.cjs')();
const local={};let access=0,tail=Promise.resolve();
const context={crypto:webcrypto,indexedDB:idb,TextEncoder,TextDecoder,Uint8Array,navigator:{locks:{request(name,fn){assert.equal(name,'eduqr-siage-credentials');const task=tail.then(()=>fn());tail=task.catch(()=>{});return task;}}},chrome:{storage:{local:{setAccessLevel:async options=>{assert.equal(options.accessLevel,'TRUSTED_CONTEXTS');access++;},get:async key=>({[key]:structuredClone(local[key])}),set:async value=>Object.assign(local,structuredClone(value))}}}};
vm.createContext(context);const code=fs.readFileSync(path.join(__dirname,'../credentials.js'),'utf8');vm.runInContext(code,context);
(async()=>{
 const api=context.EduQRCredentials;assert.equal(await api.load('teacher-a'),null);
 await api.save('teacher-a','senha-ficticia');assert.equal(await api.load('teacher-a'),'senha-ficticia');assert.ok(!JSON.stringify(local).includes('senha-ficticia'));
 assert.equal(idb.values.get('siage').extractable,false);
 await Promise.all([api.save('teacher-a','alterada'),api.save('teacher-b','outra-ficticia')]);assert.equal(await api.load('teacher-a'),'alterada');assert.equal(await api.load('teacher-b'),'outra-ficticia');assert.equal(await api.load('teacher-c'),null);
 vm.runInContext(code,context);assert.equal(await context.EduQRCredentials.load('teacher-a'),'alterada');
 await api.forget('teacher-a');assert.equal(await api.load('teacher-a'),null);assert.equal(await api.load('teacher-b'),'outra-ficticia');assert.ok(access>0);
 const record=local.eduqrSavedSiagePasswords['teacher-b'];record.cipher[0]^=1;await assert.rejects(()=>api.load('teacher-b'),/senha salva/);
 console.log('PASS: opt-in encrypted credential round-trip, profile persistence, nonexportable key, trusted-context storage, isolated teacher records, serialized updates, deletion and corrupted-record rejection.');
})().catch(e=>{console.error(e);process.exitCode=1});
