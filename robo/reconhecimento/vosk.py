import json
from ..config.configAudio import MODELOS_VOSK, IDIOMA_PADRAO, TAXA_AMOSTRAGEM

modelo = None
reconhecedor = None

def preparar():
    global modelo, reconhecedor
    from vosk import Model, KaldiRecognizer
    if modelo is None:
        caminho = MODELOS_VOSK[IDIOMA_PADRAO]
        if not caminho.is_dir():
            raise FileNotFoundError(f"Modelo Vosk não encontrado: {caminho}")
        print(f"[VOSK] Carregando {caminho}", flush=True)
        modelo = Model(str(caminho))
        print("[VOSK] Modelo carregado", flush=True)
    reconhecedor = KaldiRecognizer(modelo, TAXA_AMOSTRAGEM)

def reconhecer_pcm(audio):
    if reconhecedor is None:
        preparar()
    print(f"[AUDIO] {len(audio)} bytes", flush=True)
    if reconhecedor.AcceptWaveform(audio):
        return json.loads(reconhecedor.Result()).get("text", ""), ""
    return "", json.loads(reconhecedor.PartialResult()).get("partial", "")

def finalizar_pcm():
    global reconhecedor
    if reconhecedor is None:
        return ""
    texto = json.loads(reconhecedor.FinalResult()).get("text", "")
    reconhecedor = None
    return texto

# Compatibilidade com processamento local opcional.
from queue import Queue, Empty
from threading import Event
fila_audio = Queue(maxsize=32)
parar_audio = Event()

def reconhecer_audio(callback_legenda):
    import sounddevice as sd
    preparar()
    def receber(indata, frames, time, status):
        if not fila_audio.full():
            fila_audio.put_nowait(bytes(indata))
    try:
        with sd.RawInputStream(samplerate=TAXA_AMOSTRAGEM, channels=1, dtype="int16", blocksize=8000, callback=receber):
            while not parar_audio.is_set():
                try:
                    texto, _ = reconhecer_pcm(fila_audio.get(timeout=0.2))
                except Empty:
                    continue
                if texto:
                    callback_legenda(texto)
    finally:
        texto = finalizar_pcm()
        if texto:
            callback_legenda(texto)
