# Trabalho Prático I — CSI105 AEDS III

Encontra um caminho para deslocar um equipamento (ponto **vermelho**) até a
área de manutenção (área **verde**) em um bitmap, usando um grafo e busca em
largura (BFS).

## Requisitos

- Python 3.8+
- Pillow: `pip install pillow` (o Tkinter já vem com o Python no Windows)

## Como executar

Terminal (exigido no enunciado):

```
python main.py
Informe o arquivo bitmap: exemplos/toy.bmp
Processando...
Grafo: 108 nós, 115 arestas

É possível deslocar o equipamento:
↑ ↑ ↑ ↑ ↑ ↑ → → → ↑ ↑ → → → →
```

Interface gráfica (pontos extras):

```
python interface.py        (ou: python main.py --gui)
```

Clique em **Abrir imagem...**, escolha o bitmap e o caminho aparece desenhado
em azul sobre a imagem, junto com as setas. **Salvar resultado...** grava a
imagem com o caminho.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `bitmap.py` | Lê a imagem e classifica cada pixel: preto (obstáculo), vermelho (origem), verde (destino) ou livre |
| `grafo.py` | Classe `Grafo`: um nó por pixel (com coordenadas), lista de adjacência, BFS e conversão do caminho em setas |
| `main.py` | Interação pelo terminal |
| `interface.py` | Interface gráfica em Tkinter |
| `gerar_exemplos.py` | Gera os bitmaps de teste em `exemplos/` |

## Modelagem

- **Nós:** cada pixel é um nó; o id é `linha * largura + coluna` e
  `grafo.nos[id]` guarda `(linha, coluna)`.
- **Arestas:** entre pixels vizinhos (cima, baixo, esquerda, direita) quando
  nenhum dos dois é preto. Peso 1, por isso a BFS dá o menor caminho.
- **Origem:** se o ponto vermelho tem vários pixels, usa o pixel vermelho mais
  próximo do centro dele.
- **Destino:** a BFS para no primeiro pixel verde que alcança.
- **Cores:** são usadas faixas de valores (não cores exatas), para tolerar
  pequenas variações de cor nas bordas de imagens feitas em editores.

## Exemplos

- `exemplos/toy.bmp` — o exemplo do enunciado (12 × 9 pixels).
- `exemplos/toy_grande.bmp` — o mesmo mapa com células de 40 × 40 pixels
  (o caminho sai com centenas de setas, então o programa mostra também um
  resumo como `↑x259 →x101 ↑x41 →x160`).
- `exemplos/sem_caminho.bmp` — área verde cercada; o programa informa que não
  é possível deslocar o equipamento.

### Banco de imagens de teste (site)

O botão **Gerar imagem teste** do site sorteia uma imagem de
`docs/exemplos/banco/`: labirintos, galpões com obstáculos espalhados,
plantas com salas e portas, e alguns casos sem caminho. As imagens e a lista
`banco.json` são criadas por:

```
python gerar_banco_imagens.py
```

O caminho do `toy.bmp` tem 15 passos, o mesmo tamanho do exemplo do
enunciado; a sequência de setas pode ser diferente porque há mais de um menor
caminho e a BFS devolve um deles.
