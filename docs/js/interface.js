
import {
    initializePython,
    processBitmap
} from "./python-bridge.js";


// ========================================
// ELEMENTOS DA INTERFACE
// ========================================

const downloadBtn = document.getElementById("downloadBtn");

const playBtn = document.getElementById("playBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");

const speedControl = document.getElementById("speedControl");
const progressBar = document.getElementById("progressBar");
const stepCounter = document.getElementById("stepCounter");

const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const uploadArea = document.getElementById("uploadArea");

const processBtn = document.getElementById("processBtn");
const resetBtn = document.getElementById("resetBtn");

const canvas = document.getElementById("imageCanvas");
const ctx = canvas.getContext("2d");

const canvasContainer = document.getElementById("canvasContainer");
const emptyState = document.getElementById("emptyState");
const statusBar = document.getElementById("statusBar");

const dimensions = document.getElementById("dimensions");
const vertices = document.getElementById("vertices");
const executionTime = document.getElementById("executionTime");
const distance = document.getElementById("distance");

const pathOutput = document.getElementById("pathOutput");

const zoomIn = document.getElementById("zoomIn");
const zoomOut = document.getElementById("zoomOut");
const zoomReset = document.getElementById("zoomReset");
const zoomLevel = document.getElementById("zoomLevel");


// ========================================
// ESTADO DA APLICAÇÃO
// ========================================

let currentStep = 0;
let animationTimer = null;
let isPlaying = false;

const BASE_INTERVAL = 100;

let selectedFile = null;
let processingResult = null;
let originalImage = null;

let isProcessing = false;
let selectionVersion = 0;

let zoom = 1;

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 50;


// ========================================
// ATUALIZAÇÃO DO STATUS
// ========================================

function setStatus(message, type = "") {

    statusBar.textContent = message;
    statusBar.className = "status-bar";

    if (type) {
        statusBar.classList.add(type);
    }
}


// ========================================
// LIMPAR RESULTADOS
// ========================================

function clearResults() {

    processingResult = null;

    resetAnimation();

    downloadBtn.disabled = true;

    vertices.textContent = "—";
    distance.textContent = "—";
    executionTime.textContent = "—";

    pathOutput.textContent =
        "Nenhum caminho processado.";
}


// ========================================
// CARREGAMENTO DA IMAGEM
// ========================================

async function selectFile(file, descricao = "") {

    if (!file || isProcessing) {
        return;
    }

    if (!file.name.toLowerCase().endsWith(".bmp")) {

        setStatus(
            "Selecione uma imagem no formato BMP.",
            "error"
        );

        return;
    }

    const currentVersion = ++selectionVersion;

    selectedFile = null;
    originalImage = null;

    clearResults();

    processBtn.disabled = true;

    const image = new Image();
    const url = URL.createObjectURL(file);

    image.onload = () => {

        URL.revokeObjectURL(url);

        if (currentVersion !== selectionVersion) {
            return;
        }

        selectedFile = file;
        originalImage = image;

        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;

        ctx.drawImage(image, 0, 0);

        canvas.hidden = false;
        emptyState.hidden = true;

        fileName.textContent = file.name;

        dimensions.textContent =
            `${canvas.width} × ${canvas.height}`;

        fitImage();

        processBtn.disabled = false;
        resetBtn.disabled = false;

        setStatus(
            descricao
                ? `Imagem de teste: ${descricao}. Clique em Processar imagem.`
                : "Imagem carregada. Clique em Processar imagem.",
            "success"
        );
    };

    image.onerror = () => {

        URL.revokeObjectURL(url);

        if (currentVersion !== selectionVersion) {
            return;
        }

        resetInterface();

        setStatus(
            "Não foi possível visualizar a imagem.",
            "error"
        );
    };

    image.src = url;
}


// ========================================
// SELEÇÃO PELO BOTÃO
// ========================================

fileInput.addEventListener("change", (event) => {

    selectFile(event.target.files[0]);

});


// ========================================
// ARRASTAR E SOLTAR
// ========================================

uploadArea.addEventListener("dragover", (event) => {

    event.preventDefault();

    if (!isProcessing) {
        uploadArea.classList.add("dragover");
    }

});

uploadArea.addEventListener("dragleave", () => {

    uploadArea.classList.remove("dragover");

});

uploadArea.addEventListener("drop", (event) => {

    event.preventDefault();

    uploadArea.classList.remove("dragover");

    if (!isProcessing) {
        selectFile(event.dataTransfer.files[0]);
    }

});


// ========================================
// IMAGEM DE TESTE
// ========================================

// O banco de imagens fica em exemplos/banco/. O arquivo banco.json
// (gerado por gerar_banco_imagens.py) lista as imagens disponíveis.

const sampleBtn = document.getElementById("sampleBtn");

const PASTA_BANCO = "exemplos/banco/";

let bancoDeImagens = null;
let ultimaImagemTeste = null;

async function carregarBanco() {

    if (!bancoDeImagens) {

        const response = await fetch(PASTA_BANCO + "banco.json");

        if (!response.ok) {
            throw new Error();
        }

        bancoDeImagens = await response.json();
    }

    return bancoDeImagens;
}

function sortearImagem(banco) {

    // Evita sortear a mesma imagem duas vezes seguidas.
    const opcoes = banco.length > 1
        ? banco.filter(item => item.arquivo !== ultimaImagemTeste)
        : banco;

    return opcoes[Math.floor(Math.random() * opcoes.length)];
}

sampleBtn.addEventListener("click", async () => {

    if (isProcessing) {
        return;
    }

    try {

        const banco = await carregarBanco();
        const escolhida = sortearImagem(banco);

        const response = await fetch(PASTA_BANCO + escolhida.arquivo);

        if (!response.ok) {
            throw new Error();
        }

        const blob = await response.blob();

        ultimaImagemTeste = escolhida.arquivo;

        await selectFile(
            new File([blob], escolhida.arquivo, { type: "image/bmp" }),
            escolhida.descricao
        );

    } catch {

        setStatus(
            "Não foi possível carregar a imagem de teste.",
            "error"
        );
    }

});


// ========================================
// PROCESSAMENTO PYTHON
// ========================================

processBtn.addEventListener("click", async () => {

    if (!selectedFile || isProcessing) {
        return;
    }

    isProcessing = true;

    clearResults();

    processBtn.disabled = true;
    resetBtn.disabled = true;
    fileInput.disabled = true;

    setStatus(
        "Inicializando ambiente Python...",
        "processing"
    );

    try {

        await initializePython();

        setStatus(
            "Executando algoritmo BFS...",
            "processing"
        );

        await new Promise(
            resolve => setTimeout(resolve, 50)
        );

        // Restaura a imagem original
        restoreImage();

        const start = performance.now();

        const exploredBatches = [];

const result = await processBitmap(
    selectedFile,
    (vertices) => {
        exploredBatches.push(vertices);
    }
);
        const end = performance.now();

        await animateBFS(
    exploredBatches,
    result.caminho
);

        processingResult = result;

        downloadBtn.disabled = false;

        console.log("Resultado recebido:", result);

        // Atualiza as informações
        dimensions.textContent =
            `${result.largura} × ${result.altura}`;

        vertices.textContent =
            result.vertices.toLocaleString("pt-BR");

        executionTime.textContent =
            `${(end - start).toFixed(2)} ms`;

        distance.textContent = result.encontrado
            ? `${result.distancia} passos`
            : "Sem caminho";

        if (result.encontrado) {

            drawPath(result.caminho);

            showDirections(result);

             initializeAnimation();

            setStatus(
                `Menor caminho encontrado! ${result.distancia} passos.`,
                "success"
            );

        } else {

            pathOutput.textContent =
                "Não existe caminho entre a origem e o destino.";

            setStatus(
                "Não existe caminho entre a origem e o destino.",
                "error"
            );
        }

    } catch (error) {

    console.error(error);

    setStatus(
        `Erro durante o processamento: ${error.message}`,
        "error"
    );

    } finally {

        isProcessing = false;

        processBtn.disabled = false;
        resetBtn.disabled = false;
        fileInput.disabled = false;
    }
});


// ========================================
// RESTAURAR IMAGEM ORIGINAL
// ========================================

function restoreImage() {

    if (!originalImage) return;

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    ctx.drawImage(originalImage, 0, 0);
}


// ========================================
// DESENHAR O CAMINHO ENCONTRADO
// ========================================

function drawPath(path) {

    ctx.fillStyle = "#2563eb";

    // Preserva os pixels de origem e destino
    for (let i = 1; i < path.length - 1; i++) {

        const vertex = path[i];

        const x = vertex % canvas.width;
        const y = Math.floor(vertex / canvas.width);

        ctx.fillRect(x, y, 1, 1);
    }
}


// ========================================
// EXIBIR SEQUÊNCIA DE SETAS
// ========================================

function showDirections(result) {

    if (!result.encontrado) {

        pathOutput.textContent = "Nenhum caminho encontrado.";

        return;
    }

    const completeDirections = result.setas.join(" ");

    const summary = result.setas_resumidas;

    pathOutput.textContent =
        `Total de movimentos: ${result.distancia}\n\n` +
        `Caminho resumido:\n${summary}\n\n` +
        `Sequência completa:\n${completeDirections}`;
}


// ========================================
// CONTROLE DE ZOOM E ESCALA
// ========================================

function updateZoom() {

    canvas.style.width = `${canvas.width * zoom}px`;
    canvas.style.height = `${canvas.height * zoom}px`;

    zoomLevel.textContent =
        `${Math.round(zoom * 100)}%`;
}


function fitImage() {

    if (!selectedFile) return;

    const availableWidth =
        canvasContainer.clientWidth - 40;

    const availableHeight =
        canvasContainer.clientHeight - 40;

    const scaleX = availableWidth / canvas.width;
    const scaleY = availableHeight / canvas.height;

    zoom = Math.max(
        MIN_ZOOM,
        Math.min(scaleX, scaleY, MAX_ZOOM)
    );

    updateZoom();
}


zoomIn.addEventListener("click", () => {

    if (!selectedFile) return;

    zoom = Math.min(zoom * 1.25, MAX_ZOOM);

    updateZoom();
});


zoomOut.addEventListener("click", () => {

    if (!selectedFile) return;

    zoom = Math.max(zoom / 1.25, MIN_ZOOM);

    updateZoom();
});


zoomReset.addEventListener("click", () => {

    fitImage();
});


// ========================================
// LIMPAR INTERFACE
// ========================================

function resetInterface() {

    if (isProcessing) return;

    selectionVersion++;

    selectedFile = null;
    originalImage = null;

    clearResults();

    fileInput.value = "";

    fileName.textContent =
        "Nenhum arquivo selecionado";

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    canvas.hidden = true;
    emptyState.hidden = false;

    dimensions.textContent = "—";

    zoom = 1;

    canvas.style.width = "";
    canvas.style.height = "";

    zoomLevel.textContent = "100%";

    processBtn.disabled = true;
    resetBtn.disabled = true;

    setStatus("Aguardando arquivo de entrada...");
}


resetBtn.addEventListener("click", resetInterface);



// ========================================
// SIMULAÇÃO DO DESLOCAMENTO
// ========================================

function updateAnimationControls() {

    const hasPath = Boolean(processingResult?.encontrado);

    playBtn.disabled = !hasPath || isPlaying;
    pauseBtn.disabled = !hasPath || !isPlaying;
    restartBtn.disabled = !hasPath;

    progressBar.disabled = !hasPath;
    speedControl.disabled = !hasPath;
}


function renderAnimation() {

    if (!processingResult?.encontrado) return;

    const path = processingResult.caminho;

    restoreImage();

    // Mantém o caminho completo em azul
    drawPath(path);

    // Identifica a posição atual
    const vertex = path[currentStep];

    const x = vertex % canvas.width;
    const y = Math.floor(vertex / canvas.width);

    // Marcador laranja
    ctx.fillStyle = "#f97316";

    ctx.fillRect(x, y, 1, 1);

    // Atualiza o progresso
    progressBar.max = path.length - 1;
    progressBar.value = currentStep;

    stepCounter.textContent =
        `Passo ${currentStep} de ${path.length - 1}`;
}


function pauseAnimation() {

    clearTimeout(animationTimer);

    animationTimer = null;
    isPlaying = false;

    updateAnimationControls();
}


function animationStep() {

    if (!isPlaying || !processingResult?.encontrado) {
        return;
    }

    const lastStep = processingResult.caminho.length - 1;

    if (currentStep >= lastStep) {

        pauseAnimation();

        setStatus(
            "Simulação concluída! Destino alcançado.",
            "success"
        );

        return;
    }

    const speed = Number(speedControl.value) || 1;

    animationTimer = setTimeout(() => {

        if (!isPlaying) return;

        currentStep++;

        renderAnimation();

        animationStep();

    }, BASE_INTERVAL / speed);
}


function playAnimation() {

    if (!processingResult?.encontrado || isPlaying) {
        return;
    }

    const lastStep = processingResult.caminho.length - 1;

    if (currentStep >= lastStep) {
        currentStep = 0;
    }

    isPlaying = true;

    renderAnimation();
    updateAnimationControls();

    setStatus(
        "Simulando deslocamento do equipamento...",
        "processing"
    );

    animationStep();
}


function restartAnimation() {

    pauseAnimation();

    currentStep = 0;

    renderAnimation();

    setStatus(
        "Simulação reiniciada.",
        "success"
    );
}


function resetAnimation() {

    clearTimeout(animationTimer);

    animationTimer = null;
    isPlaying = false;
    currentStep = 0;

    progressBar.max = 0;
    progressBar.value = 0;

    stepCounter.textContent = "Passo 0 de 0";

    updateAnimationControls();
}


function initializeAnimation() {

    resetAnimation();

    if (!processingResult?.encontrado) return;

    progressBar.max = processingResult.caminho.length - 1;

    stepCounter.textContent =
        `Passo 0 de ${processingResult.distancia}`;

    updateAnimationControls();
}


// ========================================
// EVENTOS DA SIMULAÇÃO
// ========================================

playBtn.addEventListener("click", playAnimation);

pauseBtn.addEventListener("click", () => {

    pauseAnimation();

    setStatus("Simulação pausada.");
});

restartBtn.addEventListener("click", restartAnimation);


progressBar.addEventListener("input", () => {

    if (!processingResult?.encontrado) return;

    pauseAnimation();

    currentStep = Number(progressBar.value);

    renderAnimation();

    setStatus("Simulação pausada.");
});


speedControl.addEventListener("change", () => {

    if (isPlaying) {

        clearTimeout(animationTimer);

        animationStep();
    }
});


updateAnimationControls();

// ========================================
// EXPORTAÇÃO DOS RESULTADOS
// ========================================

function downloadResult() {

    if (!processingResult || !selectedFile) {
        return;
    }

    const result = processingResult;

    const content = [
        "========================================",
        "          SISTEMA BIM - AEDS III",
        "========================================",
        "",
        `Arquivo: ${selectedFile.name}`,
        "Algoritmo: Busca em Largura (BFS)",
        `Dimensões: ${result.largura} x ${result.altura}`,
        `Vértices: ${result.vertices}`,
        `Tempo de execução: ${executionTime.textContent}`,
        "",
        `Caminho encontrado: ${result.encontrado ? "Sim" : "Não"}`,
        `Distância: ${result.encontrado ? result.distancia + " passos" : "Sem caminho"}`,
        "",
        "CAMINHO RESUMIDO:",
        result.encontrado
            ? result.setas_resumidas
            : "Não existe caminho.",
        "",
        "SEQUÊNCIA COMPLETA:",
        result.encontrado
            ? result.setas.join(" ")
            : "Não existe caminho.",
        "",
        "========================================",
        "Universidade Federal de Ouro Preto",
        "Trabalho Prático - AEDS III",
        "========================================"
    ].join("\n");

    const blob = new Blob(
        [content],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    const baseName = selectedFile.name.replace(/\.bmp$/i, "");

    link.href = url;
    link.download = `resultado_${baseName}.txt`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}


downloadBtn.addEventListener("click", downloadResult);

downloadBtn.disabled = true;


async function animateBFS(exploredBatches, path = []) {

    const explored = exploredBatches.flatMap(
        batch => Array.from(batch)
    );

    if (explored.length === 0) return;

    const protectedPixels = new Set();

    if (path.length > 0) {
        protectedPixels.add(path[0]);
        protectedPixels.add(path[path.length - 1]);
    }

    const imageData = ctx.getImageData(
        0, 0, canvas.width, canvas.height
    );

    const pixels = imageData.data;

    const batchSize = Math.max(
        1,
        Math.ceil(explored.length / 150)
    );

    let previousBatch = [];

    function paintPixel(vertex, r, g, b) {

        if (protectedPixels.has(vertex)) return;

        const index = vertex * 4;

        // Preserva pixels vermelhos e verdes.
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];

        if (
            (red === 255 && green === 0 && blue === 0) ||
            (red === 0 && green === 255 && blue === 0)
        ) return;

        pixels[index] = r;
        pixels[index + 1] = g;
        pixels[index + 2] = b;
    }

    for (let i = 0; i < explored.length; i += batchSize) {

        // Azul-claro: vértices já explorados.
        for (const vertex of previousBatch) {
            paintPixel(vertex, 186, 230, 253);
        }

        const currentBatch = explored.slice(
            i, i + batchSize
        );

        // Amarelo: lote atual de exploração.
        for (const vertex of currentBatch) {
            paintPixel(vertex, 250, 204, 21);
        }

        ctx.putImageData(imageData, 0, 0);

        previousBatch = currentBatch;

        setStatus(
            `Visualizando BFS: ${
                Math.min(i + batchSize, explored.length)
                    .toLocaleString("pt-BR")
            } de ${explored.length.toLocaleString("pt-BR")} vértices`,
            "processing"
        );

        await new Promise(resolve =>
            setTimeout(resolve, 25)
        );
    }

    // Finaliza a coloração dos vértices explorados.
    for (const vertex of previousBatch) {
        paintPixel(vertex, 186, 230, 253);
    }

    ctx.putImageData(imageData, 0, 0);
}
