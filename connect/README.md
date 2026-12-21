# EduQR Connect — beta 0.2.0

Protótipo local (até beta 0.10, sem permissão de acesso a sites; beta 0.11, consulta explícita da aba ativa), sem captura de senha, sem armazenamento persistente da extensão, sem API externa e sem envio de notas ao SIAGE.

## Teste com dados fictícios
1. No Chrome de computador, abra `chrome://extensions` e habilite modo de desenvolvedor. **Somente após revisar o código**, carregue a pasta `connect` sem compactação.
2. Abra a versão de teste do EduQR em um ambiente de homologação; use uma conta e estudantes fictícios.
3. Em Notas, carregue a turma e o bimestre, salve as notas e escolha o campo no bloco Integração SIAGE. Prepare o JSON.
4. Abra a extensão, selecione o JSON, confira turma, disciplina, bimestre, campo, valores e matrículas. Notas ausentes são omitidas; zero é preservado. Limpe a janela depois.
5. Para um teste independente, carregue `connect/exemplo-ficticio.json`.

O arquivo baixado permanece no computador e contém dados escolares; utilize somente em equipamento autorizado, restrinja acesso e exclua-o quando não for mais necessário. Nunca envie arquivos reais para o GitHub ou para serviços de terceiros.

## Próxima fase
Com autorização da rede e uma sessão de homologação do SIAGE, identificar o domínio oficial, os identificadores de estudante, turma, disciplina, período e os campos de nota. Implementar adaptador com permissão mínima de acesso, associação exata por matrícula, tratamento de duplicidades e conflitos, revisão de divergências e confirmação humana. Não usar nome como chave única. Não capturar senha, não automatizar confirmação final, não presumir presença e não utilizar a data de marcação da checklist como data oficial da aula. Importação direta de turmas, envio oficial de aulas e frequência e histórico remoto dependem dessa fase. Nenhuma migração de banco de dados é necessária neste beta.

## Novidades da beta 0.2
- Aulas: no Registro de aulas, abrir Integração SIAGE; selecionar turma/disciplina, marcar apenas aulas realizadas e informar datas efetivas e número de aula. O calendário rejeita data fora do bimestre e datas futuras. Colisões de dia/horário são bloqueadas. O JSON pode ser revisto localmente na extensão. Nenhuma frequência é criada.
- Notas: cole uma lista autorizada do destino na extensão para confrontar a matrícula exata e o nome. Sem matrícula, ausência e divergência de nomes são pendências. Não é verificação do sistema oficial: turma e disciplina exigem conferência humana.
- Estudantes: cole lista com nome + matrícula (tabulação ou ponto e vírgula), valide e copie o resultado para a importação existente no EduQR. Nenhum acesso direto ao SIAGE nem gravação automática no EduQR; a tela original verifica turma e cadastros repetidos. Não reutilizar nomes como identificadores.
- A extensão continua sem permissões e não guarda os dados fora da janela. Limpar após uso; o arquivo exportado permanece no dispositivo.

## Beta 0.3 — calendário escolar estadual 2027
Calendário enviado pelo professor, SEE-PB 2027 (página única): 202 dias letivos, bimestres 51/50/50/51. Dias da semana física e horário equivalente da compensação de 31/05 (quinta-feira) são distintos. Bloqueio local de feriados, pontos facultativos previstos, férias, recessos, dias de planejamento, fins de semana e datas fora do calendário. Conselhos, avaliações, recuperação, novas oportunidades, acolhimento, orçamento e arraiá contam conforme documento e exigem confirmação de que a aula ocorreu. Avaliações finais e conselho final não entram no fluxo de aulas bimestrais. Não foram fornecidas exceções municipais/escolares ou os horários de professores, portanto não sugerir presença nem gerar aulas automáticas. Testar com `node tests/connect-calendar.cjs`.

## Beta 0.4 — painel SIAGE e horário semanal
Novo módulo SIAGE no menu e atalho no Painel, preservando a navegação anterior. Cadastro por bimestre e conta, conflitos de dia/aula são bloqueados. Permite copiar horários para um bimestre vazio, excluir horários de planejamento, cadastrar dias sem aula locais confirmados e visualizar previsões de calendário, incluindo a compensação estadual. Previsões são apenas planejamento, nunca presenças/aulas realizadas. Horários e exceções são mantidos localmente no navegador por conta, sem sincronização entre aparelhos nesta beta, sem alteração do Supabase, sem gravação no SIAGE. A disciplina vinculada à turma é respeitada. Teste: `node tests/connect-timetable.cjs`.

## Beta 0.5 — previsão mensal e lote de aulas
Filtro de mês, turma e disciplina; separa datas alcançadas de datas futuras, sem classificar datas passadas como aula realizada. Para preparar um lote, selecionar mês, turma e disciplina, confirmar individualmente cada aula efetivamente ministrada, informar conteúdo real e tipo, e confirmar programação especial quando aplicável. Datas futuras, feriados e colisões de dia/horário são rejeitadas. O pacote tem origem `confirmed-timetable` e a extensão distingue da checklist. O lote é opção alternativa ao Registro de aulas; evite exportar a mesma aula duas vezes. Nenhuma gravação na checklist do EduQR nem no SIAGE. Não existe histórico oficial de envio. Testes: `node tests/connect-monthly.cjs`.

## Beta 0.6 — histórico local de preparação
Histórico por conta e navegador, acessível no módulo SIAGE. Contém data/hora, turma, disciplina, bimestre, tipo, contagem e identificadores SHA-256 derivados (não guarda nomes, matrículas, valores de notas ou conteúdo das aulas). Notas são comparadas por estudante, disciplina, ano, bimestre e campo; aulas por data/horário do professor, independentemente da origem (checklist ou agenda). Repetições exigem confirmação explícita antes de preparar novo arquivo e podem ser legítimas correções. O histórico é gravado antes de iniciar o download, não prova que o arquivo foi salvo ou recebido no SIAGE. Web Locks serializa abas quando disponível. Sem sincronização entre dispositivos, sem registro de recebimento oficial. Limpeza local exige confirmação e reinicia os avisos. Limite: 500 preparações/20.000 identificadores sem remoção automática. Teste: `node tests/connect-history.cjs`.

## Beta 0.7 — frequência local por aula
Na seção Controle de frequência do SIAGE, selecionar aula prevista com data já alcançada, abrir chamada, marcar individualmente Presente / Falta / Não lançada, confirmar aula ocorrida e programação especial quando aplicável e salvar. Mudanças na composição da turma bloqueiam edição/exportação da chamada anterior, preservando seu registro. A frequência é independente do QR e nunca assume presença. Exportar somente chamada salva e completa; a extensão permite revisão local, incluindo matrículas ausentes. Histórico identifica possíveis repetições por estudante/data/horário, separado de notas e aulas. Dados locais guardam identificadores internos e estados de frequência por conta, sem nome/matrícula; não estão criptografados nem sincronizados. Não usar dados reais em equipamento compartilhado ou antes de homologação e autorização institucional. Não registrar frequência no SIAGE ainda. Após mudar bimestre/horário, atualizar datas da chamada. Limites e conflito por revisão protegem dados anteriores; alteração de turma no mesmo horário bloqueia sobrescrita. Teste: `node tests/connect-attendance.cjs`.

## Beta 0.8 — sincronização opt-in em homologação
A proposta `cloud-schema-draft.sql` cria tabela isolada `eduqr_connect_sync`, com acesso por proprietário autenticado e professor autorizado (validar função existente). Não executar em produção; não foi aplicada. Cada módulo possui revisão própria; a sincronização manual compara SHA-256 e revisão remota, detecta conflito sem sobrescrever e só transfere após confirmação. Nenhum dado de outros módulos existentes é enviado. Frequências incluem identificadores internos; use dados fictícios e instância de homologação. Testes com adaptador simulado: `node tests/connect-sync.cjs`. Homologar SQL com dois usuários fictícios, anônimo e professor bloqueado, confirmar que leitura/gravação cruzada e mudança de owner/module são recusadas, validar revisão concorrente e revisar limites. Sem merge automático, sem criptografia ponta a ponta; não publicar até os testes reais de segurança.

## Beta 0.9 — laboratório de preenchimento assistido
Na extensão, abra **Laboratório de preenchimento**; selecione notas, frequência ou aulas e um cenário fictício. O destino tem campos editáveis reais, mas é uma página local da extensão, **não** uma reprodução do SIAGE nem uma conexão ao portal. Compara turma, disciplina, ano, bimestre e campo de nota ou data/horário da frequência; associa estudantes por matrícula e nome, e aulas por data e horário. Não preenche se houver qualquer pendência, identificador duplicado, contexto diferente ou valor existente divergente. Valores já iguais e registros ausentes do pacote ficam intocados, inclusive notas zero. Após conferência e confirmação, preenche apenas campos vazios, sem salvar em servidor. Mudanças na página invalidam a prévia; a reversão só funciona se o destino não foi modificado desde o preenchimento, e apenas para o último lote. Nenhum acesso ao SIAGE, permissões de host, armazenamento adicional ou importação de dados reais no laboratório. Teste do motor: `node tests/connect-assist.cjs`. Teste de interface opcional: `node tests/connect-lab-browser.cjs` (requer binário Chromium funcional; não executado com sucesso neste ambiente). A integração real exige conhecer os controles do portal e confirmar um ambiente autorizado de homologação, com dados fictícios.

## Beta 0.10 — conferência de arquivos exportados
A extensão possui uma página independente **Conferência de arquivos**. Após confirmar que os dados são fictícios, abra um pacote JSON v1 exportado pelo EduQR, informe manualmente o contexto da lista de teste do destino e cole uma tabela delimitada por tabulação ou ponto e vírgula. Não se presume que o contexto do destino seja igual ao do pacote. Para notas, o cabeçalho é `Nome;Matrícula;Nota`; para frequência, `Nome;Matrícula;Frequência`; para aulas, `Data;Aula;Conteúdo;Tipo`. Mantenha as colunas vazias, inclusive o separador final. Datas no formato AAAA-MM-DD, notas de 0 a 10 (até uma casa decimal), frequência Presente/Falta ou vazio; aulas sem registro devem ter conteúdo e tipo ambos vazios. Tabulação permite ponto e vírgula dentro do conteúdo; não há suporte a CSV com aspas ou texto multilinha.
A comparação usa o motor de segurança existente, evidencia pendências, valores atuais e propostos, registros já correspondentes, adicionais e sem nota no pacote. Matrícula preserva zeros à esquerda; nota zero não é vazio. Mudanças de contexto/arquivo/lista invalidam o resultado. Limpar remove os dados da interface e referências mantidas pela página; não é apagamento seguro do disco, clipboard ou memória do navegador. Nenhuma gravação, exportação de relatório ou acesso ao SIAGE. Formato da lista é um contrato de teste do EduQR, não um formato oficial confirmado do SIAGE. A página bloqueia conexões de rede por CSP. Não usar dados reais antes da homologação. Testes do motor: `node tests/connect-review.cjs` (55 asserções); navegador real ainda pendente.

## Beta 0.11 — reconhecimento da tela do SIAGE em modo consulta
A análise autorizada do portal oficial do professor referente a 2026 permitiu mapear a estrutura observada de listagem de turmas, abas do diário, aulas, frequência e avaliações. Na extensão, abrir o Diário na aba ativa e clicar **Reconhecer tela ativa**. A extensão usa somente as permissões `activeTab` e `scripting`, sem permissões permanentes de origem, scripts automáticos, serviço de fundo ou armazenamento. Fora do domínio HTTPS exato `professor.see.pb.gov.br` ou das rotas do Diário, não consulta a página. O script também verifica a origem no momento da execução e só retorna nomes de campos e cabeçalhos pertencentes a um vocabulário aprovado, contagens estruturais e estados de avaliações reconhecidos. Não retorna URL completa, identificadores, nomes de estudantes, escola ou professor, notas, conteúdo pedagógico, frequência individual, senhas ou valores de inputs. Nenhuma chamada de rede, clique, preenchimento ou salvamento ocorre. A leitura estrutural pode ser feita sem persistir informações na extensão.
Rotas/colunas reconhecidas: listagem de turmas; listagem e consulta de aula; listagem, formulário inicial e consulta de frequência (colunas NOME e nª TEMPO, conforme a tela); listagem e consulta de avaliações (1ª/2ª/3ª UNIDADE, REC GLOBAL, MÉDIA DO PERÍODO). Não reconhece automaticamente turmas específicas nem período dos registros, apenas a estrutura. Matrículas não aparecem nas colunas reconhecidas de estudantes e notas; não usar nomes como chave única, mesmo se parecerem coincidir. Rec Global não equivale automaticamente às recuperações individuais do EduQR. Consultas a formulários de edição não mapeados, mudanças na estrutura e telas ainda carregando não autorizam lançamento. O período de 2027, os vínculos de turmas e estudantes, a tela de cadastro de aula após o calendário e os controles realmente editáveis precisam ser validados em ambiente autorizado. Teste de reconhecimento com DOM simulado: `node tests/connect-siage-inspect.cjs`. Não foi instalada nem executada a extensão em sessão real do SIAGE; não há escrita funcional nesta versão.
Teste da ação explícita na extensão com Chrome e DOM simulados: `node tests/connect-siage-ui.cjs`. O teste assegura ausência de injeção antes do clique e em login ou origem diferente, e consulta limitada à aba escolhida.

## Beta 0.12 — detalhes pedagógicos de aula
Nos dois fluxos de preparação (Registro de aulas realizadas e lote mensal confirmado), marque a aula e, se desejar, abra **Detalhes pedagógicos para o SIAGE**. Ao marcar "Incluir detalhes neste arquivo", escolha explicitamente Modo de Aula (Aula/Avaliação) e Tipo de Aula (Plano de Ensino/Avulso). Informe referência do plano (quando escolhido), unidade temática, objetos de conhecimento, competências/campo de experiências, habilidades, metodologia e observações. Como regra local para a preparação, aula avulsa requer objetos de conhecimento e plano requer referência textual; não se presume que essas sejam as regras oficiais mínimas de 2027. A referência do plano é texto para futura conferência, não ID do portal; os demais campos ainda não são associados às opções oficiais. Campo de objetos pode receber o conteúdo da aula somente por ação explícita do professor. Mudanças nos campos ou na data/horário/categoria/título invalidam a confirmação pedagógica; ao desmarcar a aula, a confirmação é removida. A inclusão é opcional: o pacote simples continua disponível. Detalhes são carregados somente no formulário e no JSON gerado, não gravados no registro original, histórico local, banco ou SIAGE; rascunhos não são recuperados ao sair da tela. O pacote v1 aceita campo opcional `pedagogy` com versão própria 1, canonicalizado e validado, inclusive limite de 1 MB para o arquivo serializado; versões antigas da extensão podem ignorar os detalhes. A extensão 0.12 exibe a conferência dos campos adicionados. A tela de comparação de destino continua comparando somente data/horário e conteúdo/tipo básicos, e sinaliza que os detalhes não são comparados. Não é um preenchimento real do SIAGE; é necessário validar opções oficiais, campos obrigatórios, tela de cadastro, períodos e nova versão 2027 em homologação. Testes: `node tests/connect-pedagogy.cjs`, `node tests/connect-pedagogy-ui.cjs` (DOM simulado). Nenhum teste com dados reais.

## Beta 0.13 — associação manual de turmas (homologação)
No módulo SIAGE do EduQR, a seção **Vínculos de turmas com o SIAGE** permite escolher uma turma/disciplina já cadastrada. Digite os dados da turma no destino (escola, etapa, nome, turno, componente curricular, tipo/estrutura e semestre), confira o ano 2027 e cole o endereço HTTPS oficial da turma aberta no Diário. O endereço deve ser o da turma ou da listagem de aula, frequência ou avaliação; não é aceito URL de registro individual, login, outra origem, parâmetros ou fragmentos. Somente o UUID visível da rota é guardado, nunca URL completa, matrícula docente ou credenciais. Confirme manualmente. O componente precisa corresponder ao do EduQR (comparação normalizada por espaços e caixa, sem semelhança aproximada). Nomes de turmas podem diferir, mediante confirmação. Impede vincular duas vezes o mesmo par local, UUID ou contexto institucional equivalente; pode bloquear conservadoramente casos com UUID compartilhado entre componentes. O vínculo fica inativo se a turma/disciplina local mudar. Remover vínculo não remove registros da escola. Cadastro por conta e navegador, não criptografado, não sincronizado, com controle de revisão e Web Locks quando disponível. Use dados fictícios.
É possível exportar um único vínculo em JSON sem identificador da conta. O professor pode abrir a turma correspondente no SIAGE e carregar o arquivo de teste na extensão, clicando **Conferir turma ativa**. A ação compara somente o UUID da rota e o ano extraído do cabeçalho visível, exige abas conhecidas do Diário e não retorna identificadores ou outros dados da página; resultado inválido, diferente ou layout desconhecido bloqueia a conferência. Mesmo resultado positivo não valida escola, componente, semestre ou demais campos digitados, nem associação a estudantes ou autorização de lançamento. O resultado não é gravado, a extensão mantém o arquivo somente em memória e o processo não navega nem modifica o SIAGE. Nenhum teste foi efetuado com a extensão instalada no portal real. O vínculo ainda não é utilizado para preencher aulas, notas ou frequência. Testes simulados: `node tests/connect-class-links.cjs`, `node tests/connect-class-link-ui.cjs`.

## Beta 0.14 — conferência individual de estudantes e atalhos de chamada
Em um vínculo ativo da turma, use **Preparar lista de estudantes para conferência**. O arquivo local contém a lista completa do EduQR (identificador interno, nome e matrícula dos estudantes) e o vínculo manual da turma. Exige confirmação de uso de dados fictícios; não é gravado no histórico, banco, nem enviado à extensão automaticamente. Não usar com dados reais antes da homologação. Na extensão, abra **Conferência de estudantes**, confirme dados fictícios, carregue o JSON e cole uma lista independente de destino com cabeçalho `Nome;Matrícula` (tabulação também aceita) ou apenas `Nome`. Confirme escola/turma/componente/ano da lista. A comparação preserva zeros à esquerda e exige matrícula exata e nome normalizado por caixa e espaços. Identifica matrícula ausente, nomes divergentes, nomes ambíguos, matrículas diferentes e estudantes não encontrados; realça registros adicionais do destino. Nomes sozinhos nunca confirmam correspondência, mesmo quando únicos. Matrículas duplicadas recusam o arquivo/lista. Resultado em memória, sem armazenamento, transferência, mapeamento persistente ou autorização de lançamento. A página da extensão restringe conexões de rede via CSP. A lista real observada no SIAGE não apresentava matrícula; localizar um meio oficial autorizado de obter identificadores continua pendente.
No Registro de aulas do Painel, há um atalho para o controle de frequência de 2027, sem novo módulo principal; a chamada permanece na seção SIAGE. A chamada permite filtrar por data, com preferência pela data atual quando houver aulas previstas, e **Marcar pendentes como presentes** mediante confirmação explícita. A ação só altera a seleção local não salva (não altera faltas ou presenças já assinaladas), exige confirmação de aula realizada e salvamento individual para persistir; nunca infere presença por QR ou calendário. Todos os dados anteriores e regras de bloqueio são preservados. Testes simulados: `node tests/connect-student-match.cjs`. Não houve teste visual em navegador real nem instalação da extensão no SIAGE. Integrar as duas telas no mesmo painel e a associação efetiva dos identificadores oficiais seguem pendentes.

### Diário de classe — aba SIAGE (beta 0.15)
A aba está dentro do Painel do EduQR. Hoje, Pendências e Planejamento anual
usam o calendário 2027 e o horário semanal existente, incluindo exceções locais.
O conteúdo é planejado por data, turma, disciplina e horário. A aula e a frequência
são confirmadas separadamente, nunca em data futura; programação especial exige
confirmação adicional. Aula dialogada e modo Aula, tipo Avulso, são os padrões.
Uma chamada nova é somente um rascunho com todos presentes; o professor deve
marcar as faltas e confirmar a realidade. Registros anteriores são preservados.
Os indicadores e pendências são estritamente locais: não consultam o SIAGE.
Planejamento e aula confirmada são armazenados por conta no navegador; não
há sincronização, publicação no SIAGE nem envio automático. Ferramentas de
homologação anteriores permanecem em configurações. Não utilize dados reais
em dispositivos não autorizados.

### Diário de classe — evolução beta 0.16
- O planejamento aceita colagem de conteúdos em sequência, com prévia
  das datas/horários vazios e confirmação do rascunho antes de salvar.
- Pendências locais podem ser filtradas por turma, bimestre e tipo.
- Aulas já confirmadas podem gerar arquivos individuais ou por turma,
  disciplina e bimestre; frequências confirmadas geram arquivos por chamada.
  Os arquivos utilizam os formatos existentes do Connect e o histórico
  de preparações, não comprovam lançamento no SIAGE.
- Nenhum registro planejado ou futuro é enviado. As ausências confirmadas
  não são substituídas. Dados permanecem no navegador da conta durante a beta.
- Testes de lógica e de interação com DOM simulado: `node tests/connect-diary.cjs`
  e `node tests/connect-diary-ui.cjs`. A validação visual em Chromium real
  ainda depende de um binário de navegador instalado.

### Diário de classe — beta 0.17: conferência de recortes do SIAGE
A extensão Connect 0.17 inclui **Exportar recorte da listagem ativa** na
seção de vínculo de turma. Em homologação, carregue o vínculo, abra
manualmente uma listagem de aulas ou frequência da turma de 2027 e
confirme o contexto. A ação explícita lê apenas a tabela visível, mediante
checagem de origem, rota, UUID, ano do cabeçalho, abas, cabeçalhos e
formatos conhecidos. Não navega, não possui permissões adicionais, não
consulta valores de campos, não lê nomes, matrículas, responsável, conteúdo
da aula, porcentagem ou presença individual e não modifica o portal.
Somente datas, bimestres e, quando disponível, número do tempo são incluídos
no arquivo, além do vínculo local e momento da captura no computador.
Lista vazia, formato desconhecido, múltiplos tempos no mesmo campo ou
estrutura não reconhecida são recusados; não se presume ausência.

Na aba SIAGE do EduQR, escolha **Conferência SIAGE**. Importe os arquivos
de recorte após confirmar a homologação. O vínculo precisa estar ativo e
o bimestre/data precisa corresponder ao calendário sem data futura.
O resultado separa registros vistos, não vistos no recorte, fora do
intervalo visível e ambiguidades. A listagem de aulas não contém tempo
na estrutura observada; apenas a data é comparável, nunca um horário
individual. A listagem de frequência permite comparar a existência do
registro por data e tempo, não a frequência individual. Nenhuma dessas
comparações atesta pendência oficial, completude, autenticidade do JSON,
ou lançamento correto. A listagem pode estar paginada ou filtrada.
Recortes são importados explicitamente, ficam em memória da tela e não
alteram planejamento, registros locais ou histórico de preparações.

Testes: `node tests/connect-portal-list.cjs`,
`node tests/connect-portal-list-ui.cjs`,
`node tests/connect-portal-list-panel.cjs`. São simulações do formato
observado em 2026. Ainda não foi executado em sessão real da extensão
no SIAGE 2027; formatos de data/período/tempo e paginação devem ser
validados no portal em ambiente autorizado de homologação.
