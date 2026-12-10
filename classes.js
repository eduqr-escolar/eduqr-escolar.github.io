/* EduQR 7.2: classes are per owner; custom names are additive. */
const EduQRClasses=(()=>{
 const admin="b1a0fe87-851d-4954-a628-a96521b107e4";
 const legacy=[1,2,3].flatMap(n=>Array.from(n===1?'ABCDE':'ABCD',c=>n+'ª Série '+c)).concat('Prova Final');
 const normalize=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ");
 const key=v=>normalize(v).toLocaleLowerCase("pt-BR");
 const valid=v=>typeof v==="string"&&v.length<=100&&v===normalize(v)&&!!v&&!/[\u0000-\u001f\u007f<>]/.test(v)&&!["todas","todos","selecione","__proto__","constructor","prototype"].includes(key(v));
 function list(state,owner){const rows=[...(owner===admin?legacy:[]),...(Array.isArray(state?.classes)?state.classes:[]),...(state?.students||[]).map(s=>s.turma),...(state?.activities||[]).map(a=>a.turma),...Object.values(state?.trash||{}).map(t=>t?.item?.turma)];return [...new Set(rows.filter(valid))].sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true}));}
 function add(state,owner,name){const v=normalize(name);if(!valid(v))throw Error("Informe um nome válido de até 100 caracteres.");if(list(state,owner).some(t=>key(t)===key(v)))throw Error("Esta turma já existe.");return {...state,classes:[...new Set([...(state.classes||[]),v])]};}
 async function cloud(client,owner){const r=await client.from("eduqr_state").select("payload").eq("owner",owner).maybeSingle();if(r.error)throw r.error;return list(r.data?.payload,owner);}
 return {admin,legacy,normalize,key,valid,list,add,cloud};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=EduQRClasses;
