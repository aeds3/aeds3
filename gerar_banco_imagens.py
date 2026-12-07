"""Gera o banco de imagens de teste usado pelo botão "Gerar imagem teste" do site.

As imagens são salvas em docs/exemplos/banco/ junto com o arquivo
banco.json, que lista cada imagem e uma descrição curta. O site sorteia uma
imagem dessa lista.

Cada pixel é uma célula do mapa:
    preto    = obstáculo
    branco   = área livre
    vermelho = equipamento (origem)
    verde    = área de manutenção (destino)

Uso:
    python gerar_banco_imagens.py
"""

import json
import os
import random

from PIL import Image

from bitmap import carregar_bitmap
from grafo import Grafo

PASTA = os.path.join("docs", "exemplos", "banco")

BRANCO, PRETO = (255, 255, 255), (0, 0, 0)
VERMELHO, VERDE = (255, 0, 0), (0, 255, 0)
CORES = {".": BRANCO, "#": PRETO, "R": VERMELHO, "G": VERDE}


# ----------------------------------------------------------------------
# Mapas desenhados à mão
# ----------------------------------------------------------------------

ENUNCIADO = [
    ".....#....G.",
    ".#####..#...",
    ".#.....#.#..",
    ".#......#...",
    ".#..........",
    ".#...####...",
    "##...#..#...",
    ".....#..#...",
    "...R.#..#...",
]

AREA_CERCADA = [
    "....................",
    ".#####..........###.",
    ".#...#..........#G#.",
    ".#...#..........###.",
    ".#...#..............",
    ".##.##.....######...",
    "...........#....#...",
    "..R........#....#...",
    "...........######...",
    "....................",
]

EQUIPAMENTO_PRESO = [
    "......................",
    "..#####...........GG..",
    "..#...#...........GG..",
    "..#.R.#...............",
    "..#...#.....#######...",
    "..#####.....#.....#...",
    "............#.....#...",
    "......................",
]


def mapa_para_matriz(mapa):
    return [list(linha) for linha in mapa]


# ----------------------------------------------------------------------
# Mapas gerados automaticamente
# ----------------------------------------------------------------------

def vazio(largura, altura):
    return [["." for _ in range(largura)] for _ in range(altura)]


def colocar_bloco(m, linha, coluna, tamanho, simbolo):
    for l in range(linha, linha + tamanho):
        for c in range(coluna, coluna + tamanho):
            m[l][c] = simbolo


def obstaculos_aleatorios(largura, altura, densidade, rng):
    """Pixels pretos espalhados ao acaso (como entulho no galpão)."""
    m = vazio(largura, altura)
    for l in range(altura):
        for c in range(largura):
            if rng.random() < densidade:
                m[l][c] = "#"
    colocar_bloco(m, altura - 3, 1, 2, "R")
    colocar_bloco(m, 1, largura - 4, 3, "G")
    return m


def labirinto(celulas_x, celulas_y, rng):
    """Labirinto perfeito gerado com busca em profundidade (DFS).

    Sempre existe exatamente um caminho entre dois pontos.
    """
    largura, altura = 2 * celulas_x + 1, 2 * celulas_y + 1
    m = [["#" for _ in range(largura)] for _ in range(altura)]
    visitado = [[False] * celulas_x for _ in range(celulas_y)]
    pilha = [(0, 0)]
    visitado[0][0] = True
    m[1][1] = "."
    while pilha:
        cy, cx = pilha[-1]
        vizinhos = [
            (cy + dy, cx + dx)
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))
            if 0 <= cy + dy < celulas_y and 0 <= cx + dx < celulas_x
            and not visitado[cy + dy][cx + dx]
        ]
        if not vizinhos:
            pilha.pop()
            continue
        ny, nx = rng.choice(vizinhos)
        m[cy + ny + 1][cx + nx + 1] = "."   # derruba a parede entre as duas células
        m[2 * ny + 1][2 * nx + 1] = "."
        visitado[ny][nx] = True
        pilha.append((ny, nx))
    m[altura - 2][1] = "R"
    m[1][largura - 2] = "G"
    return m


def planta_com_salas(largura, altura, salas_x, salas_y, rng, fechar_porta_do_destino=False):
    """Planta baixa: salas separadas por paredes, com portas sorteadas."""
    m = vazio(largura, altura)
    for l in range(altura):
        m[l][0] = m[l][largura - 1] = "#"
    for c in range(largura):
        m[0][c] = m[altura - 1][c] = "#"

    paredes_x = [round(i * (largura - 1) / salas_x) for i in range(salas_x + 1)]
    paredes_y = [round(i * (altura - 1) / salas_y) for i in range(salas_y + 1)]
    for x in paredes_x:
        for l in range(altura):
            m[l][x] = "#"
    for y in paredes_y:
        for c in range(largura):
            m[y][c] = "#"

    # Uma porta (vão de 2 pixels) em cada trecho de parede interna.
    for i in range(1, salas_x):
        x = paredes_x[i]
        for j in range(salas_y):
            y = rng.randint(paredes_y[j] + 1, paredes_y[j + 1] - 3)
            m[y][x] = m[y + 1][x] = "."
    for j in range(1, salas_y):
        y = paredes_y[j]
        for i in range(salas_x):
            x = rng.randint(paredes_x[i] + 1, paredes_x[i + 1] - 3)
            m[y][x] = m[y][x + 1] = "."

    # Algumas máquinas (blocos pretos) dentro das salas.
    for _ in range(salas_x * salas_y * 2):
        l = rng.randint(2, altura - 5)
        c = rng.randint(2, largura - 5)
        if all(m[l + a][c + b] == "." for a in range(2) for b in range(2)):
            colocar_bloco(m, l, c, 2, "#")

    # Origem na sala de baixo à esquerda, destino na sala de cima à direita.
    colocar_bloco(m, paredes_y[-1] - 3, paredes_x[0] + 2, 2, "R")
    gx, gy = paredes_x[-2] + 2, paredes_y[0] + 2
    colocar_bloco(m, gy, gx, 3, "G")

    if fechar_porta_do_destino:
        # Fecha todas as portas da sala de destino: não haverá caminho.
        x0, x1 = paredes_x[-2], paredes_x[-1]
        y0, y1 = paredes_y[0], paredes_y[1]
        for l in range(y0, y1 + 1):
            m[l][x0] = "#"
        for c in range(x0, x1 + 1):
            m[y1][c] = "#"
    return m


# ----------------------------------------------------------------------
# Salvar e conferir
# ----------------------------------------------------------------------

def salvar(matriz, nome):
    altura, largura = len(matriz), len(matriz[0])
    imagem = Image.new("RGB", (largura, altura), BRANCO)
    pixels = imagem.load()
    for l, linha in enumerate(matriz):
        for c, simbolo in enumerate(linha):
            pixels[c, l] = CORES[simbolo]
    caminho = os.path.join(PASTA, nome)
    imagem.save(caminho)
    return caminho


def tem_caminho(arquivo):
    largura, altura, tipos = carregar_bitmap(arquivo)
    grafo = Grafo(largura, altura, tipos)
    return grafo.busca_em_largura() is not None


def main():
    os.makedirs(PASTA, exist_ok=True)
    rng = random.Random(2026)  # semente fixa: sempre gera as mesmas imagens

    imagens = [
        ("enunciado.bmp", mapa_para_matriz(ENUNCIADO),
         "Exemplo do enunciado"),
        ("area_cercada.bmp", mapa_para_matriz(AREA_CERCADA),
         "Área de manutenção cercada por obstáculos"),
        ("equipamento_preso.bmp", mapa_para_matriz(EQUIPAMENTO_PRESO),
         "Equipamento cercado por paredes"),
        ("galpao_pouco_entulho.bmp", obstaculos_aleatorios(40, 28, 0.15, rng),
         "Galpão com poucos obstáculos espalhados"),
        ("galpao_muito_entulho.bmp", obstaculos_aleatorios(40, 28, 0.32, rng),
         "Galpão com muitos obstáculos espalhados"),
        ("galpao_grande.bmp", obstaculos_aleatorios(90, 60, 0.25, rng),
         "Galpão grande com obstáculos espalhados"),
        ("labirinto_pequeno.bmp", labirinto(10, 7, rng),
         "Labirinto pequeno"),
        ("labirinto_medio.bmp", labirinto(20, 14, rng),
         "Labirinto médio"),
        ("labirinto_grande.bmp", labirinto(40, 28, rng),
         "Labirinto grande"),
        ("planta_4_salas.bmp", planta_com_salas(41, 31, 2, 2, rng),
         "Planta com 4 salas e portas"),
        ("planta_9_salas.bmp", planta_com_salas(61, 46, 3, 3, rng),
         "Planta com 9 salas, portas e máquinas"),
        ("planta_sala_trancada.bmp", planta_com_salas(61, 46, 3, 3, rng, fechar_porta_do_destino=True),
         "Planta em que a sala de manutenção não tem porta"),
    ]

    banco = []
    for nome, matriz, descricao in imagens:
        arquivo = salvar(matriz, nome)
        possivel = tem_caminho(arquivo)
        banco.append({"arquivo": nome, "descricao": descricao, "tem_caminho": possivel})
        print(f"{nome:28} {'com caminho' if possivel else 'SEM caminho'}")

    with open(os.path.join(PASTA, "banco.json"), "w", encoding="utf-8") as f:
        json.dump(banco, f, ensure_ascii=False, indent=2)
    print(f"\n{len(banco)} imagens em {PASTA}")


if __name__ == "__main__":
    main()
