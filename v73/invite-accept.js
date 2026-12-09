/* Experimental invitation flow. Tokens are never stored in browser storage. */
const EduQR73Invite=(()=>{
 const url='https://nzobevplynnsawsanpba.supabase.co';
 function password(a,b){if(typeof a!=='string'||a.length<12||a.length>128)throw Error('A senha deve ter entre 12 e 128 caracteres.');if(a!==b)throw Error('As senhas não coincidem.');return a}
 function tokenFields(p){if(p.type!=='invite'||typeof p.access_token!=='string'||!p.access_token||typeof p.refresh_token!=='string'||!p.refresh_token||p.error||p.error_code)throw Error('Convite inválido ou expirado. Solicite um novo acesso ao administrador.');return {access_token:p.access_token,refresh_token:p.refresh_token}}
 async function check(client,expected){const p=await EduQR73Cloud.context(client);if(p.role!=='teacher'||!p.active||(expected&&p.id!==expected))throw Error('Conta de professor não autorizada.');return p}
 async function accept(client,tokens){const {data,error}=await client.auth.setSession(tokens);if(error||!data?.user?.id)throw Error('Convite inválido ou expirado.');return check(client,data.user.id)}
 async function finish(client,id,a,b){const next=password(a,b);await check(client,id);const {error}=await client.auth.updateUser({password:next});if(error)throw Error('Não foi possível definir a senha. Confira o convite e tente novamente.');const out=await client.auth.signOut({scope:'local'});return {saved:true,signedOut:!out.error}}
 return {url,password,tokenFields,accept,finish};
})();