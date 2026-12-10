function validateBackup(d,turmas){
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), str=x=>typeof x==='string', id=x=>str(x)&&/^[a-zA-Z0-9-]{1,100}$/.test(x)&&!['constructor','prototype'].includes(x), date=x=>str(x)&&Number.isFinite(Date.parse(x));
 if(!obj(d)||!Array.isArray(d.students)||!Array.isArray(d.activities)||!obj(d.records))return false;
 if(d.lessons!==undefined&&(!Array.isArray(d.lessons)||typeof EduQRLessons==='undefined'||!d.lessons.every(EduQRLessons.valid)||new Set(d.lessons.map(r=>r.id)).size!==d.lessons.length))return false;
 if(d.classRegistryInitialized!==undefined&&typeof d.classRegistryInitialized!=='boolean')return false;
 if(d.classes!==undefined&&(!Array.isArray(d.classes)||d.classes.some(x=>typeof EduQRClasses!=='undefined'?!EduQRClasses.valid(x):!turmas.includes(x))||new Set(d.classes).size!==d.classes.length))return false;
 if(d.classSubjects!==undefined&&(!Array.isArray(d.classSubjects)||d.classSubjects.some(r=>!obj(r)||!str(r.name)||!str(r.subject)||!r.subject.trim()||r.subject.length>100||!(d.classes||[]).includes(r.name))||new Set(d.classSubjects.map(r=>r.name)).size!==d.classSubjects.length))return false;
 if(typeof EduQRClasses!=='undefined'){if(d.students.some(s=>!obj(s)||!EduQRClasses.valid(s.turma))||d.activities.some(a=>!obj(a)||!EduQRClasses.valid(a.turma)))return false;if(d.trash!==undefined&&!obj(d.trash))return false;turmas=[...new Set([...turmas,...EduQRClasses.list(d)])];}
 if(!d.students.every(s=>obj(s)&&id(s.id)&&str(s.nome)&&s.nome.trim()&&str(s.matricula)&&turmas.includes(s.turma)))return false;
 if(!d.activities.every(a=>obj(a)&&id(a.id)&&str(a.titulo)&&a.titulo.trim()&&str(a.disciplina)&&turmas.includes(a.turma)&&['1','2','3','4'].includes(a.bimestre)&&date(a.data)))return false;
 const ss=new Map(d.students.map(s=>[s.id,s])),aa=new Map(d.activities.map(a=>[a.id,a]));if(ss.size!==d.students.length||aa.size!==d.activities.length)return false;
 const activeValid=Object.entries(d.records).every(([k,r])=>{const parts=k.split('|');return parts.length===2&&aa.has(parts[0])&&ss.has(parts[1])&&aa.get(parts[0]).turma===ss.get(parts[1]).turma&&obj(r)&&date(r.date)&&(r.nota===''||((typeof r.nota==='string'||typeof r.nota==='number')&&String(r.nota).trim()!==''&&Number.isFinite(Number(r.nota))&&Number(r.nota)>=0&&Number(r.nota)<=10))});
 if(!activeValid)return false;
 if(d.trash===undefined)return true;
 if(!obj(d.trash))return false;
 return Object.entries(d.trash).every(([k,t])=>{
 if(!obj(t)||!obj(t.item)||!id(t.item.id)||!date(t.deletedAt)||!obj(t.records)||k!==t.kind+'-'+t.item.id)return false;
 if(t.kind==='student')return !ss.has(t.item.id)&&Object.keys(t.records).length===0&&validateBackup({students:[t.item],activities:[],records:{}},turmas);
 if(t.kind!=='activity'||aa.has(t.item.id)||!validateBackup({students:[],activities:[t.item],records:{}},turmas))return false;
 return Object.entries(t.records).every(([key,r])=>{const [a,s,...extra]=key.split('|');return !extra.length&&a===t.item.id&&id(s)&&obj(r)&&date(r.date)&&(r.nota===''||((typeof r.nota==='string'||typeof r.nota==='number')&&String(r.nota).trim()!==''&&Number.isFinite(Number(r.nota))&&Number(r.nota)>=0&&Number(r.nota)<=10))});
 });
}