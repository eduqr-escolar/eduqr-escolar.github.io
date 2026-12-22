# EduQR Connect 0.7.2 — Colar dados e revisar a próxima aula

## Forma mais simples: copiar e colar

1. Na planilha, selecione as linhas de **DATA até METODOLOGIA ou OBSERVAÇÕES** e copie. Pode incluir o cabeçalho ou selecionar apenas as aulas, no formato da planilha fornecida: data, dia da semana, aulas, modo, tipo, conteúdo, metodologia e observações opcionais.
2. Na tela Registro de aulas por planilha, clique em **Colar dados**. O Chrome pode solicitar a permissão opcional `clipboardRead` naquele clique. Ela não é solicitada na instalação nem ao abrir a tela. Se preferir não conceder, cole no campo com Ctrl+V e clique em **Conferir dados colados**; esse caminho não precisa da permissão nem de acesso ao Google.
3. Confira a prévia, escolha a turma/disciplina e use **Usar dados nesta turma**. Uma colagem adiciona ou atualiza apenas as datas recebidas; as outras datas, os outros professores e os registros oficiais são preservados. Se a turma já tem link salvo, ele é mantido, e o aviso informa que uma atualização integral pelo link pode substituir os ajustes por colagem.
4. Clique em **Revisar próxima aula pronta** para abrir a primeira data disponível. A quantidade de aulas e os tempos são apenas informações pessoais; não são exigidos nem preenchidos no SIAGE. Uma importação antiga não continua bloqueada somente por faltar quantidade.
5. No SIAGE, abra um formulário novo da turma e selecione a data e o período indicados. Confira e solicite o preenchimento. A extensão continua preenchendo somente modo, tipo Avulso, conteúdo, metodologia e observações, com revisão e salvamento manual. Depois de confirmar a consulta ao portal, prossiga para outra aula pronta.

A quantidade pode ficar vazia. Sem cabeçalho, mantenha a posição das colunas da planilha (copie a faixa inteira, inclusive colunas vazias). Com cabeçalho, DATA e Objetos de Conhecimento identificam as colunas obrigatórias; modo, tipo e metodologia usam os padrões quando a coluna não existe. Datas inválidas ou repetidas, conteúdos vazios, feriados, calendário insuficiente e aulas já registradas continuam sendo sinalizados. Copiar uma célula não executa fórmulas nem envia seu conteúdo para outro serviço. O texto só é guardado como planejamento após a associação confirmada à turma.

Excel/CSV e o link continuam disponíveis em **Outras opções**. Esta versão não solicita senha, não registra frequência e não clica em Salvar no SIAGE. O novo fluxo foi testado em simulações; ainda precisa ser validado no Chrome e no portal do professor.

## Importação pelo link — desde a 0.7.1

## Google Planilhas e atualização manual

- Em Registro de aulas por planilha, cole um link normal do Google Planilhas e clique em **Importar pelo link**. O Chrome solicita acesso opcional a `docs.google.com` e aos servidores de download `*.googleusercontent.com`. Essa permissão não é solicitada durante a instalação, nem ao abrir a tela; somente no clique do professor.
- A extensão baixa uma cópia Excel completa da planilha usando uma requisição GET, sem cookies, sem login e sem alterações no Google. As abas de turmas e os conflitos com a aba Feriados continuam sendo reconhecidos. O link fornecido precisa permitir esse download sem autenticação; para planilhas que exigem login, mantenha a importação local Excel/CSV, sem necessidade de alterar seu compartilhamento.
- Escolha a aba e a turma. A prévia mostra datas, quantidades, conteúdos e diferenças por data (novas, alteradas e removidas). O planejamento salvo só é substituído depois de **Usar esta aba nesta turma** e da confirmação do professor.
- O link é guardado junto da associação de conta/ano/turma. Use **Atualizar planejamento pelo link salvo** quando fizer alterações no Google. A atualização busca a planilha de novo, prefere a mesma aba e pede uma nova conferência; uma aba renomeada exige seleção explícita. Não existe busca automática ao abrir a extensão.
- Falha de rede, recusa de permissão ou restrição de acesso não apaga o planejamento salvo. Atualizar ou reimportar mantém o controle de datas cujo formulário foi preparado, inclusive quando uma data foi retirada e depois incluída novamente. Continua sendo necessário consultar o SIAGE para confirmar salvamento ou liberar uma nova tentativa.
- Excel e CSV permanecem disponíveis. Não há Google OAuth, escrita na planilha, preenchimento de frequência ou salvamento oficial automático. A permissão no Chrome e o fluxo online ainda precisam de validação na instalação real do professor; os controles e erros foram testados em simulação.

## Fluxo principal — desde a 0.7.0

## Fluxo principal

1. Atualize os arquivos na mesma pasta já instalada e clique em Recarregar em `chrome://extensions`. Não remova a instalação anterior: horários, rascunhos e planejamentos existentes são preservados.
2. Com o SIAGE aberto no ano correto, clique no ícone da extensão e em **Registro de aulas por planilha**. A tela maior mantém a referência àquela aba do portal; deixe-a aberta.
3. Na listagem de turmas sem filtros, use **Consultar turmas e aulas**. Este novo fluxo consulta apenas turmas, aulas e calendários; a frequência é manual.
4. Escolha um arquivo `.xlsx` ou `.csv`, selecione a aba e associe à turma/disciplina consultada. O Excel usa valores já calculados; a extensão não recalcula fórmulas nem solicita acesso ao Google.
5. Confira as datas. Conteúdo vazio, datas repetidas, dados inválidos, registros existentes, datas futuras, calendário incompleto ou especial impedem a preparação. Datas também listadas na aba Feriados do Excel exigem conferência. AULAS representa a quantidade no dia, não o número do tempo.
6. Clique em **Revisar** em uma data disponível. Abra um **novo** formulário da turma no SIAGE e configure a data e o período. Confirme essa revisão na tela da extensão.
7. Use **Preencher conteúdo e metodologia**. O adaptador existente confere turma, ano, data e período; preenche modo, tipo Avulso, conteúdo, metodologia e observações. Quantidade e tempos ficam apenas como controles da planilha. **Não há clique em Salvar nem envio automático.**
8. Revise e salve no SIAGE. Retorne à listagem de aulas e use **Consultar páginas de aulas**. O registro só aparece como existente quando observado no portal; um formulário preparado, sozinho, não confirma salvamento e não pode ser repetido sem nova consulta.

Os arquivos são lidos neste navegador. A associação à turma e o planejamento importado são gravados em `chrome.storage.local`, separados por conta, ano e turma, em uma chave nova; as chaves anteriores não são apagadas. O backup desta tela contém os planejamentos importados da conta e do ano consultados.

**Limites:** uma aba e uma data por vez; `.xlsx` e `.csv` de até 8 MB; até 5.000 linhas por aba. Não importa frequência nem listas de estudantes. Não atualiza a planilha do Google. As ferramentas anteriores continuam recolhidas no popup, para compatibilidade. A validação dos novos controles no SIAGE real ainda precisa ser feita pelo professor; os testes automatizados usam páginas simuladas e leitura local do arquivo fornecido, sem lançar registros oficiais.

**Leitura XLSX:** fflate 0.8.4, distribuída localmente sob licença MIT (`vendor/fflate-LICENSE.txt`). O ZIP não contém planilhas particulares do professor.

## Histórico — 0.6.1

A consulta do calendário oficial usa os quatro períodos da turma, sem datas fixas de 2026 ou 2027. A versão conserva o fluxo da 0.6.0, a autorização temporária, os horários locais e os rascunhos. Não envia nem altera registros oficiais.

## Classificação
- Dia regimental dentro de um dos quatro períodos validados: possível pendência somente se o horário semanal e a cobertura da lista oficial estiverem confirmados.
- Feriados, recessos, férias/matrículas, fim de semana identificado no calendário e dia não letivo: fora da rotina letiva, quando reconhecidos na legenda ou identificação da célula.
- Antes, entre ou após os períodos regulares: separado da lista de pendências. Uma marcação especial desconhecida continua visível na lista de fora da rotina, com indicação de revisão de eventuais atividades. Uma indicação explícita de dia letivo fora do período é tratada como revisão, não como ausência.
- Recuperação, início/fim de período ou ano, reposição/atividade especial: revisar calendário quando identificados.
- Calendário vencido, cobertura parcial, períodos ausentes ou cor/legenda ambígua dentro do período: não verificado ou revisar calendário; não presume ausência.
- Registro oficial positivo em uma data especial permanece reconhecido; se o outro tipo de registro estiver ausente, exige revisão.

A leitura de cores associa amostras ao texto da legenda quando a associação é inequívoca. Não fixa um RGB de feriado/recesso ou presume que todos os sábados sejam não letivos. Se a legenda não puder ser lida na interface real, a marcação permanece desconhecida, com revisão quando necessário.

No EduQR: os indicadores de horários completos e totais, possíveis pendências, tempos a conferir e fora da rotina letiva aparecem separadamente. Em Registrar aulas/frequência, o resultado apresenta o motivo e exibe uma seção expansível de datas excluídas da conferência regular. Intervalos selecionados são preservados; após Conferir período a interface leva ao resultado.

## Teste recomendado
Atualize os arquivos na mesma pasta da extensão e recarregue-a; não desinstale. Atualize o EduQR, consulte novamente todas as turmas, gere uma nova conexão e verifique 14/12 a 21/12/2026 com a turma já cadastrada. A data 21/12 está após o encerramento do último período regular informado (18/12); dependendo da marcação oficial, ela deve aparecer fora da rotina letiva ou como recuperação/atividade especial a revisar, nunca como pendência regular só por data e horário.

A versão foi validada em testes simulados de leitura de legenda, cores ambíguas, períodos, feriados, recessos, férias, fim de semana, recuperação e registros positivos. O novo leitor precisa ser validado na página real do SIAGE.

---

# EduQR Connect 0.6.0 — Integração da consulta com o EduQR 2027

Esta versão mantém o mecanismo de consulta geral validado na versão 0.5.1 e acrescenta conexão local com a aba SIAGE.

## Instalação e uso
1. Atualize os arquivos na mesma pasta da extensão e recarregue-a em chrome://extensions. Não desinstale caso queira preservar horários e rascunhos locais.
2. Entre diretamente no SIAGE, selecione o ano letivo/matrícula e abra a listagem de turmas sem filtros. Execute **Consultar todas as turmas**.
3. Na extensão, seção Consulta, clique em **Gerar conexão**, depois **Copiar conexão**. No site EduQR 2027, aba SIAGE, cole em Código temporário e clique Conectar. A autorização dura 20 minutos, é vinculada ao ano/conta consultados e à primeira aba/documento que usa o código. Para trocar de aba ou recarregar, gere outro código; revogue a autorização na extensão quando desejar.
4. Em Horário semanal do SIAGE, cadastre turma, dia e tempo oficial (por exemplo, 2º Tempo). Os horários podem ser cadastrados na extensão ou no EduQR; ambos usam o mesmo armazenamento local da extensão. Não se convertem automaticamente horários antigos de início por relógio, nem se copia de 2026 para 2027.
5. Em Aulas a conferir / Frequências a conferir, escolha um intervalo de até 92 dias do ano consultado e uma turma, ou todas. O resultado depende de registros, calendário e horários realmente conferidos, e só inclui datas não futuras. Não se presume ausência em cobertura incompleta.
6. Para uma possível pendência de aula, prepare o conteúdo efetivamente ministrado. Metodologia inicial: Aula dialogada. Em 2027, é possível selecionar conteúdo do planejamento anual já salvo, sem inferir automaticamente a aula do dia. Copie o rascunho ou envie para o planejamento local da extensão (se ainda não existir).
7. Para frequência, prepare um checklist; confirme os presentes e faltosos no SIAGE. **Nenhum registro oficial é criado, enviado, alterado ou salvo automaticamente pela integração.**

A extensão não lê listas de estudantes, senhas ou credenciais. A conexão detalhada envia ao site apenas rótulos de turmas/disciplinas/escolas, cobertura agregada, horários e possíveis pendências por data/tempo, sob autorização temporária. Não compartilha o identificador da matrícula, CPF, rota oficial do diário, nem nomes de estudantes. O código fica apenas na memória do site. Os horários e rascunhos ficam no armazenamento local da extensão. O site não os envia ao Supabase.

Validação: testes simulados de consulta de 13 turmas, autorização/expiração/revogação, rejeição de outra aba/documento, conflito de horários, cobertura incompleta, planejamento local, e interface do EduQR. A versão 0.6.0 necessita teste no navegador real com os horários do professor.

---

# EduQR Connect 0.5.1 — Continuidade e revisão de registros

A versão 0.5.1 preserva a consulta geral da 0.5.0 e diferencia duas situações:
- Consulta interrompida quando a navegação, o escopo, a paginação ou a sessão deixa de ser confiável.
- Consulta percorrida com ressalvas quando a lista inteira foi lida, mas uma ou mais datas, tempos ou calendários não foram validados.

Uma turma com dados a revisar não impede a consulta das demais quando a navegação está confirmada. O painel exibe quantas turmas foram percorridas, quantas estão completas, e os registros validados. Em Resultado por turma, localize página e linha das exceções. São mostrados até oito exemplos por lista, sem informações de estudantes nem nomes dos responsáveis.

Frequências que listam vários tempos de forma explícita (por exemplo, "2º Tempo, 3º Tempo") continuam contando como um único registro do SIAGE, mas podem comprovar cada tempo indicado. Um formato desconhecido não será presumido válido, e uma cobertura incompleta não comprova ausência de frequência.

**Teste:** simulação com 13 turmas, exceção na décima e consulta segura das três restantes. O SIAGE real ainda deve ser validado; a captura da versão 0.5.0 não permite identificar o conteúdo exato do campo que falhou. Não há envio oficial.

Atualize na mesma pasta da extensão e recarregue-a em chrome://extensions. Abra a listagem de turmas sem filtros e selecione Consultar todas as turmas.

---

# EduQR Connect 0.5.0 — Consulta geral (experimental)

## Como usar a nova versão
1. Extraia o ZIP em uma pasta local e abra `chrome://extensions` com o modo de desenvolvedor ativado. Carregue a pasta descompactada (ou atualize os arquivos da pasta existente e clique em Recarregar).
2. Faça login no SIAGE normalmente. Selecione o ano e a matrícula desejados.
3. Abra Diário > Visualizar Minhas Turmas. Limpe os filtros e feche eventuais janelas.
4. Abra EduQR Connect e clique em **Consultar todas as turmas**.
5. Mantenha a aba do SIAGE aberta, sem navegar manualmente enquanto a consulta estiver em andamento. Você pode fechar e reabrir o popup para acompanhar o progresso. Se o navegador encerrar o serviço, a consulta será marcada como incompleta.
6. Confira o resultado por turma. Cada turma concluída tem aulas e frequências paginadas e calendário anual com todos os dias e quatro períodos conferidos. A extensão para diante de mudanças de tela, filtros, controle desconhecido, divergência de contagem ou sessão expirada.
7. Na seção Horário, cadastre os dias e tempos efetivamente ministrados. Depois confira as possíveis pendências na seção Pendências, escolhendo o intervalo de datas. A extensão não lança aulas nem frequência.

**Validação:** a versão foi testada em páginas simuladas com 13 turmas, 170 registros de aula, 225 registros de frequência e 13 calendários. Esses números são dados de teste, não dados oficiais. A consulta geral precisa ser validada no SIAGE real. A versão anterior foi preservada. Nenhuma credencial, lista de estudantes ou registro oficial é enviado pelo novo fluxo. Os horários e planejamentos locais continuam disponíveis se a mesma instalação da extensão for atualizada, em vez de removida.

## Histórico anterior

# EduQR Connect 0.4.2 — integração assistida com SIAGE

Atualização da versão 0.4.1, desenvolvida a partir da estrutura visual e dos formulários observados em uma sessão autorizada do SIAGE em dezembro de 2026. A versão oficial do portal de 2027 ainda precisa ser validada.

## Instalação / atualização

1. Extraia o ZIP para a pasta da extensão **já instalada**, substituindo os arquivos da versão anterior (faça uma cópia da pasta antes). Não mova a pasta da extensão se quiser preservar seu ID no Chrome.
2. Abra `chrome://extensions`, localize EduQR Connect e clique em **Recarregar**. Se ainda não estiver instalada, ative o modo de desenvolvedor e escolha **Carregar sem compactação**, selecionando a pasta extraída que contém manifest.json.
3. Caso tenha instalado em outra pasta e o ID tenha mudado, atualize o ID da extensão no EduQR 2027.
4. Abra https://professor.see.pb.gov.br/auth e faça login você mesmo. A extensão não solicita nem armazena senhas.
5. Na lista de turmas, abra a extensão e clique em **Consultar todas as páginas**. A leitura manual de uma página também permanece disponível. Visite pelo menos uma vez os registros de cada turma para associar o identificador do diário à turma.

## Novidade 0.4.2 — consulta automática

O botão **Consultar todas as páginas** funciona nas listagens de turmas, registros de aulas e registros de frequência do SIAGE. Abra uma dessas telas, limpe os filtros, feche o calendário/diálogos e clique no botão. A extensão retorna à primeira página, percorre as páginas sequencialmente e apresenta a contagem consultada e uma barra de progresso. Mantenha o popup aberto durante a execução. É possível interromper a leitura pelo botão **Interromper consulta**. As páginas já verificadas permanecem disponíveis; o restante não é presumido.

- A consulta ocorre **somente na listagem aberta**. Para uma turma, execute uma consulta na lista de aulas e outra na lista de frequência; o calendário anual é consultado separadamente com Verificar página atual. Não há navegação automática entre turmas.
- A paginação usa apenas controles numéricos ou de avanço/retorno reconhecidos dentro do paginador da página, e somente após confirmar origem, rota, ano, contexto e página atual. Não clica em registrar, editar, atualizar, remover ou salvar.
- A nova cobertura de cada listagem de aulas/frequências substitui a cobertura temporária anterior a partir da primeira página. A extensão confere a mudança real do conjunto de dados entre páginas, a contagem total e a estabilidade das linhas; se a página não atualizar, os filtros mudarem, a sessão expirar, o total mudar, ou o usuário mudar de tela, interrompe a consulta. Registros com data/tempo não identificados são mostrados como não verificados. A consulta não é uma garantia de snapshot imutável do servidor.
- Limites defensivos: 100 páginas, 10.000 registros, 2 minutos de varredura e espera de até 10 segundos por transição. A aba deve permanecer aberta. Se a extensão for fechada, a consulta pode ser interrompida, e só os resultados já gravados localmente ficam disponíveis.
- Os testes simularam 13 turmas em 2 páginas, 38 aulas em 4 páginas e 81 frequências em 9 páginas, incluindo retorno de página intermediária à primeira, filtro ativo, cancelamento, link inadequado, paginação que não responde e alteração de total. O uso da paginação automática no SIAGE real ainda requer validação pelo professor.

## Correção 0.4.1

A validação no Chrome do professor demonstrou o formato brasileiro DD/MM/AAAA. A versão 0.4.0 assumia mês/dia em tabelas; esse comportamento poderia inverter datas ou rejeitar datas cujo dia fosse superior a 12. A nova versão detecta os dois formatos, bloqueia evidência contraditória, reinterpreta datas ambíguas após confirmação e destaca a última turma consultada, com contagem de datas válidas e períodos do calendário. A leitura temporária anterior é invalidada na atualização para impedir uso de datas invertidas; horários e planejamentos locais são preservados. Refaça a consulta nas páginas das turmas, aulas, frequência e calendário.

## Uso

- **Consulta:** lê somente os elementos visíveis das telas de turmas, aulas, frequência e calendário. Mostra a cobertura das páginas consultadas e indicadores de diagnóstico.
- **Horário:** cadastre o dia e o tempo de cada aula semanal; horários iguais na mesma turma não se repetem. A frequência é vinculada à data e ao tempo (1º a 9º ou Contraturno).
- **Pendências:** consulte o Calendário Escolar Anual de cada turma e use **Consultar todas as páginas** nas abas Registro de Aula e Frequência, sem filtros, em uma janela de até 30 minutos. A extensão compara as datas do horário real. Um registro de aula é analisado por data (pode abranger mais de um tempo); a frequência é analisada por data e tempo. Uma lista incompleta, filtrada, expirada ou com paginação não reconhecida não confirma ausência. Dias especiais e datas não verificadas são marcados para revisão. A presença de registro também é considerada mediante dados recentes.
- **Rascunho:** prepare conteúdo, modo de aula, período, observações e metodologia (Aula dialogada por padrão). Quando o calendário oficial está consultado e recente, o período é sugerido pela data. O planejamento local admite datas futuras; gerar o rascunho de lançamento exige data não futura. Pode abrir o planejamento salvo a partir de uma possível pendência.
- **Preenchimento assistido experimental:** abra manualmente o **novo** formulário de registro de aula no SIAGE, na turma, data e período correspondentes; gere o rascunho e escolha "Preencher novo formulário (experimental)". A extensão verifica rota, turma, ano, data, período e campos conhecidos. Não preenche formulário de edição, não sobrescreve conteúdo divergente, não envia o formulário e não clica em Salvar/Atualizar. Se o formulário de 2027 não for reconhecido ou algum campo não funcionar, copie o rascunho e complete manualmente. O professor deve conferir e salvar no portal, se desejar.
- **Frequência:** nesta versão é consultada e conciliada por tempo. O SIAGE exibiu todos os estudantes como presentes por padrão ao abrir uma nova frequência na amostra observada. Confira a presença real, ajuste faltas e salve manualmente. A extensão não lê nomes/identificadores de estudantes, nem marca presenças/faltas ou salva frequência.
- **Reiniciar consulta:** apaga a leitura temporária, preservando horários e planejamento locais. Exclua horários e planejamentos pelos botões da própria lista. Os dados de planejamento ficam neste perfil do navegador, sem sincronização em nuvem; não use um perfil compartilhado em computadores públicos.

## Mapeamento técnico confirmado no SIAGE 2026

- Diário: /diario
- Listagem: /diario/minhas-turmas/listagem-turmas (10 registros por página na sessão observada).
- Turma: /diario/minhas-turmas/listagem-turmas/turma/{id}
- Aulas: .../registro-aula
- Frequência: .../frequencia
- Registro de aula: Data, Período, Modo Aula/Avaliação, Tipo Plano de Ensino/Avulso, Objetos de Conhecimento, Metodologia, Observações.
- Seletores observados no formulário: #option-AULA, #option-AVALIACAO, #option-AVULSO, #option-PLANO_DE_ENSINO, #textarea-objetosConhecimento, #observacoes, app-autocomplete[name="metodologia"], app-autocomplete[name="periodo"].
- Calendário anual: tabela MÊS/DIAS com 31 colunas; marcador .presenca.presente sinaliza dia registrado. A cor branca foi observada em dias letivos comuns. Outros marcadores sem registro são tratados como especiais, sujeitos a revisão. O calendário mensal usa .calendario-dia.registrado.
- Tabela de registros de aula: Data, Período, Modo de Aula, Tipo de Aula, Ações. Tabela de frequência: Data, Período, Tempo, Presença, Responsável, Ações. As datas das tabelas dependem do formato apresentado pelo navegador: DD/MM/AAAA no Chrome em português do professor e M/D/YYYY no navegador integrado. A versão 0.4.1 identifica o formato por evidência inequívoca nas próprias datas, por tipo de tabela; datas ambíguas aguardam confirmação, e evidência conflitante invalida a cobertura afetada. Os campos de formulário seguem DD/MM/AAAA.
- Frequência: seletor #mutiselect-tempo, com 1º–9º Tempo e Contraturno; dia selecionado predefine o período. Os controles individuais de presença não são lidos nem modificados.
- Plano de Ensino e Unidade Temática também foram examinados. A versão 0.4.2 utiliza o modo Avulso, sem criação oficial de unidades ou planos.
- Observação: o formulário de aula foi mapeado em visualização e edição de um registro existente; o caminho de criação e seu comportamento real não foram testados por envio. O adaptador de preenchimento é propositalmente restritivo e exige condições de novo formulário.

## Ponte para o EduQR 2027

A origem autorizada continua `https://eduqr-escolar.github.io`. Os tipos anteriores `EDUQR_CONNECT_PING` e `EDUQR_CONNECT_DIAGNOSTIC` continuam disponíveis (validade do diagnóstico: 5 minutos).

Nova consulta opcional, para futura implementação na aplicação:
```js
chrome.runtime.sendMessage(extensionId, {
  type: "EDUQR_CONNECT_SIAGE_SUMMARY", from: "2027-02-01", to: "2027-02-28"
}, response => {
  // EDUQR_CONNECT_SIAGE_SUMMARY_RESULT
  // summary: { year, checkedAt, classes, scheduled, lessonPending,
  //            attendancePending, unverified } ou null
});
```

A ponte fornece somente contagens agregadas e indicadores booleanos; não retorna listas de turmas, conteúdos, nomes, identificadores de conta ou de estudantes. A interface publicada do EduQR 2027 não foi alterada. O indicador legado siageConnected continua false, pois a extensão não certifica autenticação perante o servidor.

## Segurança e limites

- Permissões preservadas: activeTab, scripting e storage; sem permissão ampla de sites.
- Consulta apenas após interação do professor e na origem oficial do SIAGE.
- Sem leitura de senha, cookies, tokens ou APIs internas, sem requisição direta ao servidor do SIAGE.
- Aulas/frequências consultadas ficam temporariamente na sessão local, com validade de conciliação de 30 minutos. O contexto da matrícula/ano é separado por um identificador local derivado do cabeçalho, não enviado ao EduQR. Horários e conteúdos planejados persistem no armazenamento local.
- Identificação de turma pelo nome/componente curricular quando o vínculo é inequívoco; se houver homônimos entre escolas, revise manualmente. O identificador da rota é associado à turma quando visitada.
- Não há lançamento automático de aulas, frequência ou notas. A preparação do novo formulário é experimental, e não constitui validação de sucesso do servidor.
- A presença de um registro de aula em uma data não comprova a quantidade de tempos ministrados. Nenhum alerta é prova de falta real ou de omissão oficial: revise o horário, eventos especiais e o diário.

## Testes de desenvolvimento

Foram testados lógica pura, scanner de DOM, consulta automática de páginas com DOM simulado, interface com armazenamento Chrome simulado, preenchimento de rascunho em formulário simulado e ponte agregada. Para reproduzir, com Node e jsdom disponíveis, execute `npm test`. Não é necessário Node ou npm para instalar a extensão. Os testes usam exclusivamente dados fictícios e não navegam ao SIAGE real.

A extensão não foi instalada no navegador do professor nem executada contra um formulário oficial real nesta versão; a homologação desse fluxo e da estrutura 2027 permanece necessária.
