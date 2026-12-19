# EduQR 2027 — versão 7.2 Simplificada

Aplicação individual de controle de atividades escolares por QR Code, correção de provas e notas — ECIT Gertrudes Leite.

- **Aplicação:** https://eduqr-escolar.github.io/
- **Referência técnica vigente:** [Documentação oficial da versão 7.2](docs/EDUQR-7.2.md) (consolidada em 09/12/2026).
- **Testes de regressão:** `node tests/regressao-72.cjs` (26 verificações).
- **Manutenção:** preservar a versão 7.2, dados e regras existentes; consultar e atualizar a documentação antes e depois de mudanças funcionais.
- **Atenção:** os registros abaixo são históricos. Não utilizar o endereço antigo ou reaplicar migrações sem conferir o ambiente atual.

---

## Histórico de implantação e versões anteriores

### EduQR 5.0 (histórico)

Sistema de controle de atividades escolares por QR Code – ECIT Gertrudes Leite.

## Implantação

1. Enviar os arquivos da distribuição EduQR 5.0 para a raiz do repositório, incluindo `index.html`, `cloud.js`, `config.js`, `merge.js`, `validate.js`, `manifest.json`, `sw.js` e os dois ícones PNG.
2. Em Settings > Pages, selecionar Deploy from a branch, `main` e `/ (root)`.
3. Configurar um projeto Supabase, aplicar o `schema.sql` da distribuição e preencher `config.js` somente com a URL e a chave pública publishable/anon. Nunca publicar a chave service_role, senhas ou dados escolares.
4. Testar autenticação, isolamento entre contas, câmera HTTPS e sincronização em dispositivos reais usando dados fictícios.

Endereço previsto: https://afonsoquirino1-lgtm.github.io/eduqr/

**Estado:** inicialização do repositório. Aplicação e banco online ainda não implantados.

## EduQR 6.0 — Portal do estudante

Execute `portal-migration.sql` no SQL Editor do Supabase uma vez. Não execute novamente o schema inicial. No painel autenticado do professor, sincronize os dados e abra Cartões QR. Emita um código individual e entregue-o de forma privada, separadamente do QR Code. A emissão substitui o código anterior; a revogação bloqueia consultas futuras. Os cartões novos abrem `estudante.html` com identificadores no fragmento do endereço; os antigos permanecem válidos no leitor do professor. O portal não grava dados nem armazena o código de acesso permanentemente. O código aleatório de 96 bits é mais longo que um PIN numérico por segurança. A migração não altera os registros existentes. Teste a consulta com estudantes fictícios, código incorreto, código de outro estudante, revogação, sincronização e isolamento de dados antes do uso real. Consulte somente após confirmar publicação e migração.

## Cadastro compartilhado e portal do estudante

O perfil principal cadastra turmas, estudantes e cartões. Com o cadastro compartilhado ativo, todos os professores com acesso liberado consultam a mesma lista oficial de turmas e estudantes. Cada professor escolhe a turma e a disciplina em suas telas de atividades, notas e correção, mantendo os registros da própria conta.

O cartão emitido pelo perfil principal conserva seu endereço, identificador e senha. O portal reúne atividades e notas já publicadas nas disciplinas. Notas de professores diferentes aparecem identificadas, inclusive quando a disciplina coincide.

Para implantar, aplique `school-migration.sql` após as migrações que já sustentam as notas e o Portal do Estudante. Publique os arquivos da aplicação e ative **Cadastro compartilhado** em **Configurações** no perfil principal. A migração começa desativada e a ativação preserva os cadastros e lançamentos existentes nas contas.

A associação de históricos usa a matrícula idêntica e única nas duas contas dentro da mesma turma. Depois de conferir matrículas antigas, o perfil principal pode usar **Vincular matrículas antigas**. Registros sem uma correspondência segura permanecem nas contas de origem.
