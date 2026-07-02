# Knife Hit

Jogo Knife Hit (Construct 2) com backend Flask completo — auth, sistema de apostas, coins, Pix via Amplopay.

## Stack
- Frontend: Construct 2 (HTML5 Canvas) + betting overlay JS vanilla
- Backend: Flask + SQLite (9 tabelas)
- Pagamento: Amplopay Pix API

## Quick Start
```bash
# Terminal 1: Frontend (porta 8080)
cd knife-hit-miniplay
python server.py 8080

# Terminal 2: Backend (porta 5001)
cd knife-hit-miniplay/backend
python app.py

# Abrir no navegador
brave http://127.0.0.1:8080
```

## Variáveis de Ambiente
| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| ADMIN_PASSWORD | Sim | Senha do painel admin (/admin) |
| AMPLO_PUB_KEY | Sim* | Chave pública Amplopay |
| AMPLO_SEC_KEY | Sim* | Chave secreta Amplopay |
| WEBHOOK_SECRET | Sim* | Segredo para webhook Pix |
| SECRET_KEY | Recomendado | Chave Flask (sessões) |
| ALLOWED_ORIGINS | Não | CORS origins (default: localhost:8080) |
| FRONTEND_URL | Não | URL pública do front (default: 127.0.0.1:8080) |

*Obrigatório apenas para funcionalidade de Pix. Auth e jogo funcionam sem.

## Endpoints Principais
- POST /api/auth/register — Cadastro
- POST /api/auth/login — Login
- POST /api/auth/guest — Guest login
- GET /api/user/profile — Perfil
- POST /api/bet/place — Apostar
- POST /api/bet/resolve — Resolver aposta
- POST /api/pix/create — Criar cobrança Pix
- GET /admin — Dashboard admin

## Estrutura
```
knife-hit-miniplay/
├── index.html          ← Entry point
├── server.py           ← HTTP server :8080
├── c2runtime.js        ← Motor Construct 2
├── betting.js          ← Sistema de apostas
├── auth.js             ← Auth overlay + HUD
├── landing.js          ← Landing page
├── api-bridge.js       ← Bridge front↔backend
├── backend/
│   ├── app.py          ← Flask API :5001
│   ├── admin.html      ← Dashboard admin
│   └── knifehit.db     ← SQLite (gerado ao rodar)
└── images/             ← Assets do jogo
```

## Segurança
- Tokens armazenados com SHA-256
- Rate limiting em todos endpoints auth
- Índices únicos parciais anti-race-condition em bets/withdrawals
- PRAGMA foreign_keys ativado
- Server-seed validation nas apostas
