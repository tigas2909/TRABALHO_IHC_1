from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from ..comandos.comandos import obter_aula_atual, obter_modo_atual

router = APIRouter()
clientes = set()

def estado():
    aula = obter_aula_atual() or {}
    return {"tipo": "estado", "ativo": bool(aula), "id": aula.get("id"),
            "professor": aula.get("professor", ""), "materia": aula.get("materia", ""),
            "modo": obter_modo_atual()}

async def publicar(dados):
    for cliente in list(clientes):
        try:
            await cliente.send_json(dados)
        except Exception:
            clientes.discard(cliente)

@router.websocket("/ws")
async def conectar(ws: WebSocket):
    await ws.accept()
    try:
        await ws.send_json(estado())
        aula = obter_aula_atual() or {}
        for item in aula.get("legendas", []):
            await ws.send_json({"tipo": "legenda", "texto": item["legenda"], "modo": item["modo"], "id": item["id"]})
        clientes.add(ws)
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        clientes.discard(ws)
