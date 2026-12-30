const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=stripTypeScriptTypes(read('supabase/functions/eduqr-professores/index.ts').replace(/^import[^\n]+\n/,''));
const adminId='00000000-0000-4000-8000-000000000001';
function fixture(defaultPassword='',userId=adminId){
 let handler;const created=[],updated=[],removed=[];
 const client={auth:{getUser:async()=>({data:{user:{id:userId}},error:null}),admin:{
  createUser:async p=>{created.push(p);return {data:{user:{id:'new-user'}},error:null}},
  updateUserById:async(...args)=>{updated.push(args);throw Error('Unexpected update')},
  deleteUser:async(...args)=>{removed.push(args);throw Error('Unexpected delete')}
 }}};
 vm.runInNewContext(source,{Deno:{env:{get:key=>({SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock-key',EDUQR_ADMIN_ID:adminId,EDUQR_INITIAL_PASSWORD:defaultPassword})[key]},serve:fn=>handler=fn},createClient:()=>client,Response,Date});
 const call=async(body,token='mock-token')=>{const response=await handler(new Request('https://example.invalid',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}));return {status:response.status,body:await response.json()}};
 return {call,created,updated,removed};
}
const create=password=>({action:'create',name:'Professor Teste',email:'teste@example.invalid',password});
test('teacher registration requires eight characters, never changing existing credentials',async()=>{
 const f=fixture();
 assert.equal((await f.call({action:'check'})).body.passwordConfigured,false);
 for(const n of [0,7]){const r=await f.call(create('x'.repeat(n)));assert.equal(r.status,400);assert.match(r.body.error,/8 a 128 caracteres/)}
 for(const n of [8,9,11,12,128]){const r=await f.call(create('x'.repeat(n)));assert.equal(r.status,200);assert.equal(f.created.at(-1).password.length,n)}
 assert.equal((await f.call(create('x'.repeat(129)))).status,400);
 assert.equal(f.created.length,5);assert.equal(f.updated.length,0);assert.equal(f.removed.length,0);
 assert.equal((await f.call(create('x'.repeat(8)),'')).status,401);
 const other=fixture('','other');assert.equal((await other.call(create('x'.repeat(8)))).status,403);assert.equal(other.created.length,0);
});
test('configured initial passwords follow the new minimum and the existing selection logic',async()=>{
 for(const n of [7,8,12,129]){
  const f=fixture('s'.repeat(n)),valid=n>=8&&n<=128;
  assert.equal((await f.call({action:'check'})).body.passwordConfigured,valid);
  const r=await f.call(create('fallback8'));assert.equal(r.status,200);
  assert.equal(f.created[0].password,valid?'s'.repeat(n):'fallback8');
  assert.equal(f.updated.length,0);assert.equal(f.removed.length,0);
 }
});
test('form and offline cache use the same registration policy',()=>{
 const html=read('cadastro-professor.html');
 assert.match(html,/Senha inicial \(mínimo de 8 caracteres\)/);
 assert.match(html,/<input id="password"[^>]*minlength="8"[^>]*maxlength="128"/);
 assert.match(read('sw.js'),/v181-senha-minima-8/);
});
