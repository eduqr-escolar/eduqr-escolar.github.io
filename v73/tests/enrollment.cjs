/* Run offline via: node v73/tests/enrollment.cjs. No network or real data. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../..');const ctx=vm.createContext({console,EduQR73Students:{classes:['1ª Série A','2ª Série B','Prova Final']},EduQR73Cloud:{context:async()=>({id:'admin',schoolOwner:'admin',role:'admin'})}});
for(const file of ['validate.js','v73/migration-plan.js','v73/enrollment-audit.js','v73/integration/enrollment.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);
const E=vm.runInContext('EduQR73Enrollment',ctx),M=vm.runInContext('EduQR73EnrollmentAudit',ctx);
const src={year:2026,turma:'1ª Série A'},dst={year:2027,turma:'2ª Série B'},rows=[{id:'s1',nome:'Teste 1',...src},{id:'s2',nome:'Teste 2',...src}];
assert.equal(E.batchPlan(src,dst,rows,['s1']).length,1);assert.throws(()=>E.batchPlan(src,dst,rows,['s3']));assert.throws(()=>E.batchPlan(src,src,rows,['s1']));
const st={students:[{id:'s1',nome:'Teste',matricula:'',turma:src.turma}],activities:[{id:'a1',titulo:'Teste',disciplina:'Geo',turma:src.turma,bimestre:'1',data:'2026-03-01'}],records:{'a1|s1':{date:'2026-03-01',nota:8}},trash:{}};
assert.equal(M.audit(st,[src.turma,dst.turma],{a1:2026},[{id:'s1',...src}]).ready,true);assert.equal(M.audit(st,[src.turma,dst.turma],{a1:2026},[{id:'s1',...dst}]).ready,false);assert.equal(st.activities[0].year,undefined);console.log('6 verificações offline aprovadas');
