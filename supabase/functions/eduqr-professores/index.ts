import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const cors = {"Access-Control-Allow-Origin":"https://eduqr-escolar.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const respond=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return respond(405,{error:"Método inválido"});
 try{
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,adminId=Deno.env.get("EDUQR_ADMIN_ID") || "b1a0fe87-851d-4954-a628-a96521b107e4";
 if(!url||!key||!adminId)return respond(503,{error:"Administração não configurada"});
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return respond(401,{error:"Sessão necessária"});
 const api=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await api.auth.getUser(token);
 if(authError||!user||user.banned_until&&Date.parse(user.banned_until)>Date.now())return respond(403,{error:"Acesso restrito"});
 const b=await req.json();
 const classes=[...Array.from("ABCDE",x=>"1ª Série "+x),...Array.from("ABCD",x=>"2ª Série "+x),...Array.from("ABCD",x=>"3ª Série "+x),"Prova Final"];
 const allowed=(v:unknown):string[]=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==="string"&&classes.includes(x)))]:[];
 if(b.action==="verify_card"){
   if(user.id===adminId)return respond(400,{error:"A conta central não precisa desta consulta."});
   if(typeof b.student!=="string"||!/^[a-zA-Z0-9-]{1,100}$/.test(b.student)||typeof b.class!=="string"||!classes.includes(b.class))return respond(400,{error:"Cartão inválido"});
   const {data:{user:fresh},error:authCheck}=await api.auth.admin.getUserById(user.id);
   if(authCheck||!fresh||fresh.banned_until&&Date.parse(fresh.banned_until)>Date.now()||!allowed(fresh.app_metadata?.eduqr_classes).includes(b.class))return respond(403,{error:"Turma não autorizada"});
   const {data,error}=await api.from("eduqr_state").select("payload").eq("owner",adminId).maybeSingle();
   if(error||!Array.isArray(data?.payload?.students))return respond(503,{error:"Cadastro central indisponível"});
   const found=data.payload.students.filter((s:any)=>s.id===b.student);
   if(found.length!==1||found[0].turma!==b.class)return respond(403,{error:"Estudante não pertence à turma atual"});
   return respond(200,{ok:true});
 }
 if(b.action==="roster"){
   if(user.id===adminId)return respond(400,{error:"O administrador já possui o cadastro central."});
   const {data:{user:fresh},error:authCheck}=await api.auth.admin.getUserById(user.id);
   if(authCheck||!fresh||fresh.banned_until&&Date.parse(fresh.banned_until)>Date.now())return respond(403,{error:"Acesso restrito"});
   const authorized=allowed(fresh.app_metadata?.eduqr_classes);
   if(!Array.isArray(b.classes)||b.classes.some((x:unknown)=>typeof x!=="string"||!classes.includes(x)))return respond(400,{error:"Seleção inválida"});
   const selected=allowed(b.classes);
   if(selected.some(x=>!authorized.includes(x)))return respond(403,{error:"Turma não autorizada"});
   if(!selected.length)return respond(200,{authorized,students:[],centralOwner:adminId});
   const {data,error}=await api.from("eduqr_state").select("payload").eq("owner",adminId).maybeSingle();
   if(error||!data||!Array.isArray(data.payload?.students))return respond(503,{error:"Cadastro central indisponível"});
   const students=data.payload.students.filter((s:any)=>selected.includes(s.turma)&&typeof s.id==="string"&&typeof s.nome==="string").map((s:any)=>({id:s.id,nome:s.nome,turma:s.turma,matricula:""}));
   if(new Set(students.map((s:any)=>s.id)).size!==students.length)return respond(409,{error:"Cadastro central contém identificadores duplicados"});
   return respond(200,{authorized,students,centralOwner:adminId});
 }
 if(user.id!==adminId)return respond(403,{error:"Acesso restrito"});
 if(b.action==="assign"){
   if(typeof b.id!=="string"||b.id===adminId||!Array.isArray(b.classes)||b.classes.some((x:unknown)=>typeof x!=="string"||!classes.includes(x)))return respond(400,{error:"Vínculo inválido"});
   const {data:{user:target},error}=await api.auth.admin.getUserById(b.id);
   if(error||!target||target.id===adminId)return respond(400,{error:"Professor inválido"});
   const q=await api.auth.admin.updateUserById(target.id,{app_metadata:{...target.app_metadata,eduqr_classes:allowed(b.classes)}});
   if(q.error)return respond(400,{error:"Não foi possível salvar as turmas"});
   return respond(200,{ok:true});
 }

 const defaultPassword=Deno.env.get("EDUQR_INITIAL_PASSWORD")||"";
 const passwordConfigured=defaultPassword.length>=12&&defaultPassword.length<=128;
 if(b.action==="check")return respond(200,{admin:true,passwordConfigured});
 if(b.action==="delete"){
 const id=typeof b.id==="string"?b.id:"";
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||id.toLowerCase()===adminId.toLowerCase())return respond(400,{error:"Conta protegida ou inválida"});
 const {data:{user:target},error:targetError}=await api.auth.admin.getUserById(id);
 if(targetError||!target||!target.email||b.confirmEmail!==target.email)return respond(400,{error:"Confirmação incorreta"});
 // Preserve school records: refuse destructive account removal when records exist.
 for(const table of ["eduqr_state","eduqr_grades","eduqr_exams","eduqr_portal_access"]){
 const {count,error}=await api.from(table).select("owner",{count:"exact",head:true}).eq("owner",id);
 if(error||count===null)return respond(503,{error:"Não foi possível verificar os registros da conta."});
 if(count>0)return respond(409,{error:"A conta possui registros escolares. Exclusão bloqueada para preservar os dados."});
 }
 const {error:deleteError}=await api.auth.admin.deleteUser(id);
 if(deleteError)return respond(400,{error:"Não foi possível excluir a conta."});
 return respond(200,{ok:true});
 }
 if(b.action==="list"){
 const page=Number(b.page||1);if(!Number.isInteger(page)||page<1)return respond(400,{error:"Página inválida"});
 const {data,error}=await api.auth.admin.listUsers({page,perPage:50});
 if(error)throw error;
 return respond(200,{users:data.users.filter(u=>u.id!==adminId).map(u=>({id:u.id,email:u.email,name:u.user_metadata?.name||null,classes:allowed(u.app_metadata?.eduqr_classes),blocked:!!u.banned_until&&Date.parse(u.banned_until)>Date.now()})),more:data.users.length===50});
 }
 if(b.action==="create"){
 const name=typeof b.name==="string"?b.name.trim().replace(/\s+/g," "):"";
 if(name.length<2||name.length>120)return respond(400,{error:"Informe o nome do professor (2 a 120 caracteres)"});
 const email=String(b.email||"").trim().toLowerCase(),password=passwordConfigured?defaultPassword:String(b.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12||password.length>128)return respond(400,{error:"Informe e-mail válido e senha inicial de 12 a 128 caracteres"});
 const {data,error}=await api.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name}});
 if(error)return respond(400,{error:"Cadastro não concluído. Confira e-mail e requisitos de senha."});
 return respond(200,{id:data.user.id});
 }
 return respond(400,{error:"Ação inválida"});
 }catch{return respond(500,{error:"Operação não concluída"});}
});