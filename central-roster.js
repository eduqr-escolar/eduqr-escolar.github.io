/* EduQR 7.2 — centralização progressiva. Nenhuma fusão por nome. */
const CENTRAL_OWNER="b1a0fe87-851d-4954-a628-a96521b107e4";
let centralBusy=false;
function isCentralAdmin(){return user?.id===CENTRAL_OWNER}
async function centralCall(body){const {data,error}=await client.functions.invoke("eduqr-professores",{body});if(error||data?.error)throw Error(data?.error||"Não foi possível consultar o cadastro central.");return data}
async function centralStudents(){
 if(!user||isCentralAdmin())return;
 const owner=user.id;
 $("view").innerHTML='<section><h2>Minhas turmas</h2><p>Selecione as turmas autorizadas pelo administrador. Os estudantes são importados com o QR original.</p><p id="centralStatus" role="status">Consultando autorização...</p><div id="centralClasses"></div><button id="centralImport" disabled>Vincular / atualizar estudantes</button></section><section><h2>Estudantes vinculados</h2><div id="centralList"></div></section>';
 const list=$("centralList");
 for(const s of [...db.students].sort(compareStudentNames)){const div=document.createElement("div");div.className="line";div.textContent=s.nome+" · "+s.turma;list.append(div)}
 try{
 const d=await centralCall({action:"roster",classes:[]});
 if(user?.id!==owner||!$("centralClasses"))return;
 const host=$("centralClasses");
 for(const t of d.authorized){const lab=document.createElement("label"),cb=document.createElement("input"),span=document.createElement("span");lab.className="line";cb.type="checkbox";cb.value=t;cb.style.width="24px";cb.checked=db.students.some(s=>s.turma===t&&s.centralOwner===CENTRAL_OWNER);span.textContent=t;lab.append(cb,span);host.append(lab)}
 $("centralStatus").textContent=d.authorized.length?"Selecione as turmas que deseja importar.":"Nenhuma turma autorizada. Solicite ao administrador.";
 $("centralImport").disabled=!d.authorized.length;
 $("centralImport").onclick=()=>importCentral(owner);
 }catch(e){if($("centralStatus"))$("centralStatus").textContent=e.message}
}
async function importCentral(owner){
 if(centralBusy||user?.id!==owner||!navigator.onLine)return;
 const classes=[...document.querySelectorAll("#centralClasses input:checked")].map(x=>x.value);
 if(!classes.length){msg("Selecione ao menos uma turma.");return}
 if(busy||dirty){msg("Sincronize seus registros antes de importar.");return}
 centralBusy=true;
 const button=$("centralImport");button.disabled=true;
 try{
 const d=await centralCall({action:"roster",classes});
 if(user?.id!==owner||dirty||busy)throw Error("Sessão ou registros alterados. Tente novamente.");
 if(d.centralOwner!==CENTRAL_OWNER||!Array.isArray(d.students))throw Error("Cadastro inválido.");
 const next=JSON.parse(JSON.stringify(db.students));
 for(const s of d.students){
 if(!/^[a-zA-Z0-9-]{1,100}$/.test(s.id)||!classes.includes(s.turma)||!s.nome.trim())throw Error("Cadastro central inválido.");
 const old=next.find(x=>x.id===s.id);
 if(old&&old.centralOwner!==CENTRAL_OWNER)throw Error("Identificador já utilizado em cadastro local. Solicite revisão ao administrador.");
 if(next.some(x=>x.id!==s.id&&x.turma===s.turma&&normalName(x.nome)===normalName(s.nome)))throw Error("Existe cadastro local com nome coincidente. Nenhum registro foi alterado. Solicite revisão ao administrador.");
 if(old&&old.turma!==s.turma)throw Error("Transferência detectada. Solicite revisão para preservar o histórico.");
 if(old)Object.assign(old,{nome:s.nome});else next.push({...s,centralOwner:CENTRAL_OWNER});
 }
 // Não apagar registros nem remover automaticamente estudantes transferidos/desvinculados.
 const before=db.students;db.students=next;if(!save()){db.students=before;throw Error("Não foi possível salvar a importação.");}
 await syncCloud(true);
 msg(dirty?"Importação local realizada. Sincronização pendente.":"Turmas importadas. Os QR Codes centrais já podem ser usados.");
 if(user?.id===owner&&page==="Estudantes")centralStudents();
 }catch(e){msg(e.message)}finally{centralBusy=false;button.disabled=false}
}
