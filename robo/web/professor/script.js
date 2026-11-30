import { iniciarCaptura, finalizarCaptura } from './audio.js?v=fix3';
const $ = id => document.getElementById(id);
let ativa = false, ocupado = false, modo = 'inativo', aulaId = null;
const vistos = new Set();
async function post(rota, corpo = {}, audio = false) {
    const resposta = await fetch('/api/aula/' + rota, {method:'POST', headers:{'Content-Type':audio?'application/octet-stream':'application/json'}, body:audio?corpo:JSON.stringify(corpo)});
    const dados = await resposta.json();
    if (!resposta.ok) throw Error(typeof dados.detail === 'string' ? dados.detail : 'Erro na API');
    return dados;
}
function atualizar() {
    $('status').textContent = ativa ? modo : 'Inativo';
    $('status').className = ativa ? 'ativo' : 'inativo';
    $('iniciar-aula').disabled = ativa || ocupado;
    $('finalizar-aula').disabled = !ativa || ocupado;
    $('professor').disabled = $('materia').disabled = ativa || ocupado;
    $('legenda-manual').disabled = !ativa || ocupado;
    $('form-legenda').querySelector('button').disabled = !ativa || ocupado;
    $('iniciarAudio').disabled = $('pararAudio').disabled = !ativa || ocupado;
    for (const m of ['tarefa','trabalho','destaque']) {
        $('iniciar-'+m).disabled = !ativa || ocupado || modo === m;
        $('finalizar-'+m).disabled = !ativa || ocupado || modo !== m;
    }
}
async function executar(fn) {
    if (ocupado) return;
    ocupado = true; atualizar();
    try { await fn(); } catch(e) { alert(e.message); console.error(e); }
    finally { ocupado=false; atualizar(); }
}
async function capturar() {
    const ok = await iniciarCaptura(async pcm => { const d = await post('audio', pcm, true); $('statusAudio').textContent = 'Microfone ativo — bloco enviado: ' + new Date().toLocaleTimeString(); return d; });
    $('statusAudio').textContent = ok ? 'Microfone ativo' : 'Microfone indisponível ou já ativo';
}
$('form-aula').onsubmit = e => { e.preventDefault(); executar(async()=>{
    await post('iniciar',{professor:$('professor').value.trim(),materia:$('materia').value.trim()});
    ativa=true; modo='aula'; await capturar();
}); };
$('finalizar-aula').onclick = () => executar(async()=>{
    const audioOk = await finalizarCaptura(); $('statusAudio').textContent=audioOk?'Microfone desativado':'Falha no envio de áudio; confira o console';
    const dados = await post('finalizar'); ativa=false; modo='inativo'; alert(dados.status);
});
$('iniciarAudio').onclick=()=>executar(capturar);
$('pararAudio').onclick=()=>executar(async()=>{await finalizarCaptura(); $('statusAudio').textContent='Microfone desativado';});
$('form-legenda').onsubmit=e=>{e.preventDefault(); executar(async()=>{const texto=$('legenda-manual').value.trim(); if(texto){await post('legenda',{texto}); $('legenda-manual').value='';}});};
for(const m of ['tarefa','trabalho','destaque']) {
    $('iniciar-'+m).onclick=()=>executar(async()=>{await post('modo',{modo:m}); modo=m;});
    $('finalizar-'+m).onclick=()=>executar(async()=>{await post('modo',{modo:'aula'}); modo='aula';});
}
function conectar(){
    const ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);
    ws.onmessage=e=>{
        const d=JSON.parse(e.data);
        if(d.tipo==='estado'){
            ativa=d.ativo; modo=d.modo;
            if(d.id && d.id!==aulaId){aulaId=d.id; vistos.clear(); $('historico-legenda').replaceChildren(); $('legenda-atual').textContent='Aguardando transcrição...';}
            if(ativa){$('professor').value=d.professor; $('materia').value=d.materia;}
            atualizar();
        } else if(d.tipo==='parcial'){
            if(d.texto) $('legenda-atual').textContent=d.texto;
        } else if(d.tipo==='legenda' && !vistos.has(d.id)){
            vistos.add(d.id); $('legenda-atual').textContent=d.texto;
            const card=document.createElement('div'); card.className='card4';
            const tipo=document.createElement('div'); tipo.className='tipo normal'; tipo.textContent=d.modo;
            const texto=document.createElement('div'); texto.className='lgd'; texto.textContent=d.texto;
            card.append(tipo,texto); $('historico-legenda').append(card); $('historico-legenda').scrollTop=$('historico-legenda').scrollHeight;
        }
    };
    ws.onopen=()=>console.info('[WS] conectado');
    ws.onerror=()=>console.error('[WS] falha');
    ws.onclose=()=>setTimeout(conectar,2000);
}
atualizar(); conectar();
