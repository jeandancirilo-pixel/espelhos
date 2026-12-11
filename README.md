# Espelhos JEAN

Robô que lê os portais de parceiros (Órulo) de hora em hora e site que mostra os espelhos.

- `robo/orulo.mjs`: o robô (usa os secrets `ORULO_USUARIO` e `ORULO_SENHA`)
- `robo/portais.json`: lista de portais lidos
- `robo/avisos.mjs`: avisos no celular pelo ntfy.sh (um canal por projeto e o resumo das 8h; os nomes dos canais saem do secret `NTFY_SEGREDO`, ou dos `SERIAIS` se ele não existir, e só vão dentro do arquivo cifrado)
- `docs/`: o site (GitHub Pages) e os dados em `docs/dados/`
