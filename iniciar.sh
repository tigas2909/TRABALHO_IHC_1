#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

MODO=${1:---local}
PORTA=${PORTA:-8000}
[[ "$MODO" == --local || "$MODO" == --tunnel ]] || { echo 'Uso: ./iniciar.sh [--local|--tunnel]'; exit 1; }
[[ -f robo/web/servidor.py ]] || { echo 'Coloque este script na raiz do projeto IHC.'; exit 1; }

SERVER_PID=''
TUNNEL_PID=''
limpar() {
    for pid in "$TUNNEL_PID" "$SERVER_PID"; do
        [[ -z "$pid" ]] || kill "$pid" 2>/dev/null || true
    done
    wait 2>/dev/null || true
}
trap limpar EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

SUDO=()
if [[ $EUID -ne 0 ]]; then SUDO=(sudo); fi

if ! command -v python3 >/dev/null || ! command -v curl >/dev/null || ! command -v unzip >/dev/null || [[ ! -x .venv-tvbox/bin/python ]]; then
    echo '[1/5] Preparando dependências do Debian...'
    "${SUDO[@]}" apt-get update
    "${SUDO[@]}" apt-get install -y python3 python3-venv python3-pip curl unzip ca-certificates libportaudio2 libsndfile1
fi

if [[ ! -x .venv-tvbox/bin/python ]]; then
    python3 -m venv .venv-tvbox
fi
PY="$PWD/.venv-tvbox/bin/python"

# Instala apenas dependências necessárias, sem CUDA/Triton do desktop.
if [[ ! -f .venv-tvbox/.ihc-deps-v1 ]] || [[ "${ATUALIZAR_DEPS:-0}" == 1 ]]; then
    echo '[2/5] Instalando dependências Python...'
    "$PY" -m pip install --upgrade pip
    "$PY" -m pip install fastapi uvicorn websockets google-genai python-dotenv reportlab requests vosk sounddevice soundfile rapidfuzz cryptography numpy
    "$PY" -m pip check
    touch .venv-tvbox/.ihc-deps-v1
fi

echo '[3/5] Conferindo modelo Vosk selecionado...'
MODELO=$("$PY" -c 'from robo.config.configAudio import MODELOS_VOSK, IDIOMA_PADRAO; print(MODELOS_VOSK[IDIOMA_PADRAO])' | tail -n 1)
if [[ ! -f "$MODELO/am/final.mdl" ]]; then
    NOME=$(basename "$MODELO")
    # Reutiliza modelo existente na pasta modelos da raiz, se disponível.
    if [[ -f "$PWD/modelos/$NOME/am/final.mdl" && "$MODELO" != "$PWD/modelos/$NOME" ]]; then
        mkdir -p "$(dirname "$MODELO")"
        if [[ ! -e "$MODELO" ]]; then ln -s "$PWD/modelos/$NOME" "$MODELO"; fi
    elif [[ "$NOME" =~ ^vosk-model-small-(pt-0\.3|en-us-0\.15|es-0\.42)$ && ! -e "$MODELO" ]]; then
        mkdir -p "$(dirname "$MODELO")"
        TMP=$(mktemp -d)
        if curl -fL --retry 2 "https://alphacephei.com/vosk/models/$NOME.zip" -o "$TMP/modelo.zip" && unzip -q "$TMP/modelo.zip" -d "$TMP"; then
            mv "$TMP/$NOME" "$MODELO"
        else
            rm -rf "$TMP"; exit 1
        fi
        rm -rf "$TMP"
    fi
fi
[[ -f "$MODELO/am/final.mdl" ]] || { echo "Modelo ausente ou incompleto: $MODELO. Confira configAudio.py e copie o modelo."; exit 1; }

if [[ "$MODO" == --tunnel ]]; then
    echo '[4/5] Preparando Cloudflare Tunnel...'
    if ! command -v cloudflared >/dev/null; then
        "${SUDO[@]}" install -d -m 0755 /usr/share/keyrings
        curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | "${SUDO[@]}" tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
        echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' | "${SUDO[@]}" tee /etc/apt/sources.list.d/cloudflared.list >/dev/null
        "${SUDO[@]}" apt-get update
        "${SUDO[@]}" apt-get install -y cloudflared
    fi
fi

echo '[5/5] Iniciando FastAPI...'
HOST=0.0.0.0
[[ "$MODO" != --tunnel ]] || HOST=127.0.0.1
"$PY" -m uvicorn robo.web.servidor:app --host "$HOST" --port "$PORTA" &
SERVER_PID=$!
PRONTO=0
for ((i=0; i<60; i++)); do
    kill -0 "$SERVER_PID" 2>/dev/null || { echo 'FastAPI encerrou. Confira o erro acima.'; exit 1; }
    if curl --max-time 2 -fsS "http://127.0.0.1:$PORTA/api/status" >/dev/null; then PRONTO=1; break; fi
    sleep 1
done
[[ "$PRONTO" == 1 ]] || { echo 'FastAPI não respondeu ao teste de status.'; exit 1; }
echo "FastAPI pronto na porta $PORTA."
if [[ "$MODO" == --tunnel ]]; then
    echo 'ATENÇÃO: o túnel expõe as rotas e PDFs à internet. Use dados fictícios até proteger os acessos.'
    cloudflared tunnel --url "http://127.0.0.1:$PORTA" &
    TUNNEL_PID=$!
    wait -n "$SERVER_PID" "$TUNNEL_PID"
else
    echo "Modo local HTTP: http://IP_DA_TV_BOX:$PORTA/professor/ (microfone remoto pode exigir HTTPS)."
    wait "$SERVER_PID"
fi
