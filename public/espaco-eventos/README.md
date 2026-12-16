# Espaço de eventos — site demonstrativo

Protótipo de site para espaço de casamentos, aniversários, formaturas e eventos de empresa. Página única em HTML, sem banco de dados ou integrações. O que a pessoa preenche vale só até recarregar.

## O que demonstra

- **Capa** com fotos passando por tipo de evento.
- **Tour** pelos ambientes, com placas na foto e planta.
- **Calendário** de datas livres, reservadas e em pré-reserva.
- **Pedido de visita** que abre o WhatsApp com a mensagem pronta.
- **Área do dono** (link no rodapé ou `#painel`): acessos, cidades, origem, pedidos e controle das datas, com números de exemplo.

## Personalizar para um cliente

Em `index.html`, no começo do último `<script>`:

- `C.nome`: nome do espaço. Troque também o texto "Espaço Varanda" no HTML (título da página e capa).
- `C.zap`: WhatsApp com DDI e DDD, só números. Vazio, o WhatsApp pede para escolher o contato.
- `datas`: datas reservadas (`r`) e em pré-reserva (`p`).
- `A`: ambientes do tour, com textos, foto e posição das placas em % da foto.

As fotos ficam em `img/`. Use fotos horizontais nos ambientes.

## Fotos

Ilustrativas, do Wikimedia Commons (filtro "sem restrições"), convertidas para preto e branco. Trocar pelas fotos do cliente na versão final.

| Arquivo | Original no Commons |
|---|---|
| noivos.jpg | Windy wedding on a beach (Unsplash) |
| salao.jpg | Wedding reception tables and benches (Unsplash), com algumas lâmpadas coloridas |
| jardim.jpg | Aisle for a Wedding (Unsplash) |
| abraco.jpg | Fort Collins wedding embrace (Unsplash) |
| aniversario.jpg | Happy Birthday! (Unsplash) |
| empresa.jpg | Discussing business strategy (Unsplash) |
| pista.jpg | Houston audience lifting up hands (Unsplash) |
| jantar.jpg | Gourmet meal and white wine (Unsplash) |
| varanda.jpg | Restaurant Patio Furniture (Unsplash) |
| cozinha.jpg | Chefs at Work (Unsplash) |
| suite.jpg | Wedding dress hangs from chandelier (Unsplash) |
