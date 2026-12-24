/* EduQR 7.2: classes are per owner; custom names are additive. */
const EduQRClasses=(()=>{
 const admin="b1a0fe87-851d-4954-a628-a96521b107e4";
 const shared=owner=>typeof EduQRSchool!=="undefined"&&EduQRSchool.managed(owner);
 const legacy=[1,2,3].flatMap(n=>Array.from(n===1?'ABCDE':'ABCD',c=>n+'ª Série '+c)).concat('Prova Final');
 const normalize=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ");
 const key=v=>normalize(v).toLocaleLowerCase("pt-BR");
 const valid=v=>typeof v==="string"&&v.length<=100&&v===normalize(v)&&!!v&&!/[\u0000-\u001f\u007f<>]/.test(v)&&!["todas","todos","selecione","__proto__","constructor","prototype"].includes(key(v));
 function list(state,owner){if(shared(owner))return EduQRSchool.get(owner).classes.slice().sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true}));const rows=[...(owner===admin&&state?.classRegistryInitialized!==true?legacy:[]),...(Array.isArray(state?.classes)?state.classes:[]),...(state?.students||[]).map(s=>s.turma),...(state?.activities||[]).map(a=>a.turma),...Object.values(state?.trash||{}).map(t=>t?.item?.turma)];return [...new Set(rows.filter(valid))].sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true}));}
 function add(state,owner,name,discipline){const v=normalize(name);if(!valid(v))throw Error("Informe um nome válido de até 100 caracteres.");if(list(state,owner).some(t=>key(t)===key(v)))throw Error("Esta turma já existe.");const next={...state,classes:[...new Set([...(state.classes||[]),v])]};return discipline===undefined?next:bind(next,owner,v,discipline);}
 function subject(state,owner,name){if(shared(owner))return "";if(owner===admin)return "Sociologia";const rows=Array.isArray(state?.classSubjects)?state.classSubjects:[];return rows.find(x=>x?.name===name)?.subject||"";}
 function bind(state,owner,name,discipline){if(!list(state,owner).includes(name))throw Error("Turma não encontrada.");const value=owner===admin?"Sociologia":discipline;if(typeof value!=="string"||!value.trim()||value.length>100)throw Error("Selecione a disciplina.");if(subject(state,owner,name)&&subject(state,owner,name)!==value)throw Error('Disciplina já vinculada.');return {...state,classes:[...new Set([...(state.classes||[]),name])],classSubjects:[...(state.classSubjects||[]).filter(x=>x.name!==name),{name,subject:value}]};}
 function referenced(state,name){return (state.lessons||[]).some(x=>x.classes?.includes(name))||(state.students||[]).some(x=>x.turma===name)||(state.activities||[]).some(x=>x.turma===name)||Object.values(state.trash||{}).some(x=>x?.item?.turma===name);}
 function remove(state,owner,name){if(!list(state,owner).includes(name))throw Error("Turma não encontrada.");if(owner===admin)throw Error("A exclusão administrativa deve ser realizada online.");if(referenced(state,name))throw Error("Turma com estudantes, atividades, registros do diário pessoal ou itens na lixeira. Preserve os registros.");return {...state,classes:(state.classes||[]).filter(x=>x!==name),classSubjects:(state.classSubjects||[]).filter(x=>x.name!==name)};}
 async function stateCloud(client,owner){const [,r]=await Promise.all([typeof EduQRSchool!=="undefined"?EduQRSchool.load(client,owner):null,client.from("eduqr_state").select("payload").eq("owner",owner).maybeSingle()]);if(r.error)throw r.error;return r.data?.payload||{students:[],activities:[],records:{}};}
 function selectSubject(el,state,owner,name,previous="",all=false){const fixed=subject(state,owner,name);if(fixed){el.replaceChildren(new Option(fixed,fixed));el.value=fixed;}else{EduQRSubjects.configure(el,owner,previous,all);}return fixed;}
 async function cloud(client,owner){return list(await stateCloud(client,owner),owner);}
 return {admin,legacy,normalize,key,valid,list,add,cloud,stateCloud,subject,bind,remove,referenced,selectSubject};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=EduQRClasses;
