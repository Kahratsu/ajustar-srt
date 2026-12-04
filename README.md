# Ajustar SRT

Script para sincronizar legendas SRT em UTF-8. Ele move todos os tempos pelo mesmo número de milissegundos e grava uma nova legenda.

Requer Node.js 18 ou mais recente. Não precisa instalar dependências.

```sh
# Atrasa a legenda em 1,5 segundo
node ajustar-srt.mjs "entrada.srt" 1500 "saida.srt"

# Adianta a legenda em 1,5 segundo
node ajustar-srt.mjs "entrada.srt" -1500 "adiantada.srt"
```

Quando uma fala começa antes de zero e termina depois de zero, o script ajusta seu início para `00:00:00,000`. Falas que terminam em zero ou antes são removidas. O arquivo de saída precisa ter um nome que ainda não existe.

Se a legenda estiver em outra codificação, abra o arquivo em um editor de texto e salve uma cópia em UTF-8 antes de rodar o script.

## Testes

```sh
node --test ajustar-srt.test.mjs
```

## Licença

[MIT](LICENSE)
