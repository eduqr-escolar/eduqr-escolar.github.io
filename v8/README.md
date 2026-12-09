# EduQR 8.0 — fase 1
Protótipo local com dados fictícios, sem autenticação real, sem persistência e sem Supabase. Abra v8/index.html em uma cópia local da branch. Não publicar em produção.
## Arquitetura planejada
- Administrador exclusivo cria e bloqueia contas; convite seguro no servidor, nenhuma chave privilegiada no navegador.
- Atribuições por professor, ano, turma e disciplina, verificadas no banco com RLS e status ativo. Não confiar em permissões da interface.
- Cadastro central preservando IDs e owner dos QR atuais (estudante.html#o=...&s=...). QR identifica estudante, não autoriza acesso a notas. Portal mantém código secreto individual; apenas dados publicados. Validar origem e formatos legados antes da migração.
- Registros com autoria e autorização por disciplina/turma. Preservar cálculos, OMR, boletim PDF e Excel regular da 7.2. Integrar módulos existentes sem perder histórico.
- Próximo passo: ambiente Supabase de testes isolado, esquema e políticas RLS, convites, testes de acesso indevido e bloqueio, integração dos módulos, teste QR real e portal multidisciplinar. Backup completo de produção e migração somente após validação e aprovação.
