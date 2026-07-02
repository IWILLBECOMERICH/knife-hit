# Knife Hit — MVP Scan Completo

**Data:** 2026-06-20  
**Projeto:** C:/Users/filip/knife-hit-miniplay/  
**DB:** 34 users, 0 transações, 0 game sessions, 0 influenciadores

---

## 1. VISÃO GERAL

Knife Hit é um jogo de precisão (estilo "Knife Hit" mobile) exportado do Construct 2 com backend Flask + SQLite + integração Pix (Amplopay). O jogo é um HTML5 canvas (c2runtime.js) com autenticação personalizada, sistema de coins, e payout real via Pix.

### Arquitetura

```
knife-hit-miniplay/
├── index.html           # Jogo principal (Construct 2 canvas)
├── c2runtime.js         # Engine Construct 2 (822KB, 26k linhas)
├── data.json            # Dados do projeto Construct 2 (150KB)
├── landing.js           # Landing page (overlay sobre o jogo)
├── auth.js              # Auth UI (login/registro/guest)
├── api-bridge.js        # Bridge jogo↔backend (auto guest login, sync coins)
├── server.py            # Servidor HTTP estático (:8080)
├── lechuck-stub.js      # Stub para jogo offline
├── patch.js, patch_v2.js # Patches experimentais
├── images/              # 55 sprites/sheets (Construct 2)
│   ├── apple-sheet0.png, apple2-sheet0.png   # Maçãs
│   ├── knife-sheet0..2.png, menuknife, miniknife  # Facas
│   ├── background-sheet0.png, circle-sheet0..2.png  # Fundos/círculos
│   ├── btnplay, btnrestart, btnknife, btngift, etc. # Botões
│   ├── particle-sheet0.png, shine-sheet0.png  # Efeitos
│   └── title1..3, scoreback, broken, sprite...   # HUD/sprites
├── media/               # Sons (hit.ogg, break.ogg, block.ogg, new.ogg)
├── landing.html         # Landing standalone
├── pix_test.html        # Preview de QR Code Pix
├── backend/
│   ├── app.py           # Flask API (:5001)
│   ├── knifehit.db      # SQLite (34 users)
│   ├── admin.html       # Painel admin (352 linhas)
│   └── dashboard.html   # Dashboard estilo SCALEX (239 linhas)
└── (vários scripts debug: cdp_*, analyze_game.py, test_game_auto.py)
```

---

## 2. STATUS POR COMPONENTE

### 2.1 Frontend — Jogo (Construct 2)

| Item | Status | Detalhes |
|------|--------|----------|
| Engine C2 (c2runtime.js) | ✅ feito | 822KB, minificado, funcional |
| Canvas 720x1280 | ✅ feito | Orientação retrato |
| Sprites (55 assets) | ✅ feito | Spritesheets padrão C2 |
| Sons (4 efeitos) | ✅ feito | hit, break, block, new (.ogg/.m4a) |
| Service Worker (sw.js) | ✅ feito | Cache offline |
| Manifest PWA | ✅ feito | appmanifest.json, ícones 16-256px |
| Facebook/share nativo | ⚠️ parcial | Botão FB escondido pelo api-bridge.js |
| Botões originais (fb, star, gift) | ⚠️ parcial | Ocultados/reposicionados via patch |
| Transições entre telas | ⚠️ parcial | Engine C2 padrão, sem custom |
| Partículas visuais | ⚠️ parcial | Sprites existem, mas nenhuma customização pós-C2 |
| Animação de knife hit | ✅ feito | Sprites de faca + hit |
| Game loop (apple/boss) | ❓ desconhecido | Lógica dentro do data.json binário do C2 — não auditável sem o source .capx |

### 2.2 UI Custom (landing.js + auth.js + api-bridge.js)

| Item | Status | Detalhes |
|------|--------|----------|
| Landing page | ✅ feito | 568 linhas, design profissional escuro/dourado, hero, features, steps, CTA |
| Auth overlay (login/register) | ✅ feito | 425 linhas, tabs, validação, gradientes dourados, HUD flutuante |
| Guest login | ✅ feito | api-bridge.js faz auto-login como guest, username aleatório |
| HUD (coins + username) | ✅ feito | Overlay fixo superior direito com moedas e nome |
| Ref code tracking (?ref=) | ✅ feito | Captura da URL, persiste localStorage, injeta nos links |
| Coins sync (localStorage↔backend) | ✅ feito | Sync a cada 30s, hook no localStorage.setItem |
| Layout hooks (esconder/reposicionar) | ✅ feito | Oculta fb/star, centraliza gift/knife no menu |
| **game.html inexistente** | ❌ faltando | landing.html linka para `game.html` mas arquivo não existe |

### 2.3 Backend (Flask API)

| Item | Status | Detalhes |
|------|--------|----------|
| `/api/auth/register` | ✅ feito | POST, username+password, coins=100, ref tracking |
| `/api/auth/login` | ✅ feito | POST, retorna token + coins |
| `/api/auth/guest` | ✅ feito | POST, cria conta guest com nome aleatório |
| `/api/user/profile` | ✅ feito | GET, retorna id, username, coins, total_coins_earned |
| `/api/user/coins/add` | ✅ feito | POST, adiciona coins |
| `/api/user/coins/spend` | ✅ feito | POST, gasta coins com verificação de saldo |
| `/api/pix/create` | ✅ feito | POST via Amplopay, gera QR code, R$1=10 coins |
| `/api/pix/check/:txid` | ✅ feito | GET, consulta status + confirma pagamento |
| `/api/pix/webhook` | ✅ feito | POST, webhook Amplopay para confirmação automática |
| `/api/game/session` | ✅ feito | POST, salva resultado da partida |
| `/api/game/leaderboard` | ✅ feito | GET, top 10 por total_coins_earned |
| `/api/influencer/register` | ✅ feito | POST, cadastra influenciador com código único |
| `/api/influencer/dashboard/:code` | ✅ feito | GET, dashboard do influenciador |
| `/api/admin/stats` | ✅ feito | GET, stats gerais (users, sessions, revenue) |
| `/api/admin/transactions` | ✅ feito | GET, lista transações paginada |
| `/api/admin/users` | ✅ feito | GET, lista usuários paginada |
| `/api/admin/leaderboard` | ✅ feito | GET, leaderboard detalhado |
| `/api/admin/influencers` | ✅ feito | GET, lista influenciadores |
| `/api/health` | ✅ feito | GET, health check |
| Admin panel HTML | ✅ feito | admin.html (352 linhas, sidebar navegação, cards, tabelas) |
| Dashboard HTML | ⚠️ parcial | dashboard.html (239 linhas) estilo SCALEX mas estático, sem JS dinâmico |

### 2.4 Banco de Dados

| Tabela | Status | Detalhes |
|--------|--------|----------|
| users | ✅ feito | 34 registros, username, password_hash (SHA256), token, coins, referred_by |
| pix_transactions | ✅ feito | Estrutura OK, 0 transações |
| game_sessions | ✅ feito | Estrutura OK, 0 sessões |
| influencers | ✅ feito | Estrutura OK, 0 influenciadores |
| referrals | ✅ feito | Estrutura OK, 0 referrals |
| commissions | ✅ feito | Estrutura OK, 0 comissões |

### 2.5 Segurança

| Item | Status | Detalhes |
|------|--------|----------|
| Auth via token Bearer | ✅ feito | auth_required decorator |
| Hash de senha SHA256 | ⚠️ parcial | SHA256 sem salt é frágil, deveria ser bcrypt ou scrypt |
| CORS habilitado | ✅ feito | Flask-CORS configurado |
| **Amplopay keys hardcoded** | ❌ crítico | SEC_KEY no código fonte (linha 20-21 do app.py) |
| Admin sem autenticação | ❌ crítico | `/api/admin/*` e `/admin` sem auth_required — qualquer um acessa |
| Validação de input | ⚠️ parcial | Sem rate limiting, sem sanitização de SQL (usa parametrização OK) |
| **Senha mínimo 3 chars** | ❌ crítico | Auth permite senha de 3 caracteres — trivial de quebrar |

---

## 3. NOTAS DE BUG

### 🔴 Críticos

| # | Bug | Local | Impacto |
|---|-----|-------|---------|
| B1 | **Amplopay SECRET KEY hardcoded** | backend/app.py:20-21 | Chave secreta exposta em repositório. Qualquer um com acesso ao código pode usar a API Amplopay. |
| B2 | **Admin endpoints sem auth** | backend/app.py:470-608 | `/api/admin/*` endpoints não tem `@auth_required`. Qualquer um pode ver stats, transações, usuários. |
| B3 | **Senha mínimo 3 caracteres** | backend/app.py:161 | Bruteforce trivial. Mínimo deveria ser 8. |
| B4 | **Hash SHA256 simples (sem salt)** | backend/app.py:134 | Rainbow table attack possível. Usar bcrypt, scrypt, ou argon2. |

### 🟡 Médios

| # | Bug | Local | Impacto |
|---|-----|-------|---------|
| B5 | **game.html não existe** | landing.html:188 | Link "JOGAR AGORA" da landing vai para página inexistente. Deveria apontar para index.html. |
| B6 | **Landing standalone vs overlay conflitante** | landing.html + landing.js | landing.html standalone linka para game.html (não existe). landing.js é o overlay sobre o jogo. Duas landings diferentes, não integradas. |
| B7 | **API URL hardcoded em 2 lugares diferentes** | auth.js:8 `127.0.0.1:5001`, api-bridge.js:11 `localhost:5001` | Em produção vai quebrar. Deveria ser relativa ou configurável. |
| B8 | **Guest login cria usuário com hash do token** | backend/app.py:207 | `hash_password(token)` como senha do guest — usuário nunca sabe a senha. Recuperação impossível. |
| B9 | **Zero game_sessions salvas** | knifehit.db | Mesmo com 34 usuários, nenhuma sessão de jogo registrada. Ou o jogo não está chamando `/api/game/session` ou a integração não está funcionando. |
| B10 | **Dashboard estático** | backend/dashboard.html | Dashboard visualmente pronto mas sem JavaScript para buscar dados da API. Só HTML/CSS. |

### 🟢 Leves

| # | Bug | Local | Impacto |
|---|-----|-------|---------|
| B11 | **PIX mínimo R$1** | backend/app.py:278 | Valor baixo, abaixo de R$5 pode dar problema na Amplopay (taxa mínima). |
| B12 | **CPF default 00000000000** | app.py:276 | Se usuário não informa CPF, usa inválido. Pode quebrar na Amplopay. |
| B13 | **Server.py silent mode** | server.py:29-30 | `log_message` retorna `pass` — sem logs de acesso. Debug difícil. |

---

## 4. VISUAL & UX

### 4.1 Assets Disponíveis

| Categoria | Qtd | Qualidade |
|-----------|-----|-----------|
| Facas (knife) | 3 sheets + miniknife + menuknife | OK, estilo cartoon |
| Maçãs (apple) | 2 sheets | OK |
| Fundos (background, circle) | 4 sheets | Escuro, neutro |
| Botões (play, restart, home, etc.) | 12 estilos | Funcionais, mas genéricos |
| Títulos (title1-3) | 3 sheets | Texto bitmap |
| Partículas/shine | 2 sheets | Efeito básico |
| Ícones (icon-16 a 256, loading-logo) | 4 ícones | Funcionais |

### 4.2 Telas

| Tela | Status | Notas |
|------|--------|-------|
| Landing (overlay) | ✅ feito | Design escuro + dourado, profissional, CTA, steps, features, Pix section |
| Landing standalone | ⚠️ parcial | landing.html bonito mas link quebrado (game.html) |
| Auth (login/register) | ✅ feito | Overlay com tabs, gradiente, HUD flutuante, bem polido |
| Jogo (Construct 2) | ⚠️ parcial | Canvas 720x1280 funcionando mas source fechado no data.json binário |
| Game Over | ❓ desconhecido | Lógica dentro do C2 |
| Shop/Skins | ❓ desconhecido | Botão "btnknife" existe mas comportamento no C2 |
| Admin | ✅ feito | 352 linhas, sidebar, cards, tabelas, bastante completo |
| Dashboard | ⚠️ parcial | 239 linhas de layout, sem JS funcional |

### 4.3 Responsividade

- index.html: `user-scalable=no`, canvas fixo 720x1280 → **sem responsividade real no jogo**
- landing.html: media query para ≤600px → responsivo
- auth.js: overlay fixo, sem media queries → quebra em telas pequenas

### 4.4 Consistência Visual

| Item | Status |
|------|--------|
| Paleta de cores | ✅ Dourado (#FFD700) + escuro (#080808) consistente em landing + auth |
| Fontes | ✅ Rajdhani (títulos) + Inter (corpo) no landing/auth; C2 usa bitmap fonts |
| Ícones emoji vs sprite | ⚠️ Landing usa emojis (🔪🍎🎮), auth usa ícones CSS/emoji, jogo usa sprites |

---

## 5. GAME DESIGN

### 5.1 Mecânicas (baseado nos assets e nome)

| Mecânica | Status | Notas |
|----------|--------|-------|
| Knife throw (arremesso de faca) | ✅ feito | Sprites de faca em 3 ângulos |
| Alvo giratório (apple/circle) | ✅ feito | Sprites de círculo com maçã |
| Colisão knife-knife | ✅ feito | Sprite "broken" + som "break" |
| Coleta de coins/maçãs | ✅ feito | Sprites de maçã, botão "gift" |
| Boss/estágios | ❓ desconhecido | Sprites sugerem múltiplos stages mas lógica no C2 |
| Skins de faca | ⚠️ parcial | Botão "btnknife" + "btnequip" existem, mas sem loja visível |
| Leaderboard | ✅ feito | Backend endpoint funcionando |
| Save game session | ⚠️ parcial | API existe mas zero sessions no banco |

### 5.2 Progressão & Economia

| Item | Status | Detalhes |
|------|--------|----------|
| Coins iniciais | ✅ feito | 100 coins ao registrar |
| Ganhar coins jogando | ❓ desconhecido | API `/api/user/coins/add` existe, mas game_sessions vazio |
| Comprar coins com Pix | ✅ feito | Amplopay integrado, R$1=10 coins |
| Skins/gastar coins | ⚠️ parcial | `/api/user/coins/spend` existe, mas frontend da loja não identificado |
| Sistema de referral | ✅ feito | Influenciadores + código ref + comissão configurável |

---

## 6. BACKEND (APIs & Infra)

### 6.1 Endpoints — Completo

19 endpoints REST implementados cobrindo auth, coins, pix, game, admin, influencer, health.

### 6.2 Amplopay Integration

| Item | Status |
|------|--------|
| Criar cobrança Pix | ✅ |
| Consultar status | ✅ |
| Webhook callback | ✅ |
| QR code fallback (qrcode lib + qrserver.com) | ✅ |
| **Secret key exposta no código** | ❌ |

### 6.3 Deploy

| Item | Status |
|------|--------|
| Servidor HTTP estático (server.py) | ✅ porta 8080 |
| Flask API (app.py) | ✅ porta 5001 |
| Script de deploy | ❌ ausente |
| Config para produção | ❌ ausente |
| HTTPS | ❌ ausente |
| Domínio | ❌ ausente |

---

## 7. ROADMAP MVP — O Que Falta

### Semana 1 (Crítico — Bloqueia Lançamento)

| Tarefa | Esforço | Prioridade |
|--------|---------|------------|
| 🔴 Mover Amplopay keys para .env | 30min | P0 |
| 🔴 Adicionar auth nos endpoints admin | 30min | P0 |
| 🔴 Aumentar mínimo de senha para 8 chars | 5min | P0 |
| 🔴 Trocar SHA256 por bcrypt | 1h | P0 |
| 🟡 Criar game.html (ou corrigir link da landing) | 15min | P1 |
| 🟡 Integrar game_sessions com o jogo (c2runtime hook) | 4h | P1 |
| 🟡 Unificar API_URL (autodetect ou config.js) | 30min | P1 |

### Semana 2 (Funcional — Experiência do Usuário)

| Tarefa | Esforço | Prioridade |
|--------|---------|------------|
| 🟡 Adicionar JS dinâmico ao dashboard (fetch /api/admin/stats) | 2h | P1 |
| 🟡 Corrigir guest login (salvar senha ou permitir upgrade) | 2h | P2 |
| 🟡 Implementar rate limiting nos endpoints auth | 1h | P2 |
| 🟡 Unificar landing standalone com overlay | 2h | P2 |
| 🟢 Adicionar tela de shop/skins | 4h | P2 |
| 🟢 Implementar leaderboard no frontend | 2h | P2 |

### Semana 3 (Polimento — Preparação Produção)

| Tarefa | Esforço | Prioridade |
|--------|---------|------------|
| 🟢 Responsividade no auth overlay (media queries) | 1h | P3 |
| 🟢 Deploy script + configuração produção | 3h | P3 |
| 🟢 HTTPS + domínio | 2h | P3 |
| 🟢 Testes de carga/segurança | 4h | P3 |
| 🟢 Logs de acesso no server.py | 30min | P3 |
| 🟢 Admin: aprovar/rejeitar transações manualmente | 3h | P3 |

---

## 8. RECOMENDAÇÕES DE ARQUITETURA

1. **Extrair configuração para .env**: Já existe parcialmente no SCALEX (outro projeto). Aplicar mesmo padrão aqui.

2. **Criar config.js**: Arquivo único com `API_URL` detectado automaticamente (window.location.origin para produção, fallback localhost para dev).

3. **Migrar auth.js e api-bridge.js para usar config.js**: Eliminar URLs hardcoded diferentes.

4. **Adicionar proxy reverso no server.py**: Em produção, server.py (:8080) deveria fazer proxy para Flask (:5001) para evitar CORS e unificar portas.

5. **Considerar migrar para FastAPI**: Flask é funcional mas FastAPI daria validação automática de schemas, OpenAPI docs, e async de graça. Não prioritário para MVP.

6. **Criar hook no c2runtime para salvar game_sessions**: Como o jogo é exportado do Construct 2 (source fechado), injetar via monkey-patch ou listener de evento no api-bridge.js.

---

## 9. RESUMO EXECUTIVO

**Knife Hit está ~60% pronto para MVP.** O backend é sólido (19 endpoints, Pix funcional, sistema de referral), o frontend de auth/landing é profissional, e o jogo base (Construct 2) funciona. **Os 4 bugs de segurança (B1-B4) são bloqueadores absolutos** — não pode ir a produção sem resolvê-los. O maior gap funcional é a integração jogo↔backend (zero game sessions salvas em 34 usuários) e a landing quebrada (game.html inexistente). Com ~25h de trabalho (3 semanas) o MVP estaria pronto para lançamento.

---

## 10. PRÓXIMOS PASSOS SUGERIDOS

1. Corrigir os 4 bugs de segurança (P0) — 2h
2. Criar game.html ou corrigir link da landing — 15min
3. Investigar por que game_sessions está vazio e corrigir integração — 4h
4. Rodar fluxo completo de teste: landing → auth → jogo → Pix → admin
