# EduQR 2027 — referência técnica da versão 7.2 Simplificada

**Data da consolidação:** 09/12/2026  
**Versão oficial:** 7.2 (uso individual)  
**Aplicação:** https://eduqr-escolar.github.io/  
**Código:** https://github.com/eduqr-escolar/eduqr-escolar.github.io  
**Base inspecionada:** branch `main`, última alteração funcional conhecida `fd9bee3d1dda437570b275337d8077074eca369f`; testes de regressão adicionados em `ef3e839e17f5ce129ddbb544cc29edd54c8ca78f`.

Este documento é a referência permanente para alterações futuras. O código da branch main e as migrações efetivamente aplicadas são a fonte de verdade técnica. Os itens descritos como implementados foram identificados no código, não necessariamente validados em produção. Não contém dados de estudantes, credenciais, senhas ou cópias do banco.

## 1. Decisões de produto

- Manter o nome EduQR 2027 e a versão 7.2 Simplificada. Não migrar para 7.3 ou 8.0 sem solicitação explícita.
- Priorizar a experiência individual do professor; manter os dados existentes e a identificação ECIT Gertrudes Leite / Professor Mielle Cunha no boletim.
- A interface deve permanecer simples, responsiva, em português brasileiro, adequada a computador e celular.
- Controle de atividades por QR e notas escolares são módulos distintos. A correção de provas integra-se ao módulo de notas, não às notas opcionais de atividades QR.
- Melhorias funcionais devem preservar os identificadores existentes, compatibilidade dos cartões, notas salvas, rascunhos, publicações, históricos e regras de sincronização.
- A ideia anterior de vários professores com acessos individuais, atualização comum e administrador limitado à criação/liberação/bloqueio de login fica registrada como proposta, não funcionalidade confirmada. Não introduzir painel administrativo ou alteração de autenticação sem pedido específico e validação de segurança.

## 2. Arquitetura e execução

Aplicação estática HTML/CSS/JavaScript, publicada por GitHub Pages, sem etapa de build identificada. Backend Supabase (Auth, Postgres, RPC e RLS). O navegador acessa a API com a chave pública configurada em config.js. Nunca colocar service_role, segredo de servidor, senha ou dados pessoais no repositório público. A câmera requer HTTPS e autorização do usuário.

Dependências observadas no painel: supabase-js 2.49.4, qrcodejs 1.0.0, html5-qrcode 2.3.8 via CDN. A correção OMR possui código próprio de geometria, reconhecimento e alinhamento. Verificar dependências das páginas antes de atualizar bibliotecas. O modo PWA usa manifest.json, sw.js e os ícones PNG.

### Mapa dos arquivos principais (inspecionados ou referenciados pelo código)

| Arquivo | Responsabilidade |
| --- | --- |
| index.html | Tela inicial, login, navegação, estudantes, atividades, painel de leitura QR, cartões, relatórios, lixeira. |
| brand.js | Nome permanente EduQR 2027 e versão 7.2. |
| config.js | Configuração pública do backend; não registrar o conteúdo aqui. |
| cloud.js | Autenticação, sessão, armazenamento local, sincronização com revisão e tratamento de conflitos. |
| merge.js | Mesclagem de estado base/local/remoto. |
| validate.js | Validação de dados de backup. |
| settings.js | Configurações, exportação de backup completo e restauração protegida. |
| estudante.html | Portal individual de consulta de atividades e notas publicadas. |
| notas.html | Tela de notas bimestrais, anual e impressão do boletim. |
| grades.js | Filtros, carregamento de estudantes, rascunhos, publicação, exportação, limpeza e impressão. |
| grade-rules.js | Regras puras de notas, recuperação, médias, arredondamento, prova final. |
| grade-report.js | Dados e classificação do boletim anual por turma/disciplina. |
| grade-export.js | Geração de planilha XLSX do módulo de notas. |
| school-calendar.js | Bimestres SEE-PB 2026 e data em America/Fortaleza. |
| provas.html | Interface de configuração, câmera, revisão, nota e resultados OMR. |
| exam-demo.js | Fluxo principal de correção, seleção do estudante, persistência do gabarito/UI, captura, feedback visual e integração. |
| exam-omr.js | Classificação de marcações, pontuação, geometria U1 e cores de correção. |
| exam-align.js | Alinhamento de imagens e perspectiva. |
| exam-universal.js | Cartão universal U1. |
| exam-compact.js | Cartão universal compacto U2. |
| exam-transfer.js | Planejamento e validação da transferência de notas, sem gravação direta. |
| exam-cloud.js | Carregamento da turma e notas; salvamento/reabertura de provas; lançamento com revisão. |
| exam-backup.js | Validação e planejamento de backup de avaliações. |
| exam-fixture.js / beta3-demonstracao.html | Recursos de demonstração/testes fictícios; não misturar com dados reais. |
| gabaritos.html / exam-library.js | Biblioteca de modelos em branco/amostras; PNG e impressão. |
| manifest.json / sw.js / icon.svg / logo-192.png / logo-512.png | Instalação PWA, cache, identidade visual. |
| schema.sql / portal-migration.sql / grades-migration.sql / exam-migration.sql | Esquemas e migrações históricas; não reaplicar indiscriminadamente. |
| tests/regressao-72.cjs | 26 verificações automatizadas das regras principais. |

O mapa abrange os arquivos centrais encontrados; não é inventário integral de todas as revisões históricas ou migrações adicionais.

## 3. Módulo de atividades

### Estudantes
- Cadastro com identificador estável (UUID), nome, turma e matrícula opcional no modelo interno; não eliminar o campo de dados sem migração compatível.
- Busca e filtragem por turma/nome; importação de lista colada com nome e matrícula opcional separados por ponto e vírgula ou tabulação. Prévia, tratamento de linhas inválidas e duplicidades, edição, transferência e exclusão em lote.
- Turmas fixadas no código: 1ª série A–E, 2ª e 3ª séries A–D, além de Prova Final. Alterar em conjunto com os módulos dependentes quando solicitado.
- A importação direta de arquivo Excel não foi comprovada nesta inspeção; distinguir de colar dados vindos de Excel.

### Atividades e painel
- Cadastro por título, turma, disciplina, bimestre e data; edição e duplicação entre turmas, sem copiar notas/registros; bloqueio de duplicidades equivalentes.
- Seleção de atividade para registrar conclusão manualmente ou pelo QR individual; desfazer conclusão e nota opcional 0–10.
- Registro identificado por `atividadeId|estudanteId` com data e nota.
- Não registrar estudante de outra turma; impedir dupla conclusão. Leitor ignora repetição imediata do mesmo código (2,5 s), utiliza câmera traseira, 10 fps, vibração e som opcional.
- Cartões QR antigos `EDUQR:<id>` continuam compatíveis. Cartões novos contêm URL do portal com identificadores de conta e estudante no fragmento, verificados pelo leitor.
- Relatórios filtrados, exportação CSV de atividades, cartões individuais e impressão.
- Lixeira com restauração e exclusão definitiva; exclusão permanente requer confirmação e sincronização, preserva registros ativos; restauração verifica dependências e duplicidades.

## 4. Módulo de notas e boletim

A planilha exibe os filtros de turma, disciplina e período (bimestres 1 a 4 ou anual). O ano é obtido pela data na Paraíba. A tela mantém três pares de colunas (avaliação e recuperação), preservando os registros existentes. Ao recarregar, os filtros do período são restaurados dentro do mesmo ano letivo.

Modelo de notas por professor, estudante, ano e disciplina:
```json
{
  "1": {"count": 3, "ex": [{"n": 7, "r": null}, {"n": 4, "r": 6}, {"n": 8, "r": null}]},
  "final": null
}
```
As chaves 1–4 representam bimestres; n = avaliação, r = recuperação. Null = ausência de nota, distinto de zero. Valores de 0 a 10. Recuperação só é habilitada quando a nota original é inferior a 6; prevalece a maior entre avaliação e recuperação.

### Regras atuais do código (não alterar sem validação pedagógica)
- A partir do ano letivo de 2027, a média bimestral considera somente as notas efetivas preenchidas. Uma, duas ou três avaliações contam com o mesmo peso. Sem lançamento, a média fica vazia. A nota zero é válida.
- Até 2026, a média mantém a regra original de exigir as duas ou três notas previstas. Os campos que excedem a configuração histórica daquela linha ficam desabilitados.
- Os campos de avaliação, recuperação e prova final exibem uma casa decimal na planilha. Durante a edição, o campo mostra a precisão original para conferência. O Excel e o boletim também exibem uma casa decimal.
- Arredondamento matemático das médias a uma casa decimal em cada etapa: 5,95 → 6,0.
- MQB: média aritmética dos quatro bimestres com média disponível, arredondada a uma casa.
- MQB ≥ 6,0: aprovação direta. MQB inferior a 6,0: prova final habilitada; sem nota da final, resultado pendente.
- MPA após prova final: arredondar 0,6 × MQB + 0,4 × nota final; aprovação se MPA ≥ 5,0.
- Notas incompletas não devem ser classificadas como reprovação. A nota mínima necessária na final considera a regra de arredondamento do código.
- O código cita Resolução CEE/PB 230/2025 e Diretrizes 2026. A vigência e conformidade normativa não foram verificadas nesta auditoria; conferir no sistema oficial da rede antes de mudar critérios.

### Fluxo e saídas
- Salvar rascunhos, publicar rascunhos já salvos ou retirar publicação; o portal exibe somente notas publicadas.
- Limpar notas do período/da prova final selecionada mediante confirmação; só grava ao salvar rascunhos; não apaga outros períodos nem notas publicadas.
- Exportação XLSX de notas por turma/disciplinas no módulo de notas, distinta da exportação CSV de atividades.
- Boletim anual por turma e disciplina: estudante, quatro médias bimestrais, MQB, prova final, MPA, situação final. Ordenação alfabética e contagem de aprovados/reprovados/pendentes/incompletos.
- Boletim anual: somente impressão/salvar como PDF pelo navegador; CSS @page A4 paisagem, margem 10 mm, logo, identificação institucional e do professor. Preservar layout para impressão. A função interna filename ainda usa extensão .xlsx que é removida ao imprimir; não confundir com botão de Excel no boletim.
- Validação física: conferir legibilidade, logo, cabeçalho e paginação em turmas grandes; uma folha para toda turma não está comprovada.

### Calendários escolares de 2026 e 2027
| Bimestre | Início | Fim |
| --- | --- | --- |
| 1 | 10/02/2026 | 23/04/2026 |
| 2 | 24/04/2026 | 23/07/2026 |
| 3 | 24/07/2026 | 07/10/2026 |
| 4 | 08/10/2026 | 23/12/2026 |

Para 2027, o aplicativo segue o quadro de bimestres letivos do Calendário Escolar da SEE-PB.

| Bimestre | Início | Fim |
| --- | --- | --- |
| 1 | 11/02/2027 | 27/04/2027 |
| 2 | 28/04/2027 | 22/07/2027 |
| 3 | 23/07/2027 | 04/10/2027 |
| 4 | 05/10/2027 | 22/12/2027 |

A seleção inicial usa a data da Paraíba (America/Fortaleza), incluindo o primeiro e o último dia de cada bimestre. Fora desses intervalos, o bimestre pode ser selecionado manualmente. O mesmo calendário é usado em Atividades, Painel, Relatórios, Notas, Correção de provas e Registro de aulas. No Registro de aulas, o ano segue automaticamente a data da Paraíba e os filtros oferecem bimestre, grupo ou série e disciplina.

## 5. Correção de provas — OMR

- A configuração da correção exibe turma, disciplina, bimestre, quantidade de questões (1–50), valor total (maior que 0 e até 10) e destino (Av. 1–3, Rec. 1–3 ou prova final). O gabarito aceita alternativas A–E.
- Novas correções usam o ano da data na Paraíba e recebem um título automático com o destino, o bimestre (quando aplicável) e a disciplina. Avaliações já salvas continuam usando os dados originais.
- A partir de 2027, a correção pode lançar notas nas três avaliações ou respectivas recuperações e preserva as notas existentes. Para anos anteriores, segue a quantidade registrada na planilha. Se não houver registro anterior, usa o padrão de três avaliações.
- Gabarito oficial aceita A–E e questão anulada (*). O estudante é selecionado em lista suspensa de pendentes; o QR universal não identifica estudante nem prova individual.
- Para criar um gabarito reutilizável, preencha as respostas, dê um nome e use **Salvar gabarito**. Abra **Gabaritos salvos** para carregar um modelo, salvar uma cópia ou excluir. O botão principal passa a **Salvar alterações** quando um gabarito existente está aberto.
- Último gabarito salvo em localStorage por conta; estado de sessão e filtros em sessionStorage. Início da correção exige gabarito completo e contexto válido.
- U1 (800 × 1080 normalizado) e U2 compacto (800 × altura variável) com quatro marcadores pretos; códigos `EDUQR:OMR:U1:<n>:ABCDE` e `EDUQR:OMR:U2:<n>:ABCDE`. PNG gerado em escala 2×; sem cabeçalho nem dados pessoais; manter proporções no Word e preservar marcadores.
- U2 é o formato preferido da interface; U1 continua presente na biblioteca. A câmera utiliza guia de alinhamento, detecção automática e QR; captura manual e alinhamento manual são alternativas.
- Loop de captura automática a cada 90 ms; análise reduz resolução para lado máximo de 1600 px; captura-fonte limita maior dimensão a 2000 px. Testar velocidade e precisão antes de mudar.
- Leitura por densidade de pixels escuros no interior da bolha. Classificação: segunda maior densidade ≥ 0,65 = X (múltipla marcação); maior < 0,12 = branco; maior ≥ 0,65 e segunda < 0,20 = alternativa única; outros casos = ? (conferir).
- Múltiplas marcações e brancos não pontuam em questões normais; questão oficialmente anulada pontua para todos. Questão ambígua exige revisão antes de confirmar.
- Nota = acertos / número de questões × valor total, arredondada a duas casas decimais na correção; médias pedagógicas usam uma casa. Não confundir as duas precisões.
- Foto normalizada com círculos verdes para acertos, vermelhos para erros/brancos/múltiplas marcas/anuladas e laranja para dúvida; legenda AN identifica questão oficialmente anulada com pontuação preservada. A imagem deve ficar visível imediatamente, fora do painel recolhível de revisão.
- Confirmar estudante, nota e avaliação antes de registrar. A gravação salva o resultado da avaliação e tenta lançar a nota como rascunho no destino correto; notas existentes não são sobrescritas automaticamente. Há mecanismo de tentativa de lançamento pendente.
- A aplicação valida contexto de turma/ano/disciplina/período e coluna; verifica habilitação de recuperação e final; arquivos fictícios não lançam notas reais.
- Histórico técnico, resultados e restauração de avaliação existem no código, embora a preferência seja uma interface simplificada sem histórico/avançados em destaque. Não remover a persistência necessária para recuperar uma sessão sem decisão explícita.
- Não há evidência de armazenamento da fotografia em banco: o código guarda a imagem atual em memória e persiste resultados/configuração; não prometer recuperação de fotos antigas.

## 6. Persistência, sincronização e segurança

| Objeto | Responsabilidade |
| --- | --- |
| eduqr_state | owner (UUID), payload JSONB de estudantes/atividades/registros/lixeira, revision. |
| eduqr_grades | owner + student_id + year + subject (chave), draft, published, revision. |
| eduqr_exams | owner + id, config, results, revision, updated_at. |
| eduqr_portal_access | owner + student_id, code_hash SHA-256 do código individual. |

As políticas RLS encontradas nos SQL limitam acesso autenticado ao owner. A implementação efetiva no Supabase precisa de auditoria separada; a leitura de código não comprova a configuração do banco publicado.

RPCs observadas: eduqr_save (revisão otimista), eduqr_portal_manage (emitir/revogar), eduqr_portal_read e eduqr_grades_read (consulta individual protegida), eduqr_restore_backup (restauração chamada pelo cliente; definição/migração específica não examinada).

- Login por e-mail e senha Supabase Auth. Uma conta não deve visualizar dados de outra.
- Estado de atividades: localStorage `eduqr-v1:<owner>`, sufixos :dirty, :base, :rev. Sincronização após 900 ms, revisão otimista e mesclagem base/local/remoto. Conflito não resolvido preserva dados locais; exportar backup. Saída bloqueada se alterações não sincronizadas.
- Preferências de UI por conta: sessionStorage `eduqr-ui:<owner>`, `eduqr-notas-ui:<owner>`, `eduqr-provas-ui:<owner>`. Último gabarito: localStorage `eduqr-last-key:<owner>`. Não trocar chaves sem migração ou compatibilidade. sessionStorage é adequado para F5 na mesma aba, não garante persistência após fechar.
- Portal: segredo aleatório de 96 bits (24 caracteres hex), armazenado como hash no banco; código entregue separadamente do QR, emissão revoga o anterior. O portal consulta dados individuais e notas publicadas, sem escrever registros.
- Backup geral JSON v2 (`eduqr-backup`), vinculado ao proprietário, inclui estado e notas, não credenciais/códigos de acesso. Restauração substitui estado mediante confirmação, recupera somente notas ausentes como rascunho, preserva notas existentes. Backup de avaliações é tratado separadamente.
- Backups reais contêm dados pessoais e notas; guardar em local protegido. Não colocar dados reais, fotos ou senhas em GitHub, testes ou documentação.
- Nenhuma alteração de esquema, RLS, Auth, dados reais ou configurações do Supabase foi executada durante esta consolidação.

## 7. PWA, publicação e identidade visual

Nome/versionamento em brand.js e manifest.json. Cache observado: `eduqr72-web-v30` no sw.js. Estratégia de rede primeiro para recursos de mesma origem, fallback de cache; remove caches EduQR antigos na ativação. Não prometer funcionamento totalmente offline: bibliotecas externas, autenticação, notas e portal podem exigir rede.
Ao alterar arquivos funcionais, revisar a lista de cache e incrementar a revisão do cache quando necessário sem mudar a versão de produto 7.2; testar instalação, atualização e uso offline. Publicação GitHub Pages deve ser verificada após mudanças; commit não comprova deploy.
Identidade: azul #173b58, fundo #f1f5f9, logo PNG e nome EduQR 2027. Não substituir logo ou identificação institucional sem pedido.

## 8. Testes de regressão e critérios de aceite

Executar na raiz do repositório com Node.js:
```sh
node tests/regressao-72.cjs
```
As 26 verificações de lógica passaram na inspeção anterior (09/12/2026). Incluem médias, arredondamento, recuperação, zero/ausência, aprovação, prova final, classificação de marcações, questões anuladas, visualização de feedback, QR/limite de questões e proteção de notas existentes. Não são testes end-to-end nem de banco/câmera.

| Cenário | Aceite | Situação |
| --- | --- | --- |
| Médias e regras OMR/transferência | 26 testes passam | Verificado na lógica |
| Login, RLS e isolamento | Conta A não acessa B, incluindo tentativas via API | Pendente |
| Importação/edição/transferência | Sem duplicidades ou perda de vínculos | Pendente teste real |
| QR individual | Correto registra uma vez; turma/conta inválida rejeitada | Pendente |
| Gabarito oficial | Último gabarito reaparece após F5; conta diferente não herda | Pendente |
| Seleções | F5 mantém turma, disciplina, bimestre, destino e contexto válido | Pendente |
| Captura automática | U2 alinhado dispara; QR inválido/desalinhado não confirma | Pendente |
| Leitura real | A–E, branco, múltipla e dúvida com diferentes luzes e celulares | Pendente |
| Foto corrigida | Visível antes de abrir revisão, legenda e círculos corretos | Pendente |
| Lançamento | Estudante/destino correto, nota existente preservada, retry sem duplicação | Pendente |
| Notas/portal | Publicação e retirada corretas, sem expor rascunhos | Pendente |
| PDF | A4 paisagem, logo, nomes, médias legíveis e sem cortes | Pendente |
| XLSX | Abre no Excel, linhas/valores correspondem às notas | Pendente |
| Offline/sincronização | Alterações locais e conflitos preservados; retorno online seguro | Pendente |
| Backup/lixeira | Restauração preserva notas atuais e purga não afeta dados ativos | Pendente |
| PWA | Atualização de cache sem apagar dados; teste celular/desktop | Pendente |

## 9. Últimas alterações e questões abertas

- 04/12/2026: boletim anual A4 paisagem com logo; retirada do Excel do boletim; identificação Professor Mielle Cunha.
- 08/12/2026: anulação automática de marcações múltiplas.
- 09/12/2026: identificação ECIT Gertrudes Leite restaurada; médias a uma casa decimal; círculos coloridos na foto; foto corrigida fora da revisão.
- 09/12/2026: testes de regressão adicionados.
- Pontos para verificar sem alteração automática: velocidade de leitura física; persistência após fechar a aba versus F5; interface realmente simplificada; compatibilidade dos cartões U1/U2; impressão com turmas grandes; consistência da média estatística de correções (report() usa toFixed(2), distinta da média pedagógica); importação de arquivo Excel versus lista colada; migrações efetivamente aplicadas.
- README histórico descrevia EduQR 5.0 e endereço antigo. A referência vigente é este documento e a branch main.

## 10. Procedimento para futuras modificações

1. Ler este documento e recuperar o arquivo atual no GitHub antes de editar; conferir commits posteriores à data desta referência.
2. Definir exatamente o pedido, os arquivos afetados, as regras e dados que devem permanecer. Não reescrever a aplicação do zero.
3. Para alterações de banco/autenticação, inspecionar esquema vigente, preparar migração reversível e testar com dados fictícios; evitar operação destrutiva ou credenciais públicas.
4. Fazer alteração localizada, preservar contratos/chaves e executar a regressão. Adicionar testes para novas regras e realizar teste manual quando necessário.
5. Verificar diff, revisar cache PWA se necessário e registrar commit com descrição objetiva; confirmar deploy separadamente.
6. Atualizar este documento com data, mudanças, arquivos, critérios de validação, testes realizados e limitações. Registrar o commit funcional de referência.
7. Informar ao professor o que realmente foi alterado, o que foi testado e o que ainda depende de verificação. Não declarar câmera, impressão ou banco validados sem teste correspondente.

**Estado desta consolidação:** documentação baseada no código do repositório e nas decisões de produto já estabelecidas. Nenhuma funcionalidade, configuração ou dado escolar foi modificado neste trabalho de documentação.


## EduQR Connect — proposta beta (branch de testes, não publicada)

Preparação local de notas bimestrais salvas para revisão em extensão Chrome Manifest V3. Nenhum acesso ao SIAGE, gravação remota, envio de credenciais ou mudança de backend. Ver `connect/README.md` e `tests/connect.cjs`. A integração oficial exige homologação e autorização; aulas, frequência e importação não implementadas neste beta.

### Connect beta 0.2 (homologação)
Preparação de aulas realizadas, com data e horário informados explicitamente, validação de escopo e calendário; conferência de notas com lista local por matrícula e nome; preparação da lista de importação de estudantes para a interface já existente. Nenhum envio oficial ou alteração de dados. Testes: `node tests/connect-workflows.cjs`.

### Connect beta 0.3 — calendário SEE-PB 2027
Transcrição do PDF Calendário Escolar 2027 enviado pelo professor. Total 202 dias (12,21,21,20,14,19,21,21,17,20,16 de fevereiro a dezembro); 51/50/50/51 por bimestre. 31/05 segunda-feira tem programação de quinta-feira. Não considerar programação especial como aula realizada automaticamente: exigir confirmação. Calendário estadual não inclui feriados locais ou alterações específicas da escola. Nenhuma alteração nas regras de notas ou datas de 2026; nenhum envio oficial.

### Connect beta 0.4
Módulo SIAGE no menu, horário semanal por bimestre, cópia entre bimestres sem substituição, dias sem aulas locais, previsão com filtros de turma/disciplina e respeito à compensação de calendário. Preferências locais por conta, não sincronizadas; não altera o payload Supabase ou registros escolares. Ver `connect/README.md`.

### Connect beta 0.5
Previsão por mês, turma e disciplina; preparação de lote local somente após confirmação individual, com conteúdo real, data alcançada e conferência de programação especial. Pacote identifica origem manual do horário; extensão apresenta origem. Não altera checklist nem SIAGE; não interpreta datas passadas como presença. Ver `connect/README.md`.

### Connect beta 0.6
Histórico local por conta de preparação de arquivos de notas e aulas, com comparação de identificadores SHA-256 e confirmação para repetições. Aulas por data/horário e notas por estudante/ano/disciplina/bimestre/campo. Não guarda conteúdo pedagógico ou valores de nota; não verifica transmissão nem entrega. Não altera o backend. Ver `connect/README.md`.

### Connect beta 0.7 — frequência local
Chamada individual por data e aula prevista já alcançada; estados presença/falta/não lançada, sem inferência de QR. Confirmação da aula, bloqueio de datas futuras e conflitos, armazenamento local por conta com revisão, exportação de chamadas completas e conferência na extensão. Histórico de preparações inclui frequência, sem envio oficial. Não sincroniza nem altera o Supabase, dados locais não criptografados. Ver `connect/README.md`.

### Connect beta 0.8 — proposta de sincronização isolada
Estrutura SQL de homologação não aplicada; tabela separada e RLS por conta autorizada. Cliente compara revisões e resumos de conteúdo por módulo (horários, frequência, histórico), confirma transferência e bloqueia conflitos. Testes simulados, pendentes testes reais com dois usuários e conta bloqueada. Não publicar antes da homologação. Não altera tabelas existentes.

### Connect beta 0.9 — laboratório simulado
Página local da extensão para experimentar conferência, simulação de preenchimento de campos vazios e reversão, usando dados fictícios. Verifica contexto, identificação, valores existentes e mudanças após prévia; não altera a aplicação principal, banco de dados nem SIAGE. Motor coberto por testes automatizados; teste do navegador depende de Chromium funcional. Ver `connect/README.md`.

### Connect beta 0.10 — conferência de pacote com destino independente
Importação local de pacote exportado e comparação com tabela de teste independente; contexto do destino digitado pelo professor, validação de colunas, matrículas, notas, presenças e data/aula, resultados filtráveis e adicionais preservados. Sem escrita ou conexão externa. Uso somente com dados fictícios, até homologação. Ver `connect/README.md`.

### Connect beta 0.11 — reconhecimento estrutural do portal
Reconhecedor manual e somente leitura da aba ativa do domínio oficial do professor: identifica estrutura observada em 2026 de diário, turmas, aulas, frequência e avaliações. Sem nomes, identificadores, valores de notas ou frequência individual no resultado e sem persistência/lançamento. Permissões limitadas activeTab e scripting; não há acesso permanente a sites. Testes simulados; instalar e validar em ambiente autorizado ainda é necessário, bem como confirmar layout de 2027 e associação por identificadores. Ver `connect/README.md`.

### Connect beta 0.12 — preparação pedagógica opcional
Detalhes de aula nos fluxos de aulas realizadas e lotes mensais: modo, tipo, referência de plano, unidade temática, objetos de conhecimento, competências, habilidades, metodologia e observações. Confirmação explícita; pacote v1 com metadados opcionais validados e visualização na extensão. Mantém exportação simples, histórico sem conteúdo e registros originais/banco inalterados. Sem associação a opções do portal ou envio ao SIAGE; regras de cadastro e interface de 2027 ainda pendentes de homologação. Ver `connect/README.md`.

### Connect beta 0.13 — vínculos de turmas
Cadastro manual local por conta e ano 2027, com turma e componente do EduQR, contexto do SIAGE e UUID da rota oficial. Bloqueio de duplicidade e divergência de disciplina; vínculo inválido se o cadastro local mudar. Exportação de um vínculo e conferência de rota e ano na aba ativa pela extensão. Identificação completa do destino e execução real ainda pendentes de homologação. Nenhum acesso adicional, sincronização ou lançamento oficial. Ver `connect/README.md`.

### Connect beta 0.14 — conferência de estudantes e chamada
Exportação local de lista completa da turma vinculada e conferência independente no navegador por matrícula e nome, com bloqueio de divergências e nomes sem matrícula. Nenhum vínculo individual persistido ou lançamento autorizado. Atalho do Registro de aulas para Frequência, filtro diário e marcação explícita de pendentes como presentes sem substituir faltas. Dados fictícios até homologação, sem mudança no banco ou nos registros existentes. Ver `connect/README.md`.
