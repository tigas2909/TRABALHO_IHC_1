const TAXA_AMOSTRAGEM = 16000;
const INTERVALO_ENVIO_MS = 250;

const TAMANHO_BUFFER = Math.round(
    TAXA_AMOSTRAGEM * INTERVALO_ENVIO_MS / 1000
);

let contexto, microfone, fonte, processador;
let fila = Promise.resolve();
let falha = null;

export async function iniciarCaptura(enviar) {
    if (microfone) return true;

    try {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw Error("Microfone indisponível: use HTTPS confiável.");
        }

        microfone = await navigator.mediaDevices.getUserMedia({
            audio: { channelCount: 1 },
            video: false
        });

        const Audio = window.AudioContext || window.webkitAudioContext;

        contexto = new Audio();
        await contexto.resume();

        fonte = contexto.createMediaStreamSource(microfone);
        processador = contexto.createScriptProcessor(4096, 1, 1);

        fila = Promise.resolve();
        falha = null;

        let soma = 0;
        let quantidade = 0;
        let fase = 0;
        let buffer = [];

        processador.onaudioprocess = evento => {
            if (falha) return;

            const entrada = evento.inputBuffer.getChannelData(0);

            for (const valor of entrada) {
                soma += valor;
                quantidade++;
                fase += TAXA_AMOSTRAGEM;

                if (fase >= contexto.sampleRate) {
                    fase -= contexto.sampleRate;

                    const v = Math.max(
                        -1,
                        Math.min(1, soma / quantidade)
                    );

                    buffer.push(v < 0 ? v * 32768 : v * 32767);

                    soma = 0;
                    quantidade = 0;
                }
            }

            while (buffer.length >= TAMANHO_BUFFER) {
                const pcm = Int16Array.from(
                    buffer.splice(0, TAMANHO_BUFFER)
                );

                fila = fila
                    .then(() => falha ? null : enviar(pcm.buffer))
                    .catch(e => {
                        falha = e;
                        console.error(e);

                        document.getElementById('statusAudio')
                            .textContent = e.message;
                    });
            }
        };

        processador.flush = () => {
            if (buffer.length && !falha) {
                const pcm = Int16Array.from(buffer);
                buffer = [];

                fila = fila
                    .then(() => falha ? null : enviar(pcm.buffer))
                    .catch(e => {
                        falha = e;
                    });
            }
        };

        fonte.connect(processador);
        processador.connect(contexto.destination);

        return true;

    } catch (e) {
        console.error(e);
        await finalizarCaptura();
        throw e;
    }
}

export async function finalizarCaptura() {
    if (processador) {
        processador.onaudioprocess = null;
        processador.flush?.();
        processador.disconnect();
    }

    fonte?.disconnect();
    microfone?.getTracks().forEach(t => t.stop());

    if (contexto && contexto.state !== 'closed') {
        await contexto.close();
    }

    contexto = microfone = fonte = processador = null;

    await fila;

    return !falha;
}