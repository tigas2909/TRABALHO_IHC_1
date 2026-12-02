import os
from dotenv import load_dotenv
from pathlib import Path

# Diretório raiz
RAIZ = Path(__file__).resolve().parents[2]

load_dotenv(RAIZ / ".env")

#diretorio dos modelos
DIRETORIO_MODELOS = RAIZ/'modelos'

MODELOS_VOSK = {
    "pt": DIRETORIO_MODELOS / "vosk-model-pt-fb-v0.1.1-20220516_2113",
    "en": DIRETORIO_MODELOS / "vosk-model-en-us-0.42-gigaspeech",
    "es": DIRETORIO_MODELOS / "vosk-model-es-0.42"
}

IDIOMA_PADRAO = 'pt'

TAXA_AMOSTRAGEM =16000
CANAIS_AUDIO= 1
BLOCO_AUDIO = 8000
TIPO_AUDIO= "int16"
TEMPO_IDENTIFICACAO = 5
DISPOSITIVO_AUDIO = 13