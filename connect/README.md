# EduQR Connect — beta 0.2.0

Protótipo local, sem permissão de acesso a sites, sem captura de senha, sem armazenamento persistente da extensão, sem API externa e sem envio de notas ao SIAGE.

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
