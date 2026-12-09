const {spawnSync}=require('node:child_process'),path=require('node:path');
for(const f of ['enrollment.cjs','migration.cjs','security.cjs']){const r=spawnSync(process.execPath,[path.join(__dirname,f)],{stdio:'inherit'});if(r.error||r.status!==0)process.exit(1)}
console.log('Suíte offline concluída; testes de banco e navegador continuam obrigatórios.');