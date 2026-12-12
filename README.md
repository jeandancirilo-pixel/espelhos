# Espelhos JEAN

Robô que lê os portais de parceiros (Órulo) a cada 20 minutos e site que mostra os espelhos.

- `robo/orulo.mjs`: o robô (usa os secrets `ORULO_USUARIO` e `ORULO_SENHA`)
- `robo/portais.json`: lista de portais lidos
- `robo/siib.mjs`: lê os espelhos públicos do SIIB (ONE Innovation: NEX ONE, MY ONE, Modern, Essential…). Os links ficam no secret `SIIB_LINKS`, um por linha: `ONE Innovation = https://siib.innovabr.com.br/espelho/geral/...`
- `robo/linktree.mjs` e `robo/linktrees.json`: materiais (book, tabela, plantas, fotos, vídeos) a partir dos Linktrees das incorporadoras, que apontam para pastas públicas do Google Drive; o nome do item é casado com o projeto do espelho, e o que não casa aparece em Documentos como “sem espelho ainda”
- `robo/avisos.mjs`: avisos no celular pelo ntfy.sh (um canal por projeto e o resumo das 8h; os nomes dos canais saem do secret `NTFY_SEGREDO`, ou dos `SERIAIS` se ele não existir, e só vão dentro do arquivo cifrado)
- `docs/`: o site (GitHub Pages) e os dados em `docs/dados/`
