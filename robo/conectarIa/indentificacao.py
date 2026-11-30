import io
import wave

from google import genai
from google.genai import types

from ..config.config import (
    GEMINI_API_KEY,
    GEMINI_MODEL
)

from ..config.configAudio import (
    TAXA_AMOSTRAGEM,
    CANAIS_AUDIO,
    IDIOMA_PADRAO,
    MODELOS_VOSK
)


def identificar_idioma(audio: bytes) -> str:

    try:
        buffer = io.BytesIO()

        with wave.open(buffer, "wb") as arquivo:
            arquivo.setnchannels(CANAIS_AUDIO)
            arquivo.setsampwidth(2)
            arquivo.setframerate(TAXA_AMOSTRAGEM)
            arquivo.writeframes(audio)

        with genai.Client(
            api_key=GEMINI_API_KEY
        ) as cliente:

            resposta = cliente.models.generate_content(
                model=GEMINI_MODEL,
                contents=[
                    types.Part.from_bytes(
                        data=buffer.getvalue(),
                        mime_type="audio/wav"
                    ),
                    """
                    Identifique o idioma predominante da fala.

                    Responda exclusivamente:
                    pt - português
                    en - inglês
                    es - espanhol

                    Se não conseguir identificar, responda pt.
                    """
                ]
            )

        idioma = (resposta.text or "").strip().lower()

        if idioma in MODELOS_VOSK:
            return idioma

    except Exception as erro:
        print(f"[ERRO] Identificação de idioma: {erro}")

    return IDIOMA_PADRAO