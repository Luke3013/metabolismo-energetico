# Princípios permanentes do projeto

- Use uma única fonte de verdade para motor, frontend, estilos, integrações e documentação compartilhada.
- Cada trilha deve conter somente seus dados próprios: `config.txt`, `trilha.txt`, `trilha.json` e, quando necessário, um `index.html` mínimo que referencia o frontend compartilhado.
- Sempre que uma saída puder ser produzida de forma determinística a partir dos arquivos de entrada, implemente ou use o motor em Python. Não regenere manualmente nem por IA cópias do mesmo artefato.
- Use IA para decisões e conteúdo que exijam julgamento; use código determinístico para validação, transformação, numeração, montagem e geração repetível.
- Antes de criar arquivos duplicados, verifique se o motor existente pode receber a pasta ou configuração como parâmetro.
- Priorize soluções que reduzam chamadas, tokens e custo sem comprometer a qualidade.

## Motor único

Execute a partir da raiz do projeto:

```powershell
python tools/build_trilha.py .
python tools/build_trilha.py trilha-02
python tools/build_trilha.py trilha-03
```
