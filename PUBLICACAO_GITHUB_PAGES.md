# Publicação e teste no GitHub Pages

Este roteiro publica a trilha como site estático no GitHub Pages. A planilha real e os registros dos alunos não devem ser adicionados ao repositório.

## 1. Verificação antes da publicação

1. Confira a URL `/exec` em `config.txt` e `trilha.json`.
2. Execute `python tools/build_trilha.py --check`.
3. Teste localmente a criação do AXX e pelo menos um checkpoint.
4. Confirme que `PARTICIPANTES`, `EVENTOS` e `CHECKPOINTS!F:G` estão funcionando.
5. Apague da planilha os eventos com `checkpoint_id = teste_carga`.
6. Não inclua no Git dados exportados das abas `PARTICIPANTES` ou `EVENTOS`.

## 2. Arquivos que precisam ser publicados

O site depende de:

- `index.html`;
- `trilha.json`;
- pasta `scripts`;
- pasta `styles`;
- `.nojekyll`.

Para replicabilidade e auditoria, recomenda-se publicar também:

- `README.md` e os demais arquivos Markdown;
- `trilha.txt` e `config.txt`;
- pasta `tools`;
- modelo vazio da planilha, sem dados de alunos.

A URL do Apps Script não é uma credencial secreta. Ainda assim, a implantação é pública e pode receber chamadas fabricadas; não publique dados pessoais nem chaves privadas no repositório.

## 3. Criar e enviar o repositório

1. Crie um repositório no GitHub, preferencialmente público.
2. Envie o conteúdo deste projeto para a branch principal, normalmente `main`.
3. Confirme no GitHub que `index.html` está na raiz do repositório.
4. Não publique a planilha Google real nem arquivos contendo registros de alunos.

Exemplo para o primeiro envio, substituindo a URL pelo repositório criado:

```powershell
git add .
git commit -m "Publica versão inicial da trilha"
git branch -M main
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

Antes de `git add .`, use `git status` e confirme que não há planilhas reais, exportações ou dados de alunos na lista.

## 4. Ativar o GitHub Pages

1. Abra o repositório no GitHub.
2. Entre em **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch `main` e a pasta `/(root)`.
5. Clique em **Save**.
6. Aguarde o GitHub informar a URL publicada.

Para um repositório chamado `trilha-aprendizagem`, a URL normalmente será:

```text
https://USUARIO.github.io/trilha-aprendizagem/
```

O projeto é estático e não exige workflow de build. O arquivo `.nojekyll` instrui o Pages a servir os arquivos diretamente.

## 5. Primeiro teste público

Use uma janela anônima ou um navegador sem dados locais anteriores.

1. Abra a URL HTTPS do GitHub Pages.
2. Confirme que a página recebe um novo AXX.
3. Confira a nova linha em `PARTICIPANTES`.
4. Marque o primeiro checkpoint.
5. Observe `Enviando...` e depois `Concluído`.
6. Confira a linha em `EVENTOS`.
7. Confirme a atualização de `CHECKPOINTS!F:G` e da porcentagem na trilha.
8. Complete um objetivo e teste as setas **Anterior** e **Próximo**.
9. Feche e reabra a página no mesmo navegador; o AXX e os checks devem permanecer.

## 6. Testes no celular

1. Teste no Wi-Fi e na rede móvel.
2. Marque dois checkpoints em sequência.
3. Ative o modo avião, marque um checkpoint e confirme que ele fica como `Enviando...`.
4. Reative a conexão e aguarde a sincronização automática.
5. Recarregue a página e confirme que o progresso local foi preservado.
6. Verifique orientação vertical, rolagem, slider e botões de navegação.

## 7. Checklist para liberar aos alunos

- [ ] `total_alunos` está correto em `CONFIG`.
- [ ] A implantação do Apps Script executa como o proprietário.
- [ ] A implantação permite o acesso necessário sem login obrigatório.
- [ ] A URL em `config.txt` e `trilha.json` é a implantação atual.
- [ ] A planilha real não está no repositório.
- [ ] O site abre por HTTPS.
- [ ] A01/AXX é criado em navegador limpo.
- [ ] Checkpoint chega a `EVENTOS`.
- [ ] Percentual é calculado pelas fórmulas.
- [ ] Persistência funciona no mesmo aparelho e navegador.
- [ ] Eventos de carga e dados de teste foram removidos.

## 8. Atualizações posteriores

Após editar o site:

1. valide localmente;
2. altere o identificador de versão dos arquivos em `index.html` quando modificar CSS ou JavaScript;
3. envie o novo commit para a branch publicada;
4. aguarde a conclusão da implantação em **Actions** ou **Settings → Pages**;
5. teste a URL pública em janela anônima.

Se a URL do Apps Script mudar, atualize `config.txt`, regenere `trilha.json` e publique os dois arquivos no mesmo commit.

## 9. Reversão e interrupção

- Para reverter uma versão com defeito, restaure o último commit validado e envie-o à branch publicada.
- Para interromper o site, altere a fonte de publicação em **Settings → Pages** para `None` ou remova a implantação conforme a opção exibida pelo GitHub.
- Desativar o GitHub Pages não revoga o Apps Script. Se necessário, arquive também a implantação do Aplicativo da Web.

## Referências oficiais

- Configuração da fonte de publicação: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- HTTPS no GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https
