# Knife Hit — Project Context for Claude Code

## Regras de Comportamento (LEIA PRIMEIRO)
- **Sempre leia os arquivos ANTES de editar.** Nunca assuma conteúdo.
- **Seja direto e sem enrolação.** Respostas curtas, código limpo, zero explicação desnecessária.
- **Antes de refatorar:** leia o arquivo, entenda o que faz, proponha a mudança mínima.
- **Comandos shell:** sempre use bash (Git Bash), nunca PowerShell ou cmd.exe.
- **🔴 REGRA DE OURO — Você é BISTURI, não cérebro.** O Hermes (DeepSeek) já leu, analisou e planejou tudo. Você NÃO precisa re-ler arquivos para entender contexto. A task que você recebe já contém: arquivo exato, linhas exatas, o que mudar, como mudar. Execute e saia. Máximo 3-5 turnos. Não debata, não explore, não refatore coisas não solicitadas.
- **🔴 NUNCA leia arquivos por conta própria.** A task já especifica o que precisa ser feito. Se a task disser "linha 953 de betting.js", confie. Não re-leia o arquivo inteiro.
- **🔴 NUNCA sugira alterações fora do escopo.** Se a task é "corrigir cash-out", não sugira refatorar o betting system inteiro.
- **🔴 Se a task falhar:** reporte o erro exato e pare. Não tente 3 abordagens diferentes. O Hermes decide o próximo passo.

## What This Is
Jogo Knife Hit (Construct 2) extraído do Miniplay, com backend Flask completo.
Sistema de auth (cadastro/login), coins, Pix via Amplopay, landing page premium.
Produção: Windows 10, Brave, Python 3.11.

## Quick Start
```bash
# Terminal 1: Servidor front-end (porta 8080)
cd /c/Users/filip/knife-hit-miniplay
python server.py 8080

# Terminal 2: Backend Flask (porta 5001)
cd /c/Users/filip/knife-hit-miniplay/backend
python app.py

# Abrir no navegador
brave http://127.0.0.1:8080
```

## Arquitetura

### Fluxo do usuário
1. `landing.js` → Landing page premium (hero "JOGUE. GANHE. SAQUE.")
2. CTA → `auth.js` → Overlay de login/cadastro (dark/gold design)
3. Autenticado → HUD com coins + jogo Construct 2
4. Jogo → `api-bridge.js` conecta ao backend Flask
5. Pix → Amplopay API (compra de coins, saque)

### Arquivos principais (ordem de carregamento no index.html)
```
config.js          → Config global (window.KH_CONFIG)
sdk-stub.js        → Stub SDK Miniplay (substitui API real)
api-bridge.js      → Bridge front↔backend (coins, sessão, Pix)
landing.js         → Landing page premium (aparece na 1ª visita)
auth.js            → Sistema de auth overlay (login/cadastro/guest)
profile.js         → Páginas de perfil/depósito/saque/afiliados
betting.js         → Sistema de apostas Mines-style (1713 linhas)
data.json          → Dados do projeto C2 (injetado como window.__projectData)
c2runtime.js       → Motor Construct 2 (822KB, patcheado)
```

### Arquivos críticos
| Arquivo | Propósito | Cuidados |
|---------|-----------|----------|
| `c2runtime.js` | Motor C2 patcheado | Usa `data.json` (não `data.js`), Miniplay stubado |
| `data.json` | Projeto serializado | Editado: btnfb/btnstar movidos pra x=-500, btngift x=280, btnknife x=440 |
| `backend/app.py` | Flask API completa | Porta 5001, SQLite, endpoints: auth, coins, Pix, admin, bets |
| `server.py` | HTTP server front | Porta 8080, no-cache, CORS |
| `auth.js` | Auth overlay + HUD | HUD posicionado sobre coin do C2: top:295px, left:50% translateX(-50%+94px) |
| `landing.js` | Landing page | Dark/gold, seções: hero, features, Pix, final CTA |
| `api-bridge.js` | Ponte jogo↔API | window.KH_AUTH exposto após login |
| `betting.js` | Sistema de apostas Mines-style | 1713 linhas, betting overlay + HUD + cash-out |

### Backend (app.py)
- **Porta**: 5001
- **DB**: SQLite `knifehit.db` (9 tabelas: users, pix_transactions, game_sessions, influencers, referrals, commissions, bets, withdrawal_requests, admin_tokens)
- **Segurança**: PRAGMA foreign_keys=ON, índices únicos parciais anti-race-condition, server_seed validation, rate limit em todos endpoints auth
- **Endpoints principais**:
  - `POST /api/auth/register` — {username, password, phone}
  - `POST /api/auth/login` — {username, password}
  - `POST /api/auth/guest` — guest login rápido
  - `GET /api/user/profile` — perfil (precisa token)
  - `POST /api/user/coins/add` — adiciona coins
  - `POST /api/user/coins/spend` — gasta coins
  - `POST /api/pix/create` — cria cobrança Pix (Amplopay)
  - `GET /api/pix/check/<txid>` — consulta status Pix
  - `POST /api/game/session` — salva resultado da partida
  - `GET /api/game/leaderboard` — top 10
  - `GET /api/admin/stats` — stats do admin
  - `GET /admin` — dashboard HTML
- **Amplopay**: integrado, credenciais no código (linhas 20-21)

### Assets visuais
- **Coins**: `images/menuapple-sheet0.png` (55x55) e `images/apple-sheet0.png` (78x78)
  - Substituídas por coin dourada 3D com `$` (imagem do usuário, fundo branco removido)
- **Ícones removidos**: `btnfb-sheet0.png` e `btnstar-sheet0.png` → movidos pra x=-500 no data.js
- **Botões centralizados**: btngift (x=280) e btnknife (x=440) no layout Menu

### Patches no c2runtime.js
1. Linha ~3627: `datajs_filename = "data.json"` (usa .json pra MIME correto)
2. Linha ~3631: Bloco `isWindows8App` desabilitado com `if (false && ...)`
3. Linha ~3633: Após `xhr.open`, check `window.__projectData` → pula XHR se existir
4. Linha ~20469: Miniplay `onCreate` stubado (LeChuck local, sem chamada remota)

### Problemas conhecidos
- **Jogo NÃO inicializa via automação** (CDP/headless). Precisa de interação humana real (clique no canvas).
- Só testar visual via Brave aberto manualmente.

### Diretórios
```
knife-hit-miniplay/
├── index.html          ← Entry point
├── server.py           ← HTTP server :8080
├── c2runtime.js        ← Motor C2 (patcheado)
├── c2runtime_orig.js   ← Backup original
├── data.json           ← Cópia com window.__projectData wrapper
├── landing.js          ← Landing page
├── auth.js             ← Auth overlay + HUD
├── api-bridge.js       ← Bridge front↔backend
├── sdk-stub.js         ← Stub SDK Miniplay
├── images/             ← Assets (PNGs)
├── media/              ← Áudio
├── backend/
│   ├── app.py          ← Flask API :5001
│   ├── admin.html      ← Dashboard admin
│   └── knifehit.db     ← SQLite database
```

## O que já funciona (testado)
- ✅ Landing page → CTA → Auth overlay
- ✅ Cadastro (usuário + celular + senha)
- ✅ Login com credenciais
- ✅ Guest login (visitante)
- ✅ HUD com coins e botão sair
- ✅ Sessão persistente (localStorage)
- ✅ Backend: register, login, profile, coins, Pix
- ✅ Admin dashboard em /admin
- ✅ Amplopay integrado (criação e consulta de Pix)

## O que falta
- ⏳ Jogo carregar e sincronizar coins com backend (api-bridge precisa ser chamado pelo runtime C2)
- ⏳ Deploy em VPS (nginx + HTTPS)
- ⏳ Webhook Amplopay exposto publicamente
- ⏳ Testes de fluxo completo: jogar → ganhar coins → sacar
