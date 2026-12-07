
let worker = null;
let initializationPromise = null;

let nextRequestId = 0;

const pendingRequests = new Map();


// ========================================
// CRIAÇÃO DO WEB WORKER
// ========================================

function getWorker() {

    if (!worker) {

        worker = new Worker(
            new URL("./python-worker.js", import.meta.url)
        );

        worker.onmessage = function(event) {

            const {
                id,
                type,
                result,
                message,
                vertices
            } = event.data;

            const request = pendingRequests.get(id);

            if (!request) return;


            // Atualização da exploração do BFS
            if (type === "progress") {

                if (request.onProgress) {

                    request.onProgress(vertices);
                }

                return;
            }


            // Finaliza a solicitação
            pendingRequests.delete(id);

            if (type === "error") {

                request.reject(new Error(message));

            } else if (type === "success") {

                request.resolve(result);

            } else {

                request.reject(
                    new Error("Resposta desconhecida do Worker.")
                );
            }
        };


        worker.onerror = function(event) {

            const error = new Error(
                event.message || "Erro no Web Worker."
            );

            for (const request of pendingRequests.values()) {

                request.reject(error);
            }

            pendingRequests.clear();

            worker.terminate();

            worker = null;
            initializationPromise = null;
        };
    }

    return worker;
}


// ========================================
// ENVIO DE SOLICITAÇÕES
// ========================================

function sendRequest(
    type,
    data = {},
    transfer = [],
    onProgress = null
) {

    return new Promise((resolve, reject) => {

        const id = ++nextRequestId;

        const currentWorker = getWorker();

        pendingRequests.set(id, {
            resolve,
            reject,
            onProgress
        });

        try {

            currentWorker.postMessage({
                id,
                type,
                ...data
            }, transfer);

        } catch (error) {

            pendingRequests.delete(id);

            reject(error);
        }
    });
}


// ========================================
// INICIALIZAÇÃO DO PYTHON
// ========================================

export async function initializePython() {

    if (!initializationPromise) {

        initializationPromise =
            sendRequest("initialize").catch(error => {

                initializationPromise = null;

                throw error;
            });
    }

    return initializationPromise;
}


// ========================================
// PROCESSAMENTO DA IMAGEM
// ========================================

export async function processBitmap(
    file,
    onProgress = null
) {

    await initializePython();

    const buffer = await file.arrayBuffer();

    return sendRequest(
        "process",
        { buffer },
        [buffer],
        onProgress
    );
}
