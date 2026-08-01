# Trilha de Aprendizagem orientada por objetivos

Aplicação mobile-first para conduzir alunos por objetivos, leituras, perguntas e checkpoints autodeclarados. O frontend é estático e pode ser publicado no GitHub Pages; o registro utiliza Google Sheets e Apps Script sem coletar nome, e-mail ou matrícula.

## Componentes

- `trilha.txt`: objetivos, leituras, perguntas e finalização.
- `config.txt`: identificador, versão, total de alunos e URL do Apps Script.
- `tools/build_trilha.py`: valida os arquivos e gera `trilha.json`.
- `index.html`, `scripts` e `styles`: frontend em HTML, CSS e JavaScript puro.
- `tools/apps_script_Code.gs`: interface mínima de registro.
- `tools/build_planilha.mjs`: gerador do modelo de planilha.

## Gerar e validar a trilha

```powershell
python tools/build_trilha.py
python tools/build_trilha.py --check
```

## Executar localmente

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000/`. Para testar em um celular na mesma rede, use o endereço IPv4 do computador e a porta 8000.

## Documentação operacional

- [Integração com Google Sheets e Apps Script](INTEGRACAO_GOOGLE.md)
- [Publicação e teste no GitHub Pages](PUBLICACAO_GITHUB_PAGES.md)

## Privacidade e limitações

- O AXX é pseudônimo e não comprova a identidade do aluno.
- O progresso individual fica armazenado no navegador usado pelo aluno.
- Trocar de aparelho, navegador ou apagar os dados locais gera outro identificador.
- A implantação pública pode receber chamadas fabricadas; preserve o log bruto para auditoria.
- Nunca publique planilhas ou exportações contendo registros reais dos alunos.
