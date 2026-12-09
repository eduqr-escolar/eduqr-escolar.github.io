/* 7.3 experimental only; same-tab session, no production fallback. */
const EduQR73Session=(()=>{
 const url='https://nzobevplynnsawsanpba.supabase.co',keyName='eduqr73:public-key',authKey='eduqr73:auth';
 function valid(key){return /^sb_publishable_[A-Za-z0-9_-]+$/.test(key||'')}
 function safeOrigin(origin){return typeof origin==='string'&&origin!=='https://eduqr-escolar.github.io'&&(origin.startsWith('https://')||origin==='http://localhost'||origin.startsWith('http://localhost:')||origin==='http://127.0.0.1'||origin.startsWith('http://127.0.0.1:'))}
 function config(storage){let key='';try{key=storage.getItem(keyName)||''}catch{}return {url,key:valid(key)?key:''}}
 function connect(lib,storage,key,origin){if(!safeOrigin(origin)||!valid(key))throw Error('Use somente o ambiente experimental em uma origem separada.');storage.setItem(keyName,key);return lib.createClient(url,key,{auth:{persistSession:true,storage,storageKey:authKey,autoRefreshToken:true,detectSessionInUrl:false}})}
 function clear(storage){for(const k of [keyName,authKey,authKey+'-code-verifier'])try{storage.removeItem(k)}catch{}}
 function existing(lib,storage,origin){const c=config(storage);return connect(lib,storage,c.key,origin)}
 return {url,valid,safeOrigin,config,connect,clear,existing};
})();