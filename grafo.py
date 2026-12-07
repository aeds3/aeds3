"""Grafo construído a partir do bitmap e busca em largura (BFS).

Modelagem (conforme o enunciado):
    - cada pixel é um nó, e guardamos suas coordenadas (linha, coluna);
    - existe aresta entre dois pixels vizinhos (cima, baixo, esquerda,
      direita) se nenhum dos dois for preto;
    - todas as arestas têm peso 1, por isso a BFS encontra o menor caminho.
"""

from collections import deque

from bitmap import OBSTACULO, ORIGEM, DESTINO, carregar_bitmap

# Deslocamentos dos vizinhos: (variação de linha, variação de coluna, seta)
DIRECOES = [
    (-1, 0, "↑"),
    (0, 1, "→"),
    (1, 0, "↓"),
    (0, -1, "←"),
]


class Grafo:
    def __init__(self, largura, altura, tipos):
        self.largura = largura
        self.altura = altura
        self.tipos = tipos

        # nos[id] = (linha, coluna). O id de um pixel é linha * largura + coluna.
        self.nos = []
        # adjacencia[id] = lista com os ids dos vizinhos (lista de adjacência)
        self.adjacencia = []

        self.origem = None      # id do nó vermelho de onde parte o equipamento
        self.destinos = set()   # ids de todos os nós verdes

        self._construir()

    def id_do_no(self, linha, coluna):
        return linha * self.largura + coluna

    def _construir(self):
        vermelhos = []

        # 1) Um nó para cada pixel, guardando as coordenadas.
        for linha in range(self.altura):
            for coluna in range(self.largura):
                self.nos.append((linha, coluna))
                self.adjacencia.append([])

                tipo = self.tipos[linha][coluna]
                if tipo == ORIGEM:
                    vermelhos.append((linha, coluna))
                elif tipo == DESTINO:
                    self.destinos.add(self.id_do_no(linha, coluna))

        # 2) Arestas entre vizinhos quando nenhum dos dois é preto.
        #    Olhamos só para a direita e para baixo e adicionamos a aresta nos
        #    dois sentidos, assim cada aresta é criada uma única vez.
        for linha in range(self.altura):
            for coluna in range(self.largura):
                if self.tipos[linha][coluna] == OBSTACULO:
                    continue
                u = self.id_do_no(linha, coluna)

                if coluna + 1 < self.largura and self.tipos[linha][coluna + 1] != OBSTACULO:
                    v = self.id_do_no(linha, coluna + 1)
                    self.adjacencia[u].append(v)
                    self.adjacencia[v].append(u)

                if linha + 1 < self.altura and self.tipos[linha + 1][coluna] != OBSTACULO:
                    v = self.id_do_no(linha + 1, coluna)
                    self.adjacencia[u].append(v)
                    self.adjacencia[v].append(u)

        # 3) O "ponto vermelho" pode ter vários pixels (um quadrado, por
        #    exemplo). Usamos como origem o pixel vermelho mais perto do centro.
        if vermelhos:
            media_l = sum(l for l, _ in vermelhos) / len(vermelhos)
            media_c = sum(c for _, c in vermelhos) / len(vermelhos)
            l, c = min(vermelhos, key=lambda p: (p[0] - media_l) ** 2 + (p[1] - media_c) ** 2)
            self.origem = self.id_do_no(l, c)

    def numero_de_arestas(self):
        return sum(len(vizinhos) for vizinhos in self.adjacencia) // 2

    
    def busca_em_largura(self, on_visit=None):
        """BFS a partir da origem até o primeiro nó verde encontrado.

        Devolve a lista de ids do caminho (da origem ao destino) ou None se
        não houver caminho.

        on_visit: função opcional chamada para cada nó explorado.
        """
        if self.origem is None or not self.destinos:
            return None

        visitado = [False] * len(self.nos)
        anterior = [-1] * len(self.nos)

        fila = deque([self.origem])
        visitado[self.origem] = True

        while fila:
            u = fila.popleft()

            # Informa o vértice explorado.
            if on_visit is not None:
                on_visit(u)

            if u in self.destinos:
                # Reconstrói o caminho.
                caminho = []

                while u != -1:
                    caminho.append(u)
                    u = anterior[u]

                caminho.reverse()

                return caminho

            for v in self.adjacencia[u]:
                if not visitado[v]:
                    visitado[v] = True
                    anterior[v] = u
                    fila.append(v)

        return None


    def caminho_em_setas(self, caminho):
        """Converte uma lista de nós em uma lista de setas (↑ → ↓ ←)."""
        setas = []
        for i in range(1, len(caminho)):
            l1, c1 = self.nos[caminho[i - 1]]
            l2, c2 = self.nos[caminho[i]]
            for dl, dc, seta in DIRECOES:
                if l2 - l1 == dl and c2 - c1 == dc:
                    setas.append(seta)
                    break
        return setas


def resumir_setas(setas):
    """Agrupa setas repetidas, ex.: ['↑','↑','↑','→'] -> '↑x3 →x1'.

    Útil para imagens grandes, em que o caminho tem centenas de pixels.
    """
    if not setas:
        return ""
    partes = []
    atual, quantidade = setas[0], 1
    for seta in setas[1:]:
        if seta == atual:
            quantidade += 1
        else:
            partes.append(f"{atual}x{quantidade}")
            atual, quantidade = seta, 1
    partes.append(f"{atual}x{quantidade}")
    return " ".join(partes)



def resolver(caminho_imagem, on_visit=None):
    """Executa tudo: lê a imagem, monta o grafo e roda a BFS.

    Devolve (grafo, caminho) — caminho é None se não houver caminho.

    on_visit: função opcional para acompanhar os nós explorados.
    """
    largura, altura, tipos = carregar_bitmap(caminho_imagem)

    grafo = Grafo(largura, altura, tipos)

    caminho = grafo.busca_em_largura(on_visit=on_visit)

    return grafo, caminho

