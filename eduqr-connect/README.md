# SIAGE Pro Max 0.9.22 — Novo nome

A extensão anteriormente chamada SIAGEITE passa a se chamar SIAGE Pro Max. A logo, as funcionalidades, a versão e os identificadores internos são preservados.

Para atualizar a instalação local, substitua os arquivos na mesma pasta e clique em Recarregar em chrome://extensions. Reabra as telas da extensão.

No EduQR, permanece apenas o link oficial do SIAGE Professor e o aviso de lançamento em breve.

---

# SIAGEITE 0.9.22 — Todas as funcionalidades disponíveis

Após a confirmação dos testes pelo professor, Registro de aulas, Registro de frequências e Notas passam a aparecer como Disponível no menu e nas áreas da extensão, com indicadores verdes. O aviso de frequência em teste foi retirado da descrição, do cabeçalho da área e do rodapé do menu. O preenchimento de formulário mantido entre as ferramentas anteriores também deixa de exibir o rótulo experimental; sua conferência e seu salvamento continuam manuais.

Esta atualização altera apenas apresentação, textos e versão. Os arquivos JavaScript que executam aulas, frequências, notas, diagnósticos e senha salva permanecem iguais aos da 0.9.21 validada. Os avisos de erro e a confirmação de nova tentativa continuam disponíveis quando necessários. Aulas e frequências mantêm salvamento automático; notas mantêm conferência e salvamento manuais.

O download do EduQR foi atualizado para SIAGEITE-0.9.22.zip. Para instalar a atualização, substitua os arquivos na mesma pasta, recarregue em chrome://extensions e feche as telas antigas da extensão antes de reabri-las. Os dados e as configurações existentes são preservados.

---

# SIAGEITE 0.9.21 — Identidade e senha com janela de confirmação aberta

Corrige uma distinção na leitura de identidade durante a confirmação da frequência. Uma janela pode marcar o conteúdo de fundo com aria-hidden/inert, sem mudar a conta ou o ano do portal. A verificação antiga tratava esse cabeçalho como ausente e emitia A conta ou o ano letivo mudou antes de preencher a senha.

A identidade agora é lida no cabeçalho renderizado, exigindo um único valor inequívoco de ano/matrícula e a mesma assinatura local da conta. Após reconhecer a janela de senha, a conferência de data, período e tempos pode ler os campos de fundo sem interagir com eles. Ações continuam restritas aos controles visíveis e disponíveis da janela. As validações de rota, turma, conta, ano e valores planejados permanecem antes de Confirmar e são repetidas após o preenchimento da senha.

Um teste com fundo aria-hidden/inert reproduziu o aviso anterior e passou depois da correção. Foram verificadas duas frequências seguidas com senha, autorização de nova tentativa e bloqueios diante de mudança real de conta/ano/rota/data/período/tempos, inclusive mudança de conta durante o preenchimento da senha. O reteste no SIAGE real continua necessário. Aulas, notas, senha salva e marcação de presença não foram alteradas.

Para atualizar: substitua os arquivos na mesma pasta, recarregue em chrome://extensions e feche a tela antiga da extensão. Se ficou uma janela de senha pendente no SIAGE, feche-a e cancele o formulário para voltar à listagem de Frequência; depois reabra a extensão. Uma tentativa anterior sem confirmação continua exigindo a autorização no quadro da própria extensão após a conferência da listagem. O EduQR mantém o aviso de lançamento em breve.

---

# SIAGEITE 0.9.20 — Nova tentativa com confirmação na própria extensão

Substitui a janela nativa de confirmação de nova tentativa, que não apareceu no Chrome do professor, por um quadro visível na área Registro de frequências. O quadro Autorizar nova tentativa lista as datas e os tempos da tentativa anterior e oferece os botões Autorizar nova tentativa e Cancelar. A extensão rola até o quadro e mostra que está aguardando a decisão; não interpreta a ausência de uma janela do navegador como recusa.

Nenhum formulário é aberto ou reenviado enquanto a decisão está pendente. Cancelar, Interromper ou fechar a tela preserva o histórico sem confirmação. Depois da autorização explícita, uma nova leitura completa da turma continua obrigatória antes de enviar; tempos que já aparecerem na listagem são preservados. O histórico não é limpo automaticamente. A rotina de marcação dos tempos da 0.9.19 e as funções de aulas, notas e senha salva foram mantidas.

Testes de interface com formulário simulado verificam espera sem envios, cancelamento, interrupção, continuidade após autorização, ausência de chamadas a confirm() e prevenção de duplicação quando o registro aparece enquanto o professor confere a tela. O reteste no SIAGE real continua necessário.

Para atualizar, substitua os arquivos na mesma pasta, recarregue em chrome://extensions e feche a tela antiga da extensão. Abra a listagem de Frequência da turma, reabra a extensão e inicie. Se houver uma tentativa antiga sem confirmação, use o quadro da própria extensão após conferir os registros no SIAGE. O EduQR mantém o aviso de lançamento em breve.

---

# SIAGEITE 0.9.19 — Clique na caixa interna dos tempos do SIAGE real

Corrige o alvo do clique com base no diagnóstico de 80 elementos enviado pelo professor. O campo real é um p-multiselect, com opções dentro de p-multiselectitem > li.ui-multiselect-item e caixas div.ui-chkbox-box. As opções não possuem checkbox nativo nem estado ARIA de seleção.

A versão anterior podia subir do li até o envoltório p-multiselectitem ao procurar o controle, e clicar nesse envoltório não marcava a caixa. Agora a busca mantém o limite da opção e clica diretamente em sua única caixa ui-chkbox-box. A leitura continua conferindo os tempos explicitamente exibidos no campo antes de salvar. O fechamento da lista utiliza ui-multiselect-close, identificado no mesmo diagnóstico.

O teste com a estrutura observada reproduziu a falha anterior antes da correção e passou depois do ajuste. Foram testados um tempo, vários tempos, repetição sem desmarcar os existentes, caixa duplicada, clique sem efeito e duas frequências seguidas com salvamento, senha e conferência da listagem. Presenças, aulas, notas e o componente de senha salva foram preservados. A correção ainda precisa do reteste no SIAGE real.

Para atualizar, substitua os arquivos na mesma pasta, clique em Recarregar em chrome://extensions e feche a tela antiga da extensão. No SIAGE, cancele o formulário de teste pendente para voltar à listagem de Frequência; reabra a extensão e teste uma data pendente com 1º e 2º tempos. O botão de diagnóstico continua disponível. O EduQR mantém o aviso de lançamento em breve.

---

# SIAGEITE 0.9.18 — Diagnóstico do campo Tempo sem DevTools

Adiciona na área Registro de frequências a opção Ajuda com os tempos → Copiar diagnóstico dos tempos. Use com o novo formulário de frequência já aberto no SIAGE e com a lista Tempo aberta. O botão funciona mesmo quando a extensão não identifica uma listagem, pois essa etapa de suporte lê exclusivamente o seletor de tempos do formulário.

A coleta é iniciada apenas pelo clique do professor. A estrutura é limitada a 240 elementos do campo mutiselect-tempo, incluindo tipos, classes, relações de rótulos, visibilidade e estados de seleção. Valores de campos, senhas, scripts, tabelas de estudantes e textos estranhos às opções de tempos são excluídos. Não há cliques nem alteração de controles no SIAGE. O resultado é copiado para o professor colar na conversa; caso a área de transferência seja recusada, o texto fica selecionado na extensão para copiar com Ctrl+C.

**A marcação automática dos tempos ainda está em investigação.** A 0.9.18 facilita obter a estrutura real do controle, após as capturas e os testes da 0.9.17 mostrarem que o clique não marcou caixas. Esta versão não declara corrigida essa falha. O registro de aulas, as notas, a senha salva e as seleções locais foram preservados.

Atualize os arquivos na mesma pasta, recarregue em chrome://extensions e reabra a tela da extensão a partir da aba do SIAGE. Para esta coleta, mantenha o formulário atual aberto e use apenas o botão de diagnóstico. O EduQR continua com o aviso de lançamento em breve.

---

# SIAGEITE 0.9.17 — Caixas dos tempos e conferência inicial

Corrige a leitura dos tempos personalizados na frequência. Além de checkboxes nativos, aceita estados ARIA nos elementos internos e rótulos separados do componente. Quando uma opção não expõe esses estados, utiliza a seleção explícita apresentada no campo Tempo, conforme as capturas do professor. Cada clique continua sendo conferido e a seleção final deve corresponder aos tempos planejados. A extensão não trata um clique ignorado como seleção nem altera presenças.

Foi removida uma consulta completa redundante antes do primeiro Registrar Frequência. Uma consulta completa continua ocorrendo antes de qualquer envio, para preservar os tempos existentes. A interface agora mostra o avanço por página durante essa conferência. Tentativas anteriores sem confirmação mantêm a conferência e a autorização específica já existentes.

Testes simulam opções sem checkbox nativo, estado ARIA em campos internos, rótulos ao lado de componentes, clique sem efeito, seleção de dois tempos, confirmação por senha e repetição sem duplicar. O teste de duas páginas confirma uma única passagem completa antes do primeiro clique. O comportamento no SIAGE real ainda requer reteste pelo professor.

Para atualizar: substitua os arquivos na mesma pasta, recarregue em chrome://extensions e feche a tela antiga da extensão. No SIAGE, cancele o formulário pendente para voltar à listagem de Frequência; depois reabra a extensão. As datas e os tempos salvos permanecem disponíveis. O EduQR continua com o aviso de lançamento em breve.

---

# SIAGEITE 0.9.16 — Seleção de data da frequência pelo calendário

Corrige a etapa que interrompeu o primeiro teste real com a mensagem de que o SIAGE não manteve a data preenchida. A extensão passa a priorizar a seleção no calendário do portal mesmo quando o campo Data parece editável. Isso permite que o componente da página atualize seu estado interno e preencha o Período automaticamente.

A seleção aguarda o calendário carregar, lê mês/ano tanto em texto quanto em seletores e espera a data e o período ficarem estáveis. Um campo temporariamente vazio durante a atualização não causa mais interrupção imediata. Uma data divergente ou não confirmada continua bloqueando o salvamento.

Testes simulam um campo editável que descarta digitação direta, seleção pelo calendário com atualização atrasada, navegação entre meses, cabeçalhos com seletores de mês/ano e continuidade de duas frequências com senha e verificação. O novo comportamento ainda requer reteste no SIAGE real.

Para repetir o teste: atualize os arquivos na mesma pasta, recarregue a extensão em chrome://extensions, feche a tela antiga da extensão e, no SIAGE, cancele o formulário pendente para voltar à listagem de Frequência. Depois reabra a área de frequências da extensão. Os dias e tempos salvos são preservados.

---

# SIAGEITE 0.9.15 — Registro automático de frequência (em teste)

Fluxo desenvolvido a partir das capturas do SIAGE fornecidas pelo professor: abra uma turma, entre em Frequência e abra a área Registro de frequências da extensão. Confira a turma reconhecida, selecione as datas e os tempos de 1º a 9º, informe a senha individual e clique em Registrar frequências uma única vez.

- A extensão abre Registrar Frequência, preenche a data e aguarda o Período automático do SIAGE. Não altera o bimestre manualmente.
- Seleciona um ou mais tempos, preservando as marcações de presença que o SIAGE já apresenta. Nenhum controle de estudante é alterado. O padrão do portal observado é todos presentes; as faltas reais são ajustadas manualmente pelo professor.
- Clica em Salvar, preenche a senha e confirma. O componente existente de senha salva e sua criptografia foram preservados e compartilhados com o registro de aulas.
- Aguarda a listagem e confirma a data e todos os tempos antes de avançar automaticamente à próxima data. A mensagem de sucesso, sozinha, não comprova o registro.
- Consulta todas as páginas sem filtros. Tempos existentes são preservados; em uma data com parte dos tempos registrada, envia somente os tempos faltantes.
- Grava o estado da tentativa antes de Salvar. Dúvidas de confirmação interrompem a execução e não geram reenvio automático. Uma nova tentativa exige consulta completa e autorização explícita do professor.
- Interromper bloqueia novos envios e apaga a senha em memória. Um salvamento já iniciado continua sendo apenas conferido; após interrupção não há novo envio de senha.
- O bloqueio entre janelas é compartilhado com aulas. Aulas e notas mantêm seus fluxos anteriores.
- O formato de leitura inicial é DD/MM/AAAA, conforme as capturas. Em Opções de leitura, é possível escolher MM/DD/AAAA ou detecção automática. Evidência incompatível interrompe a leitura. Até 100 datas por execução; datas futuras ficam para revisão.

**Validação:** testes automatizados em DOM simulado, incluindo duas datas seguidas, vários tempos, período automático, senha, atualização tardia da listagem, repetição sem duplicação, presença preservada, falhas e cancelamento. O registro automático de frequência ainda requer o primeiro teste no SIAGE real pelo professor; as capturas validam a sequência visual, não toda a estrutura interna de cada controle. Se um controle não for reconhecido, a execução para com uma mensagem sem inventar outra ação.

Para atualizar a instalação de teste, extraia o pacote na mesma pasta já instalada, clique em Recarregar em chrome://extensions e reabra as telas da extensão. No EduQR, permanece o aviso SIAGEITE será lançado em breve e o download público continua oculto.

---

# SIAGEITE 0.9.14 — Calendário de frequência por turma

Na área Registro de frequências, abra a turma e a listagem de Frequência no SIAGE e clique em Atualizar turma. A extensão reconhece somente a turma aberta, sem consultar todas as turmas.

- Marque os tempos de 1º a 9º e selecione os dias no calendário mensal. A seleção permanece ao trocar de mês.
- Cada data tem suas próprias caixas de tempos e pode ser ajustada ou removida individualmente. O botão Aplicar tempos permite usar a seleção atual em todas as datas já marcadas.
- A opção de colar as colunas Data e Tempos aceita o cabeçalho do Excel e reúne tempos de datas repetidas. Apenas datas usam os tempos escolhidos acima.
- Os rascunhos ficam salvos localmente, separados por conta, ano letivo e turma. Nenhuma lista de estudantes é armazenada.
- Presença padrão prevista: todos presentes, com ajuste manual das faltas reais pelo professor.

**Etapa de preparação:** esta versão organiza datas e tempos. Ainda não abre formulários, marca presenças, salva frequências nem confirma senhas no SIAGE. A automação depende da conferência dos controles reais do formulário com o professor. Aulas, notas e a senha salva existente foram preservadas.

No EduQR, permanece o aviso de lançamento em breve e o download público segue oculto. O pacote 0.9.14 é para continuidade dos testes. Para atualizar a instalação de teste, substitua os arquivos na mesma pasta, recarregue em chrome://extensions e reabra a extensão.

---

# SIAGEITE 0.9.13 — Ícone com fundo transparente

Removido o fundo branco da arte original do ícone, mantendo as quatro cores e o desenho. PNGs com canal alfa utilizados pelo Chrome, pelas telas da extensão, pelo atalho do EduQR e pelo cartão na aba SIAGE. O cabeçalho da extensão também deixou de aplicar fundo branco ao ícone.

Atualize os arquivos na mesma pasta e recarregue em chrome://extensions. No EduQR, clique em Atualizar app.

---

# SIAGEITE 0.9.12 — Novo ícone

Ícone substituído pela nova imagem enviada pelo professor, tanto no Chrome e nas telas da extensão quanto no aplicativo EduQR 2027. Nenhuma alteração nas funções de aulas e notas.

Para atualizar, extraia na mesma pasta instalada, recarregue em chrome://extensions e reabra a extensão. No aplicativo, use Atualizar app.

---

# SIAGEITE 0.9.11 — Nome e ícone atualizados

A extensão passa a se chamar SIAGEITE e utiliza o ícone enviado pelo professor no menu do Chrome, na listagem de extensões e nas telas internas. O download e as referências no aplicativo EduQR 2027 foram atualizados.

Para preservar a instalação e as preferências, extraia os arquivos na mesma pasta já instalada e clique em Recarregar em chrome://extensions. O novo nome aparece após recarregar e reabrir a extensão.

As funções e os dados existentes permanecem compatíveis, incluindo registro de aulas, colagem das notas do Excel do EduQR e senha opcional já salva no perfil.

---

# SIAGEITE 0.9.10 — Colagem direta do Excel do EduQR

Na exportação de um bimestre do EduQR, copie a tabela inteira do Excel, incluindo o cabeçalho Estudante e as colunas Avaliação, Recuperação e Média. Cole em Notas na extensão e clique em Conferir estudantes, depois em Preencher notas. Confira e salve manualmente no SIAGE, na mesma turma e período da planilha.

Avaliação 1 a 3 corresponde a Nota 1 a 3. Recuperação 1 a 3 mantém a coluna correspondente. A coluna Média é ignorada e nunca é usada como recuperação global. Rec. global só é preenchida quando houver uma coluna específica com esse cabeçalho. Os cabeçalhos manuais Nota 1 a 3 continuam aceitos. A exportação anual não corresponde a essa tela e é recusada com uma orientação para usar um bimestre.

Validação com tabelas geradas pelo código real do exportador do EduQR (duas e três avaliações), notas zero, campos vazios e recuperação; testes de preenchimento e proteções existentes preservados.

---

# SIAGEITE 0.9.9 — Preenchimento de notas por nome

Abra a tela de edição das notas da turma e do período no SIAGE. Pelo ícone da extensão, abra Notas. Cole a tabela e clique em Conferir estudantes; revise os resultados e clique em Preencher notas. Confira, salve e confirme manualmente no SIAGE.

Colunas sem cabeçalho: Estudante, Nota 1, Rec. 1, Nota 2, Rec. 2, Nota 3, Rec. 3 e Rec. global. Com cabeçalho, podem ser usadas apenas as colunas desejadas. Aceita tabulação ou ponto e vírgula, notas de 0 a 10 e uma casa decimal. Vazios preservam valores; zero preenche. A média não é alterada.

A correspondência é pelo nome completo, sem considerar acentos, maiúsculas e espaços repetidos. Nomes repetidos ou ausentes exigem revisão. Notas diferentes existentes são preservadas por padrão; marque a opção de substituição e confira novamente para alterá-las. Troca de turma/período e alterações nas notas após a conferência bloqueiam o preenchimento.

Os dados colados e os nomes lidos ficam somente na memória da tela aberta da extensão. Não são gravados no armazenamento nem enviados ao EduQR. A extensão não salva notas, não solicita senha de notas e não aciona confirmação.

Validação automatizada em estruturas simuladas de tabela e blocos. A leitura do formulário real do SIAGE ainda precisa do teste pelo professor. Se a estrutura não for reconhecida, a extensão interrompe sem modificar campos.

---

# SIAGEITE 0.9.8 — Espaços de aulas, frequências e notas

- Registro de aulas: fluxo automático já disponível.
- Registro de frequências: tela própria, identificada como Em breve.
- Notas: tela própria, identificada como Em breve.
- Menu no ícone da extensão e navegação entre as três áreas.
- A troca de área é bloqueada durante um registro de aulas em andamento.

Para atualizar, extraia o pacote na mesma pasta instalada, clique em Recarregar em chrome://extensions e reabra a extensão. As duas novas áreas ainda não registram frequências ou notas no SIAGE.

---

# SIAGEITE 0.9.7 — Conferência após fechar a confirmação

A captura da extensão mostrou que a paginação foi bloqueada por uma janela após salvar; a captura seguinte do SIAGE já mostrava a lista normal. Esta atualização trata a transição sem considerar o salvamento falho imediatamente.

A conferência espera enquanto houver diálogo ativo. Se o diálogo aparecer entre a leitura da tela e a tentativa de consultar outra página, apenas esse erro transitório de janela aberta é aguardado e a leitura é repetida dentro do limite de confirmação. Nenhum clique em Salvar ou na senha é repetido.

As verificações de janela agora distinguem os diálogos visíveis de estruturas que o portal mantém com hidden/aria-hidden, opacidade zero ou modal Bootstrap sem show. Janelas efetivamente abertas continuam bloqueando paginação e abertura de novo registro. A extensão não fecha automaticamente uma mensagem desconhecida.

Depois de observar a data registrada, o lote avança para a próxima aula. As datas já registradas são ignoradas. Atualize na mesma pasta, recarregue e reabra a extensão com a lista da turma aberta. Para repetir o bloco 01/12 e 08/12, confira primeiro se 01/12 já consta e 08/12 continua pendente; o primeiro será ignorado se confirmado na lista.

A correção passou por testes simulados de diálogos que fecham durante a consulta, estruturas de modal invisíveis mantidas na página, duas aulas em sequência, confirmação por senha e reconhecimento de registros existentes. Falta validar a continuidade no SIAGE real.

---

# SIAGEITE 0.9.6 — Continuidade entre aulas do lote

Mantém a execução ativa depois da primeira aula, aguardando a atualização da lista do SIAGE antes de avançar. Uma primeira leitura sem a nova data não encerra mais a confirmação: a extensão continua conferindo até observar o registro, sem repetir o salvamento nem a senha daquela aula.

O próximo registro aguarda a lista e os controles ficarem disponíveis. Se o portal já mantiver aberta a janela reconhecida de mês e dia, a extensão usa essa janela para escolher a próxima data, sem tentar abrir outra. A senha permanece na memória durante todo o lote e cada aula recebe sua própria confirmação. O andamento mostra quantas datas ainda restam; o botão Registrar aulas permanece desabilitado enquanto o lote está ativo.

Se o registro não aparecer dentro da espera ou o portal mudar de conta/turma, a execução para e conserva a data sem confirmação. Não há reenvio automático. O botão Interromper permanece disponível.

Validação: cenário simulado com lista que inicialmente retorna sem o registro recém-salvo, controle de nova aula temporariamente indisponível e duas datas concluídas em uma única chamada do botão da extensão. A continuidade no SIAGE real ainda deve ser validada. As datas 02/12 e 09/12 já concluídas no teste anterior serão reconhecidas como existentes; use outras datas realmente pendentes para testar novos lançamentos.

Atualize na mesma pasta, recarregue e reabra a extensão. Cole todas as datas pendentes em um único bloco, confira e clique uma vez em Registrar aulas. Aguarde com as duas abas abertas.

---

# SIAGEITE 0.9.5 — Confirmação individual de senha

Reconhece a confirmação personalizada mostrada no SIAGE: **Atenção! Faz-se necessária a confirmação da sua senha para concluir o lançamento do registro!**, campo **Digite a senha** e botão **Confirmar**. A versão anterior dependia de um container com papel de diálogo ou de formulário; esta também identifica o cartão pelo contexto específico da mensagem.

A senha é preenchida somente no formulário novo da turma, com conta e ano conferidos e um único campo identificado. Os eventos de edição são disparados e a extensão aguarda o botão Confirmar ficar habilitado antes do clique. Não preenche login nem repete a confirmação automaticamente quando o portal não confirma o resultado. A confirmação só é considerada concluída após releitura da data na lista.

Para uma tentativa anterior sem confirmação, após consultar a lista completa e não encontrar a data, a tela solicita autorização explícita para tentar de novo. Feche o formulário e qualquer janela de senha pendente e confira a ausência do registro antes de autorizar. Depois da autorização, a lista é consultada novamente antes da liberação. Não há reenvio automático de tentativa incerta.

Atualize na mesma pasta e recarregue. Feche a confirmação aberta, retorne à lista de aulas e reabra a tela da extensão. Confira se a data continua sem registro antes de repetir. A opção de salvar senha localmente continua disponível.

Testes simulados cobrem o cartão de senha sem role dialog, o botão inicialmente desabilitado que habilita após digitar, a preservação do sigilo, dois registros completos e a recusa/autorização explícita de repetição. A confirmação no SIAGE real ainda precisa de validação.

---

# SIAGEITE 0.9.4 — Metodologia e senha opcional

## Correção da metodologia

O HTML de referência do SIAGE mostra que as metodologias escolhidas ficam em **app-list-box[name="metodologiaData"]**, numa linha separada do autocomplete. As versões anteriores procuravam somente dentro do campo de busca. Esta atualização confere a lista efetivamente selecionada, incluindo os itens com botão de remover, e aguarda sua atualização antes de prosseguir. A mesma verificação é usada antes de Salvar. Uma opção apenas visível no menu não é considerada selecionada.

Os passos seguintes continuam sendo Salvar, preencher a senha na confirmação reconhecida e confirmar o registro pela listagem. A correção não presume que houve salvamento pelo preenchimento da metodologia.

## Salvar senha neste Chrome

A tela inclui **Salvar senha neste Chrome**, desmarcada por padrão, e **Apagar senha salva**. Com a opção marcada, ao iniciar um registro na turma/conta conferida, a extensão salva a senha criptografada no perfil local e a recupera quando a tela for aberta ou a turma atualizada. Sem a opção, a senha vale apenas para a execução.

O armazenamento usa Web Crypto AES-GCM, IV aleatório por gravação e uma chave não exportável guardada no IndexedDB da origem da extensão. O ciphertext é separado pelo contexto local do professor e ano; o armazenamento é restrito a contextos confiáveis da extensão. Não usa sincronização, site EduQR, serviços externos ou os backups de planejamento. Desmarcar a opção remove a senha salva daquele contexto; o botão de apagar também limpa o campo. A senha não integra o histórico de aulas nem as mensagens de resultados.

A criptografia é uma proteção de armazenamento local: o próprio perfil precisa conseguir recuperar a senha para confirmar registros automaticamente. Utilize a opção somente no seu perfil pessoal do Chrome. Remover a extensão ou limpar os dados do perfil elimina o acesso à senha salva.

## Validação

Testes verificam o item de metodologia em lista separada com botão de remover, a rejeição de uma opção ainda não selecionada e o fluxo completo com dois registros, senha e releitura. Os testes de credenciais usam Web Crypto real para gravação/recuperação, nova inicialização, separação por professor, chave não exportável, remoção, atualizações simultâneas e armazenamento sem senha em texto aberto.

Falta validar no SIAGE real os passos de salvar e confirmar a senha após esta correção. Atualize na mesma pasta, recarregue a extensão, feche a tela antiga e volte à lista de aulas da turma antes de repetir o teste de uma data pendente.

---

# SIAGEITE 0.9.3 — Confirmar a data com Registrar

Inclui o passo visível na captura do SIAGE: depois de selecionar o dia no calendário mensal, clicar em **Registrar** nessa janela para abrir o formulário da aula.

A automação aguarda o botão ficar disponível, confere o mês e o dia, rejeita seleção divergente ou controles ambíguos, e clica somente no Registrar da janela reconhecida da turma. Esse botão abre o formulário; o salvamento oficial ocorre depois do preenchimento, com a confirmação por senha já implementada. A variante que abre diretamente o formulário ao clicar no dia continua aceita.

Testes simulados incluem seleção do dia, habilitação do Registrar, dois cliques de abertura de formulário em sequência, preenchimento, confirmação por senha e releitura sem duplicidade. A próxima validação no portal real deve começar com uma única aula pendente.

Atualize na mesma pasta e recarregue a extensão. Feche a tela antiga da extensão e a janela de calendário que ficou aberta no SIAGE antes de repetir.

---

# SIAGEITE 0.9.2 — Seletor personalizado de mês

Corrige o bloqueio "O seletor de mês não foi identificado" quando a janela usa um componente personalizado em vez de select nativo.

Se o título do calendário já indica o mês planejado de forma inequívoca, a extensão usa o dia sem abrir o seletor. Quando precisa mudar o mês, aceita select nativo ou um único componente de seleção reconhecido (app-autocomplete, p-dropdown, combobox), escolhe a opção pelo nome e aguarda o título do calendário confirmar a mudança. Não presume o mês por índice nem clica no dia enquanto o calendário estiver em outro mês.

Testes simulados cobrem mudança de mês em componente personalizado, mês já exibido sem tocar no seletor, controles ambíguos e o ciclo de dois registros com senha e confirmação na lista. A estrutura efetiva do seletor do professor ainda precisa ser confirmada no SIAGE real.

Atualize na mesma pasta e recarregue a extensão. Feche a tela antiga da extensão e a janela de seleção de data que ficou aberta no SIAGE; deixe a lista de aulas da turma aberta e repita o teste de uma única data pendente.

---

# SIAGEITE 0.9.1 — Calendário antes do formulário

Corrige a espera pelo formulário quando o SIAGE abre a janela **Selecione um mês e uma data para o registro de aula**. O scanner reconhece essa etapa sobre a listagem; a automação escolhe o mês pelo nome, aguarda a exibição desse mês e clica no dia planejado. Datas marcadas como registradas ou indisponíveis são bloqueadas. Conta, ano e turma continuam sendo conferidos.

Depois da seleção, a automação aguarda o formulário e confere a data já preenchida pelo portal, aceitando o campo desabilitado quando seu valor corresponde exatamente à data planejada. A abertura direta do formulário, disponível nos testes anteriores, continua compatível.

A correção foi validada em simulação com a janela intermediária, mudança de mês, duas aulas, confirmação por senha e releitura dos registros. A seleção no SIAGE real ainda deve ser validada. A captura do professor confirmou a janela e a data 16 em branco; não comprovou nenhum salvamento nessa tentativa.

Para repetir: atualize na mesma pasta, recarregue a extensão, feche a tela antiga da extensão e feche o calendário mensal aberto no SIAGE. Deixe a lista da turma aberta e inicie novamente com uma única data pendente. A extensão abrirá o calendário e escolherá o dia.

---

# SIAGEITE 0.9.0 — Registro simples por turma

## Fluxo principal

1. No SIAGE, abra a turma e a aba **Registro de Aula**, na listagem sem filtros.
2. Abra a extensão e clique em **Registrar aulas**. A tela identifica a turma aberta automaticamente.
3. Cole **Data e Conteúdo**, com ou sem cabeçalho, ou a faixa DATA até OBSERVAÇÕES da planilha anterior. Clique em **Conferir aulas**.
4. Informe a senha individual do professor no campo da extensão e clique em **Registrar aulas**. Esse clique autoriza o registro das datas coladas, com os conteúdos exibidos.
5. Aguarde com as duas abas abertas, sem navegar no SIAGE. A extensão consulta o calendário e a lista apenas da turma aberta, ignora datas existentes, abre o formulário, seleciona data e período, preenche os campos, salva e trata a confirmação por senha.
6. Veja o resultado por data. Para a próxima turma, abra-a no portal e clique em **Atualizar turma**. Ao mudar de turma, as linhas da tela são limpas para evitar reutilização acidental dos conteúdos.

O modelo de interação segue o fluxo solicitado pelo professor: turma aberta, colagem, senha e registro. A implementação é própria; não contém código de outra extensão.

## Simplificações

- Sem consulta geral, seleção manual de turma, associação de planilha, intervalo de datas ou escolha de aba no fluxo principal.
- Com duas colunas, os padrões são Aula, Avulso, Aula dialogada e observações vazias. O período vem do calendário oficial da turma. O formato anterior da planilha continua aceito.
- A lista inteira é consultada uma vez no começo. Após cada salvamento, a extensão procura a data no resultado visível; só percorre as páginas novamente se necessário. As datas confirmadas atualizam o conjunto local da execução.
- O botão de criação aceita nomes de navegação como Registrar, Cadastrar e Novo registro, incluindo botões sem type explícito e controles dentro do formulário da listagem. Controles duplicados, de outras rotas e de linhas da tabela são rejeitados.
- O seletor de data aceita o campo editável e o calendário PrimeNG com campo desabilitado, selecionando o mês e o dia pelos controles visíveis.

## Senha e confirmação

A senha fica somente na memória da execução. O campo da extensão é limpo ao iniciar; a referência em memória é apagada ao encerrar, interromper ou fechar a tela. Não é gravada em storage, planejamento, histórico, mensagens de resultado ou arquivos.

A senha só é preenchida no SIAGE oficial, no formulário novo da turma, com ano e contexto conferidos, diante de um único campo de senha em uma confirmação identificada por texto de senha e um único botão de confirmar/salvar/registrar/assinar. Não preenche login. Há no máximo uma tentativa de confirmação por aula; se o portal não confirmar o registro, não repete senha nem salvamento automaticamente.

Permanece o histórico local anterior ao clique em Salvar. Tentativas sem confirmação são bloqueadas até que o registro seja reconhecido no portal. A extensão não edita aulas existentes, não registra frequência nem notas. Até 100 datas distintas por execução; datas futuras, calendários ambíguos e conteúdos inválidos exigem revisão. Mantenha o SIAGE sem outras operações durante a execução.

## Validação e limites

Os testes simulam a interface simples completa, incluindo identificação da turma, calendário da turma, colagem em duas colunas, botão Cadastrar em formulário, dois registros com confirmação por senha individual, releitura, preservação do sigilo da senha e repetição sem duplicatas. Também verificam o calendário com campo desabilitado e as proteções de contexto/controles ambíguos.

A etapa de senha e os novos controles ainda precisam ser validados no SIAGE real. As análises anteriores recuperadas confirmam o botão Salvar (btn-submit), os componentes do formulário e o modelo de interação; não continham a estrutura exata do diálogo de senha. O adaptador desta versão reconhece o diálogo pelos controles visíveis e para caso a estrutura não seja inequívoca.

O fluxo anterior permanece nos arquivos para preservar compatibilidade e dados, mas o botão principal abre a tela simples. O EduQR principal permanece na versão 7.2 e a aba SIAGE do aplicativo continua em construção.

---

# SIAGEITE 0.8.0 — Registro sequencial de aulas

## Uso

1. Atualize os arquivos na mesma pasta da extensão, recarregue em chrome://extensions, feche a tela antiga de planejamento e reabra pela extensão.
2. Consulte as turmas e aulas para atualizar o calendário e os vínculos. Importe/cole o planejamento, selecione a turma e revise os conteúdos da tabela.
3. No SIAGE, abra a lista de registros de aula dessa turma, sem filtros. Na extensão, escolha o intervalo e marque a autorização de salvamento.
4. Clique em **Registrar aulas pendentes desta turma**. Mantenha a página da extensão aberta e não navegue no SIAGE durante a execução.
5. A extensão percorre todas as páginas antes de cada data, pula registros existentes, confere o calendário e os dados, abre um formulário novo pelo controle disponível no portal, seleciona data/período, preenche e salva. Após o retorno à lista, lê os registros novamente para confirmar a data antes de avançar.
6. Confira os resultados por data. O botão **Interromper registros** impede novas aulas; um envio já iniciado ainda será conferido. O botão **Conferir registros após salvar** está visível no início da tela.

## Limites

- Até 100 datas distintas da turma selecionada por execução. Não há execução agendada nem em segundo plano com esta tela fechada. Uma turma por vez; o vínculo, ano e conta são conferidos durante o fluxo.
- Não registra datas futuras, calendário sem período confirmado, conteúdo inválido, erros de leitura ou marcações que exigem revisão. Não altera aulas já existentes nem registra frequência ou notas.
- Um marcador local é salvo antes do clique em Salvar. Falha/fechamento após esse ponto deixa a data sem confirmação. Em nova execução, uma leitura positiva reconhece o registro; se ainda não houver confirmação, o sistema interrompe sem reenviar. Confira essa data no portal e, se necessário, conclua manualmente antes de continuar.
- Há exclusão entre duas execuções automáticas em janelas da extensão pelo Web Locks do Chrome. A consulta geral usa o mesmo bloqueio para não navegar durante os registros; mantenha o portal sem outras operações durante os registros.
- Controles desconhecidos, data bloqueada para digitação, metodologia não identificada, sessão expirada, mudança de turma/ano e salvamento sem retorno confirmado interrompem a execução. Nunca se presume sucesso pelo clique.
- A seleção automática da data aceita o campo de data editável e o seletor nativo de período. Se o SIAGE exigir exclusivamente um calendário de data somente leitura, essa variante precisa de mapeamento antes de automatizar.

## Validação

Testes simulados cobrem a sequência completa de duas novas aulas com uma existente, scanner real de DOM, preenchimento, clique em Salvar, releitura, atualização da tabela, repetição sem duplicidade, revisão prévia, bloqueio entre janelas, interrupção, falhas de armazenamento e tentativas sem confirmação preservadas após reinício. A automação completa ainda não foi testada no SIAGE real. Faça a primeira validação com uma única aula realmente ministrada e pendente. O preenchimento assistido 0.7.4 já havia sido validado pelo professor; isso não valida o novo salvamento automático.

O EduQR principal continua na versão 7.2. A versão 0.8.0 identifica somente a extensão.

---

# SIAGEITE 0.7.4 — Identificação do formulário novo

Corrige a mensagem de turma incorreta quando o novo formulário não mostra o cabeçalho da turma. A identificação usa o ID da turma na rota do portal, comparado ao diário consultado. Ano, conta, turma, data e período continuam sendo conferidos.

O formulário de criação também é reconhecido quando começa com Plano de Ensino e ainda não mostra o campo de conteúdo. O preenchimento seleciona Avulso, aguarda os campos e preserva texto divergente. Seletores nativos de período e metodologia passam a ser aceitos quando identificados de forma inequívoca; os seletores anteriores continuam disponíveis. O professor revisa e salva no próprio SIAGE.

Atualize na mesma pasta, recarregue em chrome://extensions e feche a tela antiga de planejamento. Reabra pela extensão, consulte os registros da turma e revise a data novamente. A tentativa anterior pode exigir uma consulta nova antes de repetir. Validação feita em testes simulados; o teste no SIAGE real continua pendente.

---

# SIAGEITE 0.7.3 — Reconhecimento de aulas já registradas

A conferência reconhece uma aula pela turma, ano e data, mesmo quando o conteúdo, modo ou quantidade na planilha são diferentes. O conteúdo oficial é preservado.

Correção: uma aula encontrada em uma listagem filtrada também comprova que a data está registrada. Esse resultado bloqueia a preparação de outra aula na mesma data, sem contar como consulta completa nem comprovar ausência em outras datas. A confirmação expira em 30 minutos; uma nova consulta sem filtros substitui a evidência anterior. Conflitos no formato de data invalidam a confirmação.

Atualize os arquivos na mesma pasta da extensão e clique em **Recarregar** em `chrome://extensions`. No SIAGE, faça uma nova consulta e confira a data. A versão foi validada em testes simulados; a correção ainda precisa ser conferida no portal real. O número 0.7.3 é da extensão; a aplicação EduQR mantém sua versão 7.2.

---

# SIAGEITE 0.7.2 — Colar dados e revisar a próxima aula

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

# SIAGEITE 0.6.0 — Integração da consulta com o EduQR 2027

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

# SIAGEITE 0.5.1 — Continuidade e revisão de registros

A versão 0.5.1 preserva a consulta geral da 0.5.0 e diferencia duas situações:
- Consulta interrompida quando a navegação, o escopo, a paginação ou a sessão deixa de ser confiável.
- Consulta percorrida com ressalvas quando a lista inteira foi lida, mas uma ou mais datas, tempos ou calendários não foram validados.

Uma turma com dados a revisar não impede a consulta das demais quando a navegação está confirmada. O painel exibe quantas turmas foram percorridas, quantas estão completas, e os registros validados. Em Resultado por turma, localize página e linha das exceções. São mostrados até oito exemplos por lista, sem informações de estudantes nem nomes dos responsáveis.

Frequências que listam vários tempos de forma explícita (por exemplo, "2º Tempo, 3º Tempo") continuam contando como um único registro do SIAGE, mas podem comprovar cada tempo indicado. Um formato desconhecido não será presumido válido, e uma cobertura incompleta não comprova ausência de frequência.

**Teste:** simulação com 13 turmas, exceção na décima e consulta segura das três restantes. O SIAGE real ainda deve ser validado; a captura da versão 0.5.0 não permite identificar o conteúdo exato do campo que falhou. Não há envio oficial.

Atualize na mesma pasta da extensão e recarregue-a em chrome://extensions. Abra a listagem de turmas sem filtros e selecione Consultar todas as turmas.

---

# SIAGEITE 0.5.0 — Consulta geral (experimental)

## Como usar a nova versão
1. Extraia o ZIP em uma pasta local e abra `chrome://extensions` com o modo de desenvolvedor ativado. Carregue a pasta descompactada (ou atualize os arquivos da pasta existente e clique em Recarregar).
2. Faça login no SIAGE normalmente. Selecione o ano e a matrícula desejados.
3. Abra Diário > Visualizar Minhas Turmas. Limpe os filtros e feche eventuais janelas.
4. Abra SIAGEITE e clique em **Consultar todas as turmas**.
5. Mantenha a aba do SIAGE aberta, sem navegar manualmente enquanto a consulta estiver em andamento. Você pode fechar e reabrir o popup para acompanhar o progresso. Se o navegador encerrar o serviço, a consulta será marcada como incompleta.
6. Confira o resultado por turma. Cada turma concluída tem aulas e frequências paginadas e calendário anual com todos os dias e quatro períodos conferidos. A extensão para diante de mudanças de tela, filtros, controle desconhecido, divergência de contagem ou sessão expirada.
7. Na seção Horário, cadastre os dias e tempos efetivamente ministrados. Depois confira as possíveis pendências na seção Pendências, escolhendo o intervalo de datas. A extensão não lança aulas nem frequência.

**Validação:** a versão foi testada em páginas simuladas com 13 turmas, 170 registros de aula, 225 registros de frequência e 13 calendários. Esses números são dados de teste, não dados oficiais. A consulta geral precisa ser validada no SIAGE real. A versão anterior foi preservada. Nenhuma credencial, lista de estudantes ou registro oficial é enviado pelo novo fluxo. Os horários e planejamentos locais continuam disponíveis se a mesma instalação da extensão for atualizada, em vez de removida.

## Histórico anterior

# SIAGEITE 0.4.2 — integração assistida com SIAGE

Atualização da versão 0.4.1, desenvolvida a partir da estrutura visual e dos formulários observados em uma sessão autorizada do SIAGE em dezembro de 2026. A versão oficial do portal de 2027 ainda precisa ser validada.

## Instalação / atualização

1. Extraia o ZIP para a pasta da extensão **já instalada**, substituindo os arquivos da versão anterior (faça uma cópia da pasta antes). Não mova a pasta da extensão se quiser preservar seu ID no Chrome.
2. Abra `chrome://extensions`, localize SIAGEITE e clique em **Recarregar**. Se ainda não estiver instalada, ative o modo de desenvolvedor e escolha **Carregar sem compactação**, selecionando a pasta extraída que contém manifest.json.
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
