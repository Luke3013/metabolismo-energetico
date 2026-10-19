# Trilha de Aprendizagem orientada por objetivos

Aplicação mobile-first para conduzir alunos por objetivos, leituras, perguntas e checkpoints autodeclarados. O frontend é estático e pode ser publicado no GitHub Pages; o registro utiliza Google Sheets e Apps Script sem coletar nome, e-mail ou matrícula.

## Componentes

- `trilha.txt`: objetivos, leituras, perguntas e finalização.
- `config.txt`: identificador, versão, total de alunos e URL do Apps Script.
- `tools/build_trilha.py`: motor único que valida e gera o `trilha.json` de qualquer pasta de trilha.
- `index.html`, `scripts` e `styles`: frontend em HTML, CSS e JavaScript puro.
- `tools/apps_script_Code.gs`: interface mínima de registro.
- `tools/build_planilha.mjs`: gerador do modelo de planilha.

O campo `apps_script_url` é opcional. Sem ele, a trilha funciona sem identificação ou envio de checkpoints e mantém o progresso somente no navegador usado pelo aluno.

## Gerar e validar a trilha

```powershell
python tools/build_trilha.py .
python tools/build_trilha.py trilha-02
python tools/build_trilha.py trilha-03
python tools/build_trilha.py trilha-04

python tools/build_trilha.py trilha-02 --check
```

## Executar localmente

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000/`. Para testar em um celular na mesma rede, use o endereço IPv4 do computador e a porta 8000.

## Adicionar imagens

Salve a imagem dentro da pasta da própria trilha, por exemplo em `images/fotossintese.png`. No bloco desejado de `trilha.txt` — objetivo, leitura, pergunta, finalização ou ação final — inclua:

```text
imagem: images/fotossintese.png
imagem_alt: Esquema do processo de fotossíntese
legenda: A legenda é opcional.
```

`imagem_alt` é obrigatório para acessibilidade. O motor aceita caminhos relativos dentro da pasta da trilha ou URLs HTTPS e interrompe a geração quando um arquivo local não existe.

## Adicionar múltiplas leituras

Um objetivo pode conter uma ou mais seções `### LEITURA`. O motor preserva a ordem em que elas aparecem e cria um checkpoint para cada leitura. A primeira mantém o identificador histórico `<objetivo>.leitura`; as seguintes usam `<objetivo>.leitura.2`, `<objetivo>.leitura.3` e assim por diante.

## Documentação operacional

- [Integração com Google Sheets e Apps Script](INTEGRACAO_GOOGLE.md)
- [Publicação e teste no GitHub Pages](PUBLICACAO_GITHUB_PAGES.md)

## Privacidade e limitações

- O AXX é pseudônimo e não comprova a identidade do aluno.
- O progresso individual fica armazenado no navegador usado pelo aluno.
- Trocar de aparelho, navegador ou apagar os dados locais gera outro identificador.
- A implantação pública pode receber chamadas fabricadas; preserve o log bruto para auditoria.
- Nunca publique planilhas ou exportações contendo registros reais dos alunos.
