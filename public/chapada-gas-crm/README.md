# Chapada Gás — CRM demonstrativo

Protótipo visual com dados fictícios, sem banco de dados ou integrações. As alterações (vendas, clientes, campanhas) valem só até recarregar a página.

## Rodar localmente

```bash
python3 -m http.server 8123
```

Abra http://localhost:8123 (ou abra o `index.html` direto no navegador).

## O que o produto demonstra

- **Base de clientes** com nome, telefone, bairro, data da última compra e valor pago.
- **Ciclo de consumo por cliente**: média dos intervalos entre as compras registradas. Com 1 compra usa uma estimativa do produto (P13 = 30 dias); da 2ª em diante usa a média real e recalcula a cada venda.
- **Lembrete automático**: avisa X dias antes do gás acabar (configurável), com mensagem personalizada por `{nome}`, `{bairro}`, `{dias}` etc.
- **Dinheiro na mesa**: leads que receberam mensagem, pararam de responder e não compraram. Aparecem em "Retornos de hoje" e num bloco próprio com o valor parado, com botão para recontatar.
- **Recontato automático**: após X dias sem resposta, reenvia até o máximo de mensagens definido; quem compra sai da lista, quem esgota as tentativas fica marcado.
- **Campanhas manuais** (promoção, sorteio, aviso) para segmentos ou clientes selecionados, com intervalo aleatório entre envios.
- **Novos contatos**: números que chamam no WhatsApp entram sozinhos; a equipe só completa bairro e produto. O sistema também envia a mensagem inicial.
- **Vendas do dia**: lista quem conversou hoje; a equipe marca quem comprou e confirma em lote, e o ciclo de cada cliente é recalculado.
- **Vendas** vinculadas à campanha de origem.
- **Importação de planilha** (Excel ou CSV, com pré-visualização e modelo para baixar; aceita histórico de compras antigas).

## Publicar no GitHub Pages

Envie `index.html`, `style.css` e `app.js` para a raiz do repositório e ative Pages (branch `main`, pasta `/`).

Bairros, DDD (42) e nomes são fictícios, usando bairros reais de Ponta Grossa.
