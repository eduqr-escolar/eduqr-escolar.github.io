// Draft. Test project only. Never expose privileged key to browser.
import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {manage} from "./core.js";
const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"",origin=Deno.env.get("EDUQR72_PILOT_ORIGIN")||"";
Deno.serve(async req=>{
 const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json"}});
 if(url!=="https://nzobevplynnsawsanpba.supabase.co"||!key||!origin)return reply({error:"Ambiente experimental não configurado."},503);
 if(req.headers.get("Origin")!==origin)return reply({error:"Origem não autorizada."},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Método inválido."},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Entre na sua conta."},401);
 const server=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
 const raw=await req.text();if(raw.length>4096)return reply({error:"Solicitação inválida."},400);
 const result=await manage({
 authenticate:async(token:string)=>{const {data,error}=await server.auth.getUser(token);return error?null:data.user},
 allowed:async(actor:string,target:string|null)=>{const {data,error}=await server.rpc("eduqr72_service_allowed",{p_actor:actor,p_target:target});return !error&&data===true},
 create:async(name:string,email:string,password:string)=>{const {data,error}=await server.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name}});if(error)throw Error("Cadastro não confirmado. Confira se o e-mail já existe.");return data.user?.id},
 provision:async(actor:string,id:string,name:string)=>{const {data,error}=await server.rpc("eduqr72_service_provision",{p_actor:actor,p_id:id,p_name:name});if(error||data!==true)throw Error("Vínculo não confirmado.")},
 reset:async(id:string,password:string)=>{const {error}=await server.auth.admin.updateUserById(id,{password});if(error)throw Error("Redefinição não confirmada.")}
 },auth.slice(7),JSON.parse(raw));
 return reply(result);
 }catch(e){const msg=e instanceof Error?e.message:"Operação não confirmada.";const safe=["Acesso administrativo necessário.","Conta não autorizada.","Informe uma senha de 12 a 128 caracteres.","Confira nome e e-mail.","Conta inválida.","Cadastro não confirmado.","Cadastro não confirmado. Confira se o e-mail já existe.","Conta criada sem liberação. Consulte o administrador do banco antes de tentar novamente.","Redefinição não confirmada."];return reply({error:safe.includes(msg)?msg:"Operação não confirmada."},safe.slice(0,2).includes(msg)?403:400)}
});