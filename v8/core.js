/* Prototype only. No production connections or real authentication. */
const EduQR8=(()=>{
const classes=[1,2,3].flatMap(n=>Array.from(n===1?'ABCDE':'ABCD',c=>n+'ª Série '+c));
const subjects=['Geografia','História','Sociologia','Filosofia','Matemática','Língua Portuguesa','Inglês','Espanhol','Física','Química','Biologia','Educação Física','Arte'];
const students=[{id:'demo-1',nome:'Estudante fictício A',turma:classes[0]},{id:'demo-2',nome:'Estudante fictício B',turma:classes[0]},{id:'demo-3',nome:'Estudante fictício C',turma:classes[1]}];
const owner='00000000-0000-4000-8000-000000000001',prefix='https://eduqr-escolar.github.io/estudante.html#o='+owner+'&s=';
const admin={id:'admin',nome:'Administrador (teste)',role:'admin',active:true,assignments:[]};
function permitted(p,t,s){return !!p?.active&&classes.includes(t)&&subjects.includes(s)&&(p.role==='admin'||p.role==='teacher'&&p.assignments.some(a=>a.turma===t&&a.disciplina===s))}
function roster(p,t,s){if(!permitted(p,t,s))throw Error('Acesso não autorizado');return students.filter(x=>x.turma===t).map(x=>({...x}))}
function addTeacher(p,people,nome,email,assignments){if(!p?.active||p.role!=='admin')throw Error('Somente o administrador');nome=nome.trim();email=email.trim().toLowerCase();if(!nome||!/^\S+@\S+\.\S+$/.test(email)||people.some(x=>x.email===email)||!assignments.length||assignments.some(a=>!classes.includes(a.turma)||!subjects.includes(a.disciplina)))throw Error('Confira nome, e-mail e atribuições');return {id:'teacher-'+(people.length+1),nome,email,role:'teacher',active:true,assignments:assignments.map(a=>({...a}))}}
function setActive(p,t,active){if(!p?.active||p.role!=='admin'||t.role!=='teacher')throw Error('Somente o administrador');t.active=!!active}
function readQR(raw,p,t,s){const list=roster(p,t,s);raw=raw.trim();if(!raw.startsWith(prefix))throw Error('QR inválido para a demonstração');const found=list.find(x=>raw===prefix+x.id);if(!found)throw Error('Estudante não pertence à turma selecionada');return found}
return {classes,subjects,admin,permitted,roster,addTeacher,setActive,readQR,demoQR:id=>prefix+id};
})();