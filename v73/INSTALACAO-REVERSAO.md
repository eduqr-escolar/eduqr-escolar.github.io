# Instalação e reversão — roteiro de revisão 7.3
Não executar em produção. Confirmar projeto experimental ACTIVE_HEALTHY, backup consistente e restauração verificada. Utilizar exclusivamente dados fictícios.
1. Inventariar schema legado 7.2: eduqr_state, eduqr_save, portal-migration, grades-migration, exam-migration, backup-migration. Confirmar assinaturas reais.
2. Revisar schema-draft, security-draft, activity-draft, activity-create-draft, portal-draft, activity-management-draft, activity-recovery-draft, students-draft e student-import-draft, nessa ordem.
3. Revisar enrollment-draft, enrollment-portal-draft e enrollment-batch-draft. Confirmar matrículas anuais antes de liberar acesso.
4. Revisar legacy-lockdown-draft; confirmar grants efetivos, overloads, privilégios herdados e por coluna, funções SECURITY DEFINER e RLS. Testar isolamento com duas contas docentes fictícias e admin, inclusive bloqueio, revogação e portal sem sessão docente.
5. Executar node v73/tests/run.cjs. Suíte preparada, execução completa em Node pendente. Testar também convite, câmera, QR impresso, notas, PDF/Excel e OMR físico. Não habilitar transferência intra-ano.
6. Reverter piloto retirando acesso e mantendo branch separada; restaurar snapshot do banco de teste caso necessário. Não improvisar SQL destrutivo. Migração real exige aprovação, auditoria pré/pós e backup integral.
Nenhum SQL executado ou deploy realizado.