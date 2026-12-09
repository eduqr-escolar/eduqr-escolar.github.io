/* Isolated read-only portal client. Never falls back to production. */
const EduQR73PortalClient=(()=>{
 const testURL='https://nzobevplynnsawsanpba.supabase.co';
 async function read(config,owner,student,code,year,request=fetch){
 if(config?.url!==testURL||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config?.key||''))throw Error('Configure a chave pública do ambiente experimental.');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner||'')||!/^[a-zA-Z0-9-]{1,100}$/.test(student||'')||!/^[0-9a-f]{24}$/.test(code||'')||!Number.isInteger(year)||year<2000||year>2100)throw Error('Confira o código individual e o ano.');
 const resp=await request(testURL+'/rest/v1/rpc/eduqr73_portal',{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},body:JSON.stringify({p_owner:owner,p_student:student,p_code:code,p_year:year}),cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'});
 if(!resp.ok)throw Error('Consulta experimental indisponível.');
 const report=EduQR73Portal.validate(await resp.json());if(report.year!==year)throw Error('Ano da consulta divergente');return report
 }
 function config(key,origin){if(!EduQR73Session.safeOrigin(origin)||!EduQR73Session.valid(key))throw Error('Use chave pública e origem de teste.');return {url:testURL,key}}
 return {read,config};
})();