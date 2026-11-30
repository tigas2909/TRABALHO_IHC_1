import os
from dotenv import load_dotenv
from pathlib import Path

# Diretório raiz
RAIZ = Path(__file__).resolve().parents[2]

load_dotenv(RAIZ / ".env")

#diretorio dos modelos
DIRETORIO_MODELOS = RAIZ/'modelos'

MODELOS_VOSK = {
    "pt": DIRETORIO_MODELOS / "vosk-model-small-pt-0.3",
    "en": DIRETORIO_MODELOS / "vosk-model-small-en-us-0.15",
    "es": DIRETORIO_MODELOS / "vosk-model-small-es-0.42"
}

IDIOMA_PADRAO = 'pt'

TAXA_AMOSTRAGEM =16000
CANAIS_AUDIO= 1
BLOCO_AUDIO = 8000
TIPO_AUDIO= "int16"
TEMPO_IDENTIFICACAO = 5
DISPOSITIVO_AUDIO = 13