const legendas = document.getElementById("legendas");
const conexao = document.getElementById("conexao");

let tamanhoFonte = 24;
let rolagemAutomatica = true;
let primeiraLegenda = true;

// Ative para testar sem o FastAPI.
const MODO_TESTE = false;
let aulaId = null;
let parcial = null;
function limparParcial(){ parcial?.remove(); parcial = null; }
const vistos = new Set();

function adicionarLegenda(texto) {

    if (primeiraLegenda) {
        legendas.textContent = "";
        primeiraLegenda = false;
    }

    const paragrafo = document.createElement("p");

    paragrafo.textContent = texto;

    legendas.appendChild(paragrafo);

    if (rolagemAutomatica) {
        legendas.scrollTop = legendas.scrollHeight;
    }
}

document.getElementById("aumentar").onclick = () => {

    tamanhoFonte = Math.min(tamanhoFonte + 2, 64);

    legendas.style.fontSize = tamanhoFonte + "px";
};

document.getElementById("diminuir").onclick = () => {

    tamanhoFonte = Math.max(tamanhoFonte - 2, 14);

    legendas.style.fontSize = tamanhoFonte + "px";
};

document.getElementById("contraste").onclick = () => {

    document.body.classList.toggle("alto-contraste");
};

document.getElementById("rolagem").onclick = () => {

    rolagemAutomatica = !rolagemAutomatica;

    document.getElementById("rolagem").textContent =
        rolagemAutomatica
            ? "Rolagem automática"
            : "Rolagem manual";
};

function receberMensagem(dados) {

    switch (dados.tipo) {
        case "parcial":
            limparParcial();
            if (dados.texto) {
                if (primeiraLegenda) { legendas.textContent = ""; primeiraLegenda = false; }
                parcial = document.createElement("p");
                parcial.textContent = dados.texto;
                parcial.style.opacity = "0.8";
                legendas.appendChild(parcial);
                if (rolagemAutomatica) legendas.scrollTop = legendas.scrollHeight;
            }
            break;

        case "legenda":
            limparParcial();
            if (!vistos.has(dados.id)) { vistos.add(dados.id); adicionarLegenda(dados.texto); }
            break;

        case "estado":
            if (dados.id && dados.id !== aulaId) { aulaId = dados.id; limparParcial(); vistos.clear(); primeiraLegenda = true; legendas.textContent = "Aguardando transcrição..."; document.getElementById("pdf").hidden = true; }

            document.getElementById("professor").textContent =
                "Professor: " + dados.professor;

            document.getElementById("materia").textContent =
                dados.materia;

            document.getElementById("modo").textContent =
                dados.ativo ? dados.modo : "Nenhuma aula iniciada";

            break;

        case "processamento":

            document.getElementById("resumo").textContent =
                dados.status;

            if (dados.pdf_url) {

                const url = new URL(dados.pdf_url, location.origin);

                if (url.origin === location.origin) {

                    const pdf = document.getElementById("pdf");

                    pdf.href = url.href;
                    pdf.hidden = false;
                }
            }

            break;
    }
}

function conectarWebSocket() {

    const protocolo =
        location.protocol === "https:" ? "wss" : "ws";

    const socket = new WebSocket(
        `${protocolo}://${location.host}/ws`
    );

    socket.onopen = () => {
        conexao.textContent = "Conectado";
    };

    socket.onmessage = (evento) => {

        try {
            receberMensagem(JSON.parse(evento.data));

        } catch {
            adicionarLegenda(evento.data);
        }
    };

    socket.onclose = () => {

        conexao.textContent = "Desconectado";

        setTimeout(conectarWebSocket, 3000);
    };

    socket.onerror = () => {
        socket.close();
    };
}

function testarInterface() {

    conexao.textContent = "Modo de teste";

    receberMensagem({
        tipo: "estado",
        professor: "Professor de teste",
        materia: "Interação Humano-Computador",
        modo: "Aula em andamento"
    });

    const frases = [
        "Bem-vindos à aula de hoje.",
        "Vamos estudar acessibilidade digital.",
        "A tecnologia deve ser acessível a todas as pessoas.",
        "Este sistema realiza a transcrição da aula.",
        "Ao finalizar, será gerado um resumo em PDF."
    ];

    let indice = 0;

    const intervalo = setInterval(() => {

        adicionarLegenda(frases[indice]);

        indice++;

        if (indice >= frases.length) {
            clearInterval(intervalo);
        }

    }, 2500);
}

if (MODO_TESTE) {
    testarInterface();
} else {
    conectarWebSocket();
}

