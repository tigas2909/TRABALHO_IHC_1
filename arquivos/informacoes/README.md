<div align="center">

# 🎓 Sistema de Legendagem e Resumo de Aulas

**Acessibilidade educacional com reconhecimento de voz, legendas em tempo real e inteligência artificial.**

![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-777BB4?logo=php&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)
![Vosk](https://img.shields.io/badge/Vosk-Speech%20Recognition-555555)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?logo=google&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Tunnel-F38020?logo=cloudflare&logoColor=white)
![Status](https://img.shields.io/badge/Status-Em%20desenvolvimento-yellow)

Projeto acadêmico de Interação Humano-Computador (IHC) — IFPR

</div>

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Funcionalidades e status](#funcionalidades-e-status)
- [Arquitetura](#arquitetura)
- [Funcionamento](#funcionamento)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Instalação e execução](#instalação-e-execução)
- [API e comunicação web](#api-e-comunicação-web)
- [Gerenciamento de destinatários](#gerenciamento-de-destinatários)
- [Testes](#testes)
- [Armazenamento e privacidade](#armazenamento-e-privacidade)
- [Roadmap](#roadmap)
- [Contexto acadêmico e autores](#contexto-acadêmico-e-autores)

## Sobre o projeto

O sistema busca ampliar a acessibilidade em ambientes educacionais, especialmente para estudantes com deficiência auditiva ou que necessitam de recursos visuais e materiais escritos para acompanhar e revisar aulas.

A proposta combina transcrição de fala, legendas exibidas pelo navegador, organização de conteúdos com IA e distribuição automática de materiais por e-mail. O processamento de voz é realizado localmente; a geração de resumos utiliza o Google Gemini. Uma TV Box com Debian é o dispositivo de execução previsto, enquanto o cadastro dos destinatários utiliza um servidor PHP/MySQL separado.

O objetivo é oferecer uma ferramenta complementar de acessibilidade, não substituir universalmente outros recursos de apoio. Os resumos devem preservar as orientações do professor e auxiliar o início das atividades sem fornecer respostas prontas.

## Funcionalidades e status

| Funcionalidade | Situação |
|---|---|
| Comandos textuais e modos de aula | ✅ Implementados; comandos textuais testados |
| Captura de áudio pelo navegador | ✅ Testada na rede local |
| Reconhecimento contínuo com Vosk | ✅ Implementado; testes locais realizados |
| Legendas parciais e definitivas | 🟡 Implementadas; validação de fluidez em andamento |
| WebSocket e interface do professor | ✅ Implementados |
| Interface do aluno | 🟡 Em desenvolvimento/validação |
| Modelos em português, inglês e espanhol | 🟡 Configuráveis; desempenho multilíngue a validar |
| Transcrição estruturada em JSON | ✅ Implementada e testada |
| Resumo com Gemini e documentos TXT/PDF | ✅ Implementados e testados |
| CRUD PHP/MySQL de destinatários | ✅ Implementado e hospedado |
| Consulta à API externa e envio SMTP com PDF | ✅ Teste de integração realizado com sucesso |
| Script de inicialização para Debian/TV Box | 🟡 Criado; execução em hardware final pendente |
| Cloudflare Tunnel | 🟡 Túnel registrado; acesso ao FastAPI ainda a validar |
| Correção periódica de legendas com IA | 📋 Integração assíncrona planejada |
| Autenticação e proteção dos acessos externos | 📋 Pendente de validação/implementação completa |

> Status de desenvolvimento: 2 de dezembro de 2026. Os testes de componentes e da integração de e-mail não equivalem à validação completa da solução na TV Box.

## Arquitetura

```mermaid
flowchart TD
    P[Professor - navegador] -->|Áudio PCM e comandos| W[FastAPI]
    W --> V[Vosk]
    V -->|Parcial e definitivo| W
    W -->|WebSocket| P
    W -->|WebSocket| A[Aluno - navegador]
    W --> J[(Transcrição JSON local)]
    J -->|Finalização da aula| G[Google Gemini]
    G --> D[Resumo TXT e PDF]
    W -->|Consulta HTTPS| E[API PHP - HOKAS]
    E --> M[(MySQL - destinatários)]
    C[Painel administrativo PHP] --> M
    D --> S[SMTP]
    E --> S
    S --> R[Destinatários ativos]
```

O FastAPI, o reconhecimento e os arquivos das aulas permanecem no dispositivo de processamento. O servidor remoto mantém os destinatários, independentemente da TV Box estar ligada. A conexão do navegador pode ser local ou, após validação, realizada por Cloudflare Tunnel com HTTPS/WSS.

## Funcionamento

### 1. Início e controle da aula

O professor informa seu nome e a disciplina, inicia a sessão e autoriza o microfone. Também é possível registrar legendas manualmente e controlar os modos da aula.

| Modo | Finalidade |
|---|---|
| Aula | Explicações e conteúdo geral |
| Destaque | Informações importantes para revisão |
| Trabalho | Requisitos e orientações de trabalhos |
| Tarefa | Enunciados e instruções de atividades |

A interface textual original utiliza comandos como `iniciar aula`, `finalizar aula`, `iniciar tarefa`, `finalizar tarefa`, `iniciar trabalho`, `finalizar trabalho`, `iniciar destaque` e `finalizar destaque`.

### 2. Captura e reconhecimento

O JavaScript captura o microfone, converte as amostras para PCM mono de 16 bits a 16 kHz e envia os blocos à API. A configuração de teste utiliza blocos de 250 ms (4.000 amostras, aproximadamente 8 KB). A fila de envio mantém a ordem dos blocos.

O Vosk mantém um reconhecedor ativo durante a sessão:

- `PartialResult()` fornece hipóteses temporárias, exibidas sem concatenar textos repetidos.
- `Result()` fornece segmentos definitivos quando o reconhecedor identifica um encerramento.
- `FinalResult()` recupera o conteúdo pendente na finalização.

O objetivo é exibir as hipóteses por WebSocket sem esperar o processamento da IA. A revisão assíncrona em janelas de aproximadamente 15 segundos é uma melhoria planejada, não um requisito já validado.

### 3. Resumo e documentos

Na finalização, a transcrição é processada pelo Gemini. As instruções do sistema orientam a organização da visão geral, destaques, trabalhos e tarefas, preservando os requisitos e evitando informações inventadas ou respostas prontas. O resultado é salvo em TXT e formatado em PDF com ReportLab.

### 4. Distribuição dos materiais

O Python consulta por HTTPS a API externa, que retorna somente os endereços ativos do MySQL. A função de envio também aceita um destinatário individual. Os anexos são encaminhados por SMTP; o teste de integração com PDF e destinatários remotos já foi realizado.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Processamento | Python, Vosk, NumPy, sounddevice (captura local opcional) |
| API e servidor | FastAPI, Uvicorn, WebSocket |
| Interface web | HTML, CSS, JavaScript, Web Audio API |
| Inteligência artificial | Google Gemini, google-genai |
| Documentos | ReportLab, JSON, TXT |
| Integração de e-mail | requests, SMTP/smtplib |
| Cadastro remoto | PHP, PDO, MySQL, HOKAS |
| Infraestrutura | Debian/Linux, TV Box, Cloudflare Tunnel, Bash |
| Configuração | python-dotenv, variáveis de ambiente |

## Estrutura do projeto

Principais módulos do sistema Python (estrutura resumida):

```text
TRABALHO_IHC_1/
├── arquivos/
│   ├── contexto_para_Ia/
│   │   ├── corretor.txt
│   │   └── resumo.txt
│   ├── transcricoes/
│   ├── resumo/
│   └── resumo_pdf/
├── robo/
│   ├── base.py
│   ├── comandos/
│   ├── config/
│   │   ├── config.py
│   │   └── configAudio.py
│   ├── conectarIa/
│   ├── funcoes/
│   │   ├── email.py
│   │   ├── legenda.py
│   │   ├── pdf.py
│   │   ├── salvarAula.py
│   │   └── salvar_resumo.py
│   ├── processamento/
│   ├── reconhecimento/
│   │   └── vosk.py
│   ├── security/
│   └── web/
│       ├── professor/
│       ├── aluno/
│       ├── rotas.py
│       ├── servidor.py
│       └── websocket.py
├── iniciar.sh
├── teste.py
├── install.txt
├── requirements.txt
└── README.md
```

O CRUD PHP é um projeto separado; não é necessário instalá-lo na TV Box. Os modelos Vosk devem ser colocados no diretório indicado por `MODELOS_VOSK` em `robo/config/configAudio.py`.

## Instalação e execução

### Pré-requisitos

- Git, Python 3 e acesso à internet.
- Linux/Debian para o script automatizado; `sudo` ou permissões administrativas para instalar pacotes.
- Modelo Vosk compatível com o idioma e memória disponível.
- Credenciais Gemini e SMTP válidas, configuradas privadamente.
- API de destinatários disponível para envio coletivo.
- Microfone e navegador com permissão de captura para testes web.

### Clonar

```bash
git clone https://github.com/tigas2909/TRABALHO_IHC_1.git
cd TRABALHO_IHC_1
```

### Configurar credenciais

Use o arquivo de configuração de exemplo do projeto, quando disponível, e configure as variáveis no ambiente ou no local esperado pelo carregador de configuração. Exemplo sem credenciais reais:

```dotenv
GEMINI_API_KEY=sua_chave
GEMINI_MODEL=nome_do_modelo_disponivel
REMETENTE=seu_email@example.com
SENHA=sua_senha_de_aplicativo
```

Em `robo/config/config.py`, configure `URL_API_EMAILS` com a URL do endpoint PHP protegido. Não publique chaves, senhas ou tokens. Confira os nomes e caminhos esperados pela sua versão do código.

### Inicialização automatizada — Debian/TV Box

```bash
chmod +x iniciar.sh
./iniciar.sh --tunnel
```

O script instala dependências necessárias, cria `.venv-tvbox`, verifica o modelo escolhido, baixa um modelo pequeno compatível se estiver ausente, inicia o FastAPI, verifica `/api/status` e inicia o túnel quando solicitado. Modelos grandes devem ser disponibilizados previamente. A execução no hardware ARM ainda precisa ser validada.

Para rodar apenas na rede local:

```bash
./iniciar.sh --local
```

O modo local utiliza HTTP; navegadores podem bloquear o microfone em endereços HTTP remotos. Use `Ctrl+C` para encerrar. Para reinstalar dependências: `ATUALIZAR_DEPS=1 ./iniciar.sh --tunnel`.

### Execução manual

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r install.txt
python -m uvicorn robo.web.servidor:app --host 127.0.0.1 --port 8000
```

No Windows (PowerShell), a ativação é `.venv\Scripts\Activate.ps1`. O script Bash é destinado ao Debian/Linux. Evite instalar dependências de GPU do ambiente desktop em uma TV Box sem suporte.

Em outro terminal, com `cloudflared` instalado, para testar acesso externo:

```bash
cloudflared tunnel --url http://127.0.0.1:8000
```

Use o endereço HTTPS fornecido no terminal e mantenha ambos os processos ativos. O endereço de um Quick Tunnel é temporário. Não exponha dados reais ou controles de aula sem autenticação.

### Modelos Vosk

Escolha o idioma em `IDIOMA_PADRAO` e os caminhos em `MODELOS_VOSK`, no `configAudio.py`.

| Idioma | Modelo leve de referência |
|---|---|
| Português | `vosk-model-small-pt-0.3` |
| Inglês | `vosk-model-small-en-us-0.15` |
| Espanhol | `vosk-model-small-es-0.42` |

[Catálogo oficial de modelos Vosk](https://alphacephei.com/vosk/models). Modelos maiores podem melhorar o reconhecimento em determinados cenários, mas exigem mais recursos. Reinicie o servidor após mudar o modelo; a seleção de idioma não implica detecção automática da língua.

## API e comunicação web

| Método | Caminho | Finalidade |
|---|---|---|
| GET | `/api/status` | Verificar disponibilidade |
| GET | `/api/aula/status` | Consultar estado da aula |
| POST | `/api/aula/iniciar` | Criar sessão |
| POST | `/api/aula/audio` | Receber áudio PCM binário |
| POST | `/api/aula/legenda` | Registrar legenda manual |
| POST | `/api/aula/modo` | Alterar modo |
| POST | `/api/aula/finalizar` | Encerrar sessão |
| WebSocket | `/ws` | Distribuir estado e legendas |

Interfaces: `/professor/` e `/aluno/`. O frontend utiliza caminhos relativos e escolhe `ws` ou `wss` conforme o protocolo da página.

Exemplo de evento parcial:

```json
{"tipo":"parcial","texto":"Hoje vamos estudar"}
```

## Gerenciamento de destinatários

O serviço PHP/MySQL hospedado no HOKAS oferece cadastro, listagem, edição, ativação, desativação e exclusão de e-mails. Utiliza uma camada `EmailRepository` com PDO e prepared statements, uma camada `EmailController` e páginas administrativas em `view/`.

```sql
CREATE TABLE emails (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE
);
```

A API de leitura retorna uma lista JSON de endereços ativos, por exemplo:

```json
["aluno@example.com"]
```

A URL real deve ser configurada privadamente; não é divulgada nesta documentação. A disponibilidade da API depende de o servidor HOKAS estar em execução. Autenticação da API e do painel e proteção CSRF são requisitos antes de uso com destinatários reais.

## Testes

Teste de disponibilidade local:

```bash
curl -f http://127.0.0.1:8000/api/status
```

Teste textual (interface original):

```bash
python -m robo.base
```

Teste de integração de destinatários, PDF e SMTP (versão atual de desenvolvimento):

```bash
python -m teste
```

Use exclusivamente destinatários de teste e confirme o envio quando solicitado. O teste de integração foi executado com sucesso pelo desenvolvedor; ele não valida sozinho o reconhecimento de fala, a interface do aluno nem o túnel.

Para validar o fluxo web: iniciar uma aula, autorizar o microfone, falar, acompanhar parciais e definitivos, testar modos, finalizar e verificar os arquivos e o recebimento do PDF. Repetir no hardware final e em redes distintas quando o túnel estiver operacional.

## Armazenamento e privacidade

Transcrições em JSON e documentos TXT/PDF são preservados localmente. O progresso da aula utiliza escrita em arquivo temporário seguida de substituição do arquivo definitivo, reduzindo o risco de gravações incompletas. Se a geração do resumo ou o envio falhar, os registros previamente salvos podem ser recuperados; reenvio automático ainda está planejado.

A captura de falas, nomes e e-mails exige cuidados de privacidade e proteção de dados, incluindo avaliação das obrigações aplicáveis da LGPD. Obtenha as autorizações necessárias, informe sobre processamento externo pelo Gemini, limite acessos e retenção e utilize dados somente para a finalidade prevista. O reconhecimento Vosk é local, mas o sistema completo não é integralmente offline.

Sugestão de regras de exclusão do versionamento:

```gitignore
.env
.env.*
!.example.env
!.env.example
.venv/
.venv-tvbox/
__pycache__/
*.pyc
*.key
*.pem
modelos/
robo/modelos/
arquivos/emails/
arquivos/transcricoes/
arquivos/resumo/
arquivos/resumo_pdf/
```

Exclua também configurações PHP privadas no repositório correspondente. O `.gitignore` não remove arquivos já rastreados ou credenciais do histórico: revogue e substitua qualquer segredo exposto. Não publique transcrições, PDFs de aulas reais ou listas de destinatários.

## Roadmap

- [x] Comandos textuais, modos e transcrição estruturada.
- [x] Resumos Gemini e geração de TXT/PDF.
- [x] Captura web e integração Vosk/WebSocket.
- [x] CRUD remoto PHP/MySQL e teste de integração SMTP.
- [x] Criação do script de inicialização.
- [ ] Validar fluidez e precisão das legendas, inclusive em outros idiomas.
- [ ] Consolidar legendas e revisar textos com IA de forma assíncrona.
- [ ] Finalizar e validar interface do aluno.
- [ ] Validar execução em TV Box e acesso externo via Cloudflare.
- [ ] Proteger API, painel, WebSocket e documentos; testar autorização.
- [ ] Implementar recuperação e reenvio automático de documentos pendentes.
- [ ] Avaliar acessibilidade com usuários e otimizar o processamento.

## Contexto acadêmico e autores

| Informação | Descrição |
|---|---|
| Instituição | Instituto Federal do Paraná (IFPR) |
| Curso | Análise e Desenvolvimento de Sistemas (ADS) |
| Disciplina | Interação Humano-Computador (IHC) |
| Área | Acessibilidade e tecnologia educacional |
| Desenvolvedores | Tiago Siqueira e Breno |

**GitHub:** [tigas2909](https://github.com/tigas2909) · **Repositório:** [TRABALHO_IHC_1](https://github.com/tigas2909/TRABALHO_IHC_1)

---

<div align="center">

**A tecnologia deve ampliar o acesso ao conhecimento.**

</div>