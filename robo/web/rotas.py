import asyncio
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool
from ..comandos.comandos import (obter_aula_atual, iniciar_aula, finalizar_aula,
    registrar_legenda, alterar_modo, obter_modo_atual)
from ..reconhecimento.vosk import preparar, reconhecer_pcm, finalizar_pcm
from ..config.config import RESUMO_PDF
from .websocket import publicar, estado

router = APIRouter(prefix="/api")
lock = asyncio.Lock()
class Aula(BaseModel):
    materia: str
    professor: str
class Legenda(BaseModel):
    texto: str
class Modo(BaseModel):
    modo: str

def exigir_aula():
    if not obter_aula_atual():
        raise HTTPException(409, "Nenhuma aula ativa")

async def legenda(texto):
    texto = texto.strip()
    if texto:
        registrar_legenda(texto)
        item = obter_aula_atual()["legendas"][-1]
        await publicar({"tipo":"legenda", "texto":texto, "modo":item["modo"], "id":item["id"]})

@router.get("/aula/status")
def status_aula():
    return obter_aula_atual() is not None

@router.post("/aula/iniciar")
async def rota_iniciar_aula(aula: Aula):
    async with lock:
        if obter_aula_atual():
            raise HTTPException(409, "Aula já ativa")
        if not aula.materia.strip() or not aula.professor.strip():
            raise HTTPException(422, "Preencha os campos")
        try:
            await run_in_threadpool(preparar)
        except Exception as erro:
            raise HTTPException(503, f"Vosk indisponível: {erro}") from erro
        iniciar_aula(aula.materia.strip(), aula.professor.strip())
        await publicar(estado())
        return True

@router.post("/aula/legenda")
async def rota_legenda(dados: Legenda):
    async with lock:
        exigir_aula()
        await legenda(dados.texto)
        return True

@router.post("/aula/modo")
async def rota_modo(dados: Modo):
    async with lock:
        exigir_aula()
        if dados.modo not in {"aula", "tarefa", "trabalho", "destaque"}:
            raise HTTPException(422, "Modo inválido")
        alterar_modo(dados.modo)
        await publicar(estado())
        return True

@router.post("/aula/audio")
async def rota_audio(request: Request):
    pcm = await request.body()

    if not pcm or len(pcm) > 128000 or len(pcm) % 2:
        raise HTTPException(400, "PCM inválido")

    async with lock:
        exigir_aula()

        try:
            texto, parcial = await run_in_threadpool(
                reconhecer_pcm, pcm
            )

        except Exception as erro:
            raise HTTPException(
                503, f"Vosk indisponível: {erro}"
            ) from erro

        if parcial:
            await publicar({
                "tipo": "parcial",
                "texto": parcial
            })

        if texto:
            print(f"[DEFINITIVO] {texto}", flush=True)

            await legenda(texto)

        return {
            "texto": texto,
            "parcial": parcial
        }

@router.post("/aula/finalizar")
async def rota_finalizar_aula():
    async with lock:
        exigir_aula()
        await legenda(await run_in_threadpool(finalizar_pcm))
        await publicar({"tipo":"parcial", "texto":""})
        await publicar({"tipo":"processamento", "status":"Gerando resumo..."})
        caminho = await run_in_threadpool(finalizar_aula)
        await publicar(estado())
        pdf = RESUMO_PDF / (caminho.stem + ".pdf")
        dados = {"tipo":"processamento", "status":"PDF gerado; confira o envio no servidor" if pdf.is_file() else "Transcrição salva; PDF não gerado"}
        if pdf.is_file():
            dados["pdf_url"] = "/pdf/" + pdf.name
        await publicar(dados)
        return dados
