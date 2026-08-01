# Integração com Google Sheets e Apps Script

## Arquitetura

A planilha é a camada de cálculo e auditoria. O Apps Script é uma interface mínima:

- `createStudent`: acrescenta uma linha em `PARTICIPANTES` e devolve o AXX;
- `registerCheckpoint`: acrescenta uma linha bruta em `EVENTOS`;
- `getMetrics`: lê de `CHECKPOINTS` os resultados já calculados por fórmulas;
- `health`: confirma que a implantação está ativa.

O Apps Script não reconstrói progresso, não percorre eventos para calcular percentuais e não atualiza dashboards. Nenhum nome, e-mail ou matrícula é coletado.

Antes de escrever na planilha, os campos textuais são limitados em tamanho e valores iniciados por `=`, `+`, `-` ou `@` são rejeitados, inclusive quando precedidos por espaços. Essa validação evita interpretação como fórmula sem acrescentar acessos à planilha.

## Responsabilidade das abas

- `CONFIG`: parâmetros editáveis pelo professor, especialmente `total_alunos`.
- `PARTICIPANTES`: registro pseudônimo dos acessos.
- `EVENTOS`: log bruto append-only dos checkpoints.
- `CHECKPOINTS`: catálogo das etapas e fórmulas de concluintes/percentual.
- `DASHBOARD`: apresentação dos indicadores calculados em `CHECKPOINTS`.

## Preparar uma nova planilha

1. Importe `modelo_planilha.xlsx` no Google Drive como uma Planilha Google.
2. Confira as cinco abas e preserve seus nomes e cabeçalhos.
3. Ajuste `CONFIG!B4`, correspondente a `total_alunos`.
4. Substitua o conteúdo de `CHECKPOINTS!A2:E` pelos checkpoints da trilha, preservando as fórmulas das colunas F e G.
5. Não escreva manualmente em `PARTICIPANTES` ou `EVENTOS` durante o uso real.

## Migrar a planilha anterior

A versão mínima altera os cabeçalhos:

- `PARTICIPANTES`: `aluno_id`, `trilha_id`, `versao`, `primeiro_acesso_servidor`, `ativo`, `criacao_id`;
- `EVENTOS`: `evento_id`, `trilha_id`, `versao`, `aluno_id`, `checkpoint_id`, `ocorrido_em_cliente`, `fuso_cliente_minutos`, `recebido_em_servidor`;
- `CHECKPOINTS`: acrescente `concluintes` em F e `percentual` em G.

Para testes, é mais seguro criar uma nova cópia do modelo. Se preservar eventos antigos, copie somente as oito primeiras colunas de `EVENTOS`.

## Adicionar e publicar o Apps Script

1. Abra **Extensões → Apps Script** na planilha.
2. Substitua `Code.gs` pelo conteúdo de `tools/apps_script_Code.gs`.
3. Preserve o manifesto de `tools/apps_script_appsscript.json`.
4. Salve e crie uma nova versão da implantação do Aplicativo da Web.
5. Execute como proprietário da planilha e permita acesso anônimo quando a política institucional autorizar.
6. Se a URL `/exec` mudar, atualize `apps_script_url` em `config.txt` e execute `tools/build_trilha.py`.

## Teste mínimo obrigatório

1. Abra em um navegador limpo e confirme A01 em `PARTICIPANTES`.
2. Marque um checkpoint e confirme uma nova linha em `EVENTOS`.
3. Verifique `CHECKPOINTS!F:G`: concluintes e percentual devem mudar por fórmula.
4. Confirme a mesma atualização no `DASHBOARD` e na trilha.
5. Marque dois checkpoints em sequência e confirme que ambos saem do estado pendente.
6. Reabra no mesmo navegador e confirme a continuidade pelo armazenamento local.

## Limitações documentadas

- O AXX é pseudônimo e não autentica uma pessoa.
- Trocar de navegador ou apagar os dados locais gera outro identificador.
- A implantação pública pode receber chamadas fabricadas; o log bruto deve ser preservado para auditoria.
- O horário do cliente depende do relógio do celular; `recebido_em_servidor` é atribuído pelo Apps Script.

## Publicação do frontend

Depois de validar a integração local, siga o roteiro em `PUBLICACAO_GITHUB_PAGES.md` para publicar, testar e eventualmente reverter o site.
