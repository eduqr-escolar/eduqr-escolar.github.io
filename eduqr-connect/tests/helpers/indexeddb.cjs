// Small asynchronous IDB surface for credential round-trip tests with real Web Crypto.
module.exports=function memoryIDB(){
 const values=new Map();let created=false;
 const db={createObjectStore(){},close(){},transaction(){
  const tx={objectStore:()=>({get(key){const r={};queueMicrotask(()=>{r.result=values.get(key);r.onsuccess?.();queueMicrotask(()=>tx.oncomplete?.());});return r;},put(value,key){values.set(key,structuredClone(value));}})};return tx;
 }};
 return {values,open(){const r={};queueMicrotask(()=>{r.result=db;if(!created){created=true;r.onupgradeneeded?.();}r.onsuccess?.();});return r;}};
};
