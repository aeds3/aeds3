
importScripts(
    "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js"
);

let pyodide = null;
let initializationPromise = null;


// ========================================
// CARREGAMENTO DOS MÓDULOS PYTHON
// ========================================

async function loadPythonFile(filename) {

    const url = new URL(
        `../../${filename}`,
        self.location.href
    );

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Erro ao carregar ${filename}`);
    }

    const content = await response.text();

    pyodide.FS.writeFile(filename, content);
}


// ========================================
// INICIALIZAÇÃO DO PYTHON
// ========================================

async function initializePython() {

    if (!initializationPromise) {

        initializationPromise = (async () => {

            pyodide = await loadPyodide({
                indexURL:
                    "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/"
            });

            await pyodide.loadPackage("pillow");

            await loadPythonFile("bitmap.py");
            await loadPythonFile("grafo.py");

            return pyodide;

        })().catch(error => {

            initializationPromise = null;
            pyodide = null;

            throw error;
        });
    }

    return initializationPromise;
}


// ========================================
// PROCESSAMENTO DA IMAGEM
// ========================================

async function processBitmap(buffer) {

    const python = await initializePython();

    const bytes = new Uint8Array(buffer);

    python.FS.writeFile("entrada.bmp", bytes);

    const result = python.runPython(`
import json
from grafo import resolver, resumir_setas

grafo, caminho = resolver("entrada.bmp")

setas = grafo.caminho_em_setas(caminho) if caminho else []

resultado = {
    "encontrado": caminho is not None,
    "largura": grafo.largura,
    "altura": grafo.altura,
    "vertices": len(grafo.nos),
    "caminho": list(caminho) if caminho else [],
    "distancia": len(caminho) - 1 if caminho else None,
    "setas": setas,
    "setas_resumidas": resumir_setas(setas)
}

json.dumps(resultado)
    `);

    return JSON.parse(result);
}


// ========================================
// COMUNICAÇÃO COM A INTERFACE
// ========================================

self.onmessage = async function(event) {

    const { id, type, buffer } = event.data;

    try {

        if (type === "initialize") {

            await initializePython();

            self.postMessage({
                id,
                type: "success"
            });

        } else if (type === "process") {

            const result = await processBitmap(buffer);

            self.postMessage({
                id,
                type: "success",
                result
            });

        }

    } catch (error) {

        self.postMessage({
            id,
            type: "error",
            message: error.message
        });
    }
};
