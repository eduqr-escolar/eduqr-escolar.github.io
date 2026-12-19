/* Read-only roster from the principal's existing registry. Teachers keep their own records. */
const EduQRSchool = (() => {
 const scopes = new Map();
 const individual = Object.freeze({active:false,managed:false});
 const get = owner => scopes.get(owner) || individual;
 const managed = owner => get(owner).managed === true;
 const missing = error => error?.code === 'PGRST202';
 const key = owner => 'eduqr-school-managed:' + owner;

 async function load(client, owner) {
  if (!navigator.onLine) {
   if (scopes.has(owner)) return get(owner);
   try {
    if (localStorage.getItem(key(owner)) === '1') {
     const waiting = {active:true,managed:true,classes:[],students:[]};
     scopes.set(owner,waiting);
     return waiting;
    }
   } catch {}
   return individual;
  }
  const {data,error} = await client.rpc('eduqr_school_context');
  if (error && !missing(error)) throw error;
  if (!error && (typeof data?.managed !== 'boolean' || typeof data?.active !== 'boolean'
     || (data.managed && (!Array.isArray(data.classes) || !Array.isArray(data.students) || typeof data.principal !== 'string')))) {
   throw Error('O servidor não confirmou o cadastro da escola.');
  }
  const scope = error ? individual : data;
  scopes.set(owner,scope);
  try { localStorage.setItem(key(owner),scope.managed ? '1' : '0'); } catch {}
  return scope;
 }

 const clear = owner => scopes.delete(owner);
 const students = (state,owner) => managed(owner) ? get(owner).students : (state?.students || []);
 const allows = (owner,turma) => !managed(owner) || get(owner).classes.includes(turma);
 const activities = (state,owner) => (state?.activities || []).filter(a => allows(owner,a.turma));

 function cardStudent(owner, cardOwner, cardId) {
  if (!cardId) return '';
  const scope = get(owner);
  if (!scope.managed) return cardOwner === owner ? cardId : '';
  if (cardOwner !== scope.principal) return '';
  return scope.students.find(s => s.cardId === cardId)?.id || '';
 }

 return {get,managed,missing,load,clear,students,allows,activities,cardStudent};
})();
if (typeof module !== 'undefined') module.exports = EduQRSchool;
