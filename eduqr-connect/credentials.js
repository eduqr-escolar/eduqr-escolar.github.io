/* Opt-in, profile-local credential storage. No plaintext credential enters chrome.storage. */
(function(root){
 'use strict';
 const RECORDS='eduqrSavedSiagePasswords',DB='eduqr-private-credentials-v1';
 const fail=()=>Error('Não foi possível acessar a senha salva neste perfil. Apague a senha salva e informe-a novamente.');
 async function key(){
  if(!root.crypto?.subtle||!root.indexedDB)throw fail();
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(DB,1);
   request.onupgradeneeded=()=>request.result.createObjectStore('keys');
   request.onerror=()=>reject(fail());request.onsuccess=()=>resolve(request.result);
  });
  try{
   const stored=await new Promise((resolve,reject)=>{const tx=db.transaction('keys','readonly'),r=tx.objectStore('keys').get('siage');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(fail());});
   if(stored)return stored;
   const generated=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   // Recheck under the write transaction: parallel windows must use the same key.
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys'),r=store.get('siage');let selected;
    r.onsuccess=()=>{selected=r.result||generated;if(!r.result)store.put(generated,'siage');};
    tx.oncomplete=()=>resolve(selected);tx.onerror=()=>reject(fail());tx.onabort=()=>reject(fail());
   });
  }finally{db.close();}
 }
 async function exclusive(fn){
  if(!navigator.locks)throw fail();
  return navigator.locks.request('eduqr-siage-credentials',fn);
 }
 async function records(){
  await chrome.storage.local.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'});
  const data=await chrome.storage.local.get(RECORDS);return data[RECORDS]||{};
 }
 const aad=scope=>new TextEncoder().encode('EduQR SIAGE password v1:'+scope);
 async function save(scope,password){
  if(!scope||!password)throw Error('Informe a senha antes de salvar.');
  return exclusive(async()=>{
   const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(scope)},await key(),new TextEncoder().encode(password));
   const all=await records();all[scope]={version:1,iv:Array.from(iv),cipher:Array.from(new Uint8Array(cipher))};await chrome.storage.local.set({[RECORDS]:all});
  });
 }
 async function load(scope){
  if(!scope)return null;const all=await records(),record=all[scope];if(!record)return null;
  if(record.version!==1||!Array.isArray(record.iv)||record.iv.length!==12||!Array.isArray(record.cipher))throw fail();
  try{
   const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(record.iv),additionalData:aad(scope)},await key(),new Uint8Array(record.cipher));
   return new TextDecoder().decode(decoded);
  }catch{throw fail();}
 }
 async function forget(scope){if(!scope)return;return exclusive(async()=>{const all=await records();delete all[scope];await chrome.storage.local.set({[RECORDS]:all});});}
 root.EduQRCredentials=Object.freeze({save,load,forget});
})(globalThis);
