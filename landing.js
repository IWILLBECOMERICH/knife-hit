/**
 * Knife Hit — Landing Page
 * Aparece na primeira visita, antes do auth overlay
 * CTA → abre auth overlay
 */
(function () {
  'use strict';

  var SEEN_KEY = 'kh_seen_landing';

  // Se já viu a landing, não mostrar de novo
  // (Comentar para sempre mostrar em dev)
  // if (localStorage.getItem(SEEN_KEY)) return;

  var css = `
    @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700;800&family=Inter:wght@400;500;600&display=swap');

    #kh-landing {
      position: fixed; inset: 0; z-index: 99998;
      background: #0D0800;
      display: flex; flex-direction: column;
      font-family: 'Inter', sans-serif;
      overflow-y: auto;
      scroll-behavior: smooth;
    }
    #kh-landing.hidden { display: none; }

    /* ── NAV ── */
    .khl-nav {
      position: fixed; top: 0; left: 0; right: 0;
      z-index: 10;
      display: flex; align-items: center; justify-content: space-between;
      padding: calc(env(safe-area-inset-top, 0px) + 18px) 48px 18px;
      background: rgba(8,8,8,0.85);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(255,200,0,0.06);
    }
    .khl-nav-logo {
      font-family: 'Rajdhani', sans-serif;
      font-size: 22px; font-weight: 800;
      letter-spacing: 3px;
      background: linear-gradient(135deg, #FFE566, #FFB300);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .khl-nav-btn {
      padding: 12px 24px;
      min-height: 44px;
      background: linear-gradient(135deg, #FFD700, #FFA500);
      border: none; border-radius: 8px;
      font-size: 13px; font-weight: 700;
      color: #1a0f00; cursor: pointer;
      letter-spacing: 1px;
      transition: transform .15s, box-shadow .15s;
    }
    .khl-nav-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 6px 24px rgba(255,180,0,0.4);
    }

    /* ── HERO ── */
    .khl-hero {
      min-height: 100vh;
      display: flex; align-items: center; justify-content: center;
      flex-direction: column;
      text-align: center;
      padding: 100px 24px 80px;
      position: relative;
      overflow: hidden;
    }
    .khl-hero::before {
      content: '';
      position: absolute; inset: 0;
      background:
        radial-gradient(ellipse 60% 50% at 50% 40%, rgba(255,180,0,0.07) 0%, transparent 70%),
        radial-gradient(ellipse 30% 30% at 20% 80%, rgba(255,100,0,0.04) 0%, transparent 60%);
    }
    .khl-knife-bg {
      position: absolute;
      font-size: 320px;
      opacity: 0.06;
      pointer-events: none;
      user-select: none;
      top: 50%; left: 50%;
      margin-left: -160px; margin-top: -160px;
      animation: khl-rotate 20s linear infinite;
    }
    .khl-badge {
      display: inline-flex; align-items: center; gap: 8px;
      background: rgba(255,200,0,0.08);
      border: 1px solid rgba(255,200,0,0.2);
      border-radius: 100px;
      padding: 6px 16px;
      font-size: 12px; font-weight: 600;
      color: #FFD700; letter-spacing: 1px;
      text-transform: uppercase;
      margin-bottom: 28px;
      animation: khl-fade-up 0.5s ease both;
    }
    .khl-hero-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: clamp(44px, 10vw, 100px);
      font-weight: 800;
      line-height: 0.95;
      letter-spacing: -1px;
      color: #fff;
      margin-bottom: 12px;
      position: relative;
      animation: khl-fade-up 0.5s ease both;
      animation-delay: 0.15s;
    }
    .khl-hero-title span {
      background: linear-gradient(135deg, #FFE566 0%, #FFB300 50%, #FF6B00 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
      animation: khl-title-shimmer 4s ease-in-out infinite;
    }
    @keyframes khl-title-shimmer {
      0%,100% { filter: drop-shadow(0 0 8px rgba(255,200,0,0.3)); }
      50%      { filter: drop-shadow(0 0 20px rgba(255,200,0,0.7)); }
    }
    .khl-hero-sub {
      font-size: clamp(16px, 2.5vw, 22px);
      color: rgba(255,255,255,0.45);
      max-width: 560px;
      line-height: 1.6;
      margin: 0 auto 48px;
      animation: khl-fade-up 0.5s ease both;
      animation-delay: 0.3s;
    }
    .khl-hero-cta {
      display: flex; gap: 16px; justify-content: center;
      flex-wrap: wrap;
      animation: khl-fade-up 0.5s ease both;
      animation-delay: 0.45s;
    }
    .khl-btn-primary {
      padding: 18px 48px;
      min-height: 48px;
      display: inline-flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, #FFD700 0%, #FF8C00 100%);
      border: none; border-radius: 12px;
      font-size: 16px; font-weight: 700;
      color: #1a0f00; cursor: pointer;
      letter-spacing: 1px; text-transform: uppercase;
      transition: transform .2s, box-shadow .2s;
      box-shadow: 0 8px 32px rgba(255,180,0,0.35);
      position: relative;
      animation: khl-btn-pulse 2.5s ease-in-out infinite;
    }
    @keyframes khl-btn-pulse {
      0%,100% { box-shadow: 0 8px 32px rgba(255,180,0,0.35); }
      50%      { box-shadow: 0 8px 48px rgba(255,180,0,0.65); }
    }
    .khl-btn-primary:hover {
      transform: translateY(-3px);
      box-shadow: 0 16px 48px rgba(255,180,0,0.55);
      animation: none;
    }
    .khl-btn-secondary {
      padding: 18px 48px;
      min-height: 44px;
      display: inline-flex; align-items: center; justify-content: center;
      background: rgba(255,200,0,0.07);
      border: 1.5px solid rgba(255,200,0,0.22);
      border-radius: 12px;
      font-size: 16px; font-weight: 600;
      color: #FFD700; cursor: pointer;
      letter-spacing: 0.5px;
      transition: all .2s;
    }
    .khl-btn-secondary:hover {
      background: rgba(255,200,0,0.14);
      border-color: rgba(255,200,0,0.45);
      box-shadow: 0 0 24px rgba(255,180,0,0.25);
      transform: translateY(-2px);
    }
    .khl-hero-stats {
      display: flex; gap: 32px; justify-content: center;
      margin-top: 64px; flex-wrap: wrap;
      animation: khl-fade-up 0.5s ease both;
      animation-delay: 0.6s;
    }
    .khl-stat {
      text-align: center;
    }
    .khl-stat-num {
      font-family: 'Rajdhani', sans-serif;
      font-size: 36px; font-weight: 800;
      color: #FFD700; line-height: 1;
      margin-bottom: 4px;
    }
    .khl-stat-label {
      font-size: 12px; color: rgba(255,255,255,0.3);
      letter-spacing: 1px; text-transform: uppercase;
    }

    /* ── FEATURES ── */
    .khl-section {
      padding: 60px 20px;
      max-width: 1200px;
      margin: 0 auto;
      width: 100%;
      box-sizing: border-box;
    }
    .khl-section-label {
      font-size: 11px; font-weight: 700;
      color: #FFB300; letter-spacing: 3px;
      text-transform: uppercase;
      margin-bottom: 16px;
    }
    .khl-section-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: clamp(32px, 5vw, 52px);
      font-weight: 800; color: #fff;
      line-height: 1.1; margin-bottom: 64px;
    }
    .khl-section-title em {
      font-style: normal;
      background: linear-gradient(135deg, #FFE566, #FFB300);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .khl-features {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
    }
    .khl-feature-card {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,200,0,0.1);
      border-radius: 16px;
      padding: 32px;
      transition: border-color .2s, background .2s;
      position: relative;
      overflow: hidden;
    }
    .khl-feature-card::before {
      content: '';
      position: absolute; top: 0; left: 0; right: 0; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,200,0,0.2), transparent);
      opacity: 0;
      transition: opacity .3s;
    }
    .khl-feature-card:hover {
      border-color: rgba(255,200,0,0.15);
      background: rgba(255,200,0,0.03);
    }
    .khl-feature-card:hover::before { opacity: 1; }
    .khl-feature-icon {
      font-size: clamp(40px, 7vw, 48px); margin-bottom: 16px; display: block;
    }
    .khl-feature-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 700;
      color: #fff; margin-bottom: 10px;
      letter-spacing: 0.5px;
    }
    .khl-feature-desc {
      font-size: 14px; color: rgba(255,255,255,0.4);
      line-height: 1.7;
    }

    /* ── HOW IT WORKS ── */
    .khl-steps {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 0;
      position: relative;
    }
    .khl-steps::before {
      content: '';
      position: absolute;
      top: 32px; left: 10%; right: 10%; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,200,0,0.2), rgba(255,200,0,0.2), transparent);
    }
    .khl-step {
      text-align: center;
      padding: 0 24px 40px;
      position: relative;
    }
    .khl-step-num {
      width: 64px; height: 64px;
      background: #0D0800;
      border: 1px solid rgba(255,200,0,0.25);
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      margin: 0 auto 20px;
      font-family: 'Rajdhani', sans-serif;
      font-size: 24px; font-weight: 800;
      color: #FFD700;
      position: relative; z-index: 1;
    }
    .khl-step-title {
      font-weight: 700; color: #fff;
      font-size: 16px; margin-bottom: 8px;
    }
    .khl-step-desc {
      font-size: 13px; color: rgba(255,255,255,0.35);
      line-height: 1.6;
    }

    /* ── PIX SECTION ── */
    .khl-pix-section {
      background: linear-gradient(135deg, rgba(255,200,0,0.05) 0%, rgba(255,100,0,0.03) 100%);
      border: 1px solid rgba(255,200,0,0.1);
      border-radius: 24px;
      padding: 32px 20px;
      display: flex; align-items: center; gap: 60px;
      max-width: 1200px; margin: 0 0 80px;
      flex-wrap: wrap;
      box-sizing: border-box;
      width: 100%;
    }
    .khl-pix-content { flex: 1; min-width: 280px; }
    .khl-pix-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 40px; font-weight: 800;
      line-height: 1.1; margin-bottom: 16px;
      background: linear-gradient(135deg, #FFE566 0%, #FFB300 60%, #FF8C00 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .khl-pix-desc {
      color: rgba(255,255,255,0.45);
      line-height: 1.7; font-size: 15px;
      margin-bottom: 32px;
    }
    .khl-pix-features {
      display: flex; flex-direction: column; gap: 12px;
    }
    .khl-pix-feat {
      display: flex; align-items: center; gap: 12px;
      font-size: 14px; color: rgba(255,255,255,0.6);
    }
    .khl-pix-feat::before {
      content: '✓';
      width: 20px; height: 20px;
      background: rgba(255,200,0,0.15);
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      color: #FFD700; font-size: 11px; font-weight: 700;
      flex-shrink: 0;
      text-align: center; line-height: 20px;
    }
    .khl-pix-visual {
      flex-shrink: 0;
      width: 200px; height: 200px;
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,200,0,0.15);
      border-radius: 20px;
      display: flex; align-items: center; justify-content: center;
      flex-direction: column; gap: 12px;
    }
    .khl-pix-visual span:first-child { font-size: 64px; }
    .khl-pix-visual span:last-child {
      font-size: 12px; color: rgba(255,255,255,0.3);
      letter-spacing: 1px; text-transform: uppercase;
    }

    /* ── CTA FINAL ── */
    .khl-final-cta {
      text-align: center;
      padding: 100px 24px;
      position: relative;
    }
    .khl-final-cta::before {
      content: '';
      position: absolute; inset: 0;
      background: radial-gradient(ellipse 40% 60% at 50% 50%, rgba(255,180,0,0.05) 0%, transparent 70%);
    }
    .khl-final-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: clamp(36px, 6vw, 64px);
      font-weight: 800; color: #fff;
      margin-bottom: 16px; position: relative;
    }
    .khl-final-sub {
      color: rgba(255,255,255,0.35);
      font-size: 16px; margin-bottom: 40px;
      position: relative;
    }

    /* ── FOOTER ── */
    .khl-footer {
      border-top: 1px solid rgba(255,255,255,0.04);
      padding: 32px 48px;
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 16px;
    }
    .khl-footer-logo {
      font-family: 'Rajdhani', sans-serif;
      font-size: 18px; font-weight: 800;
      letter-spacing: 2px; color: rgba(255,255,255,0.2);
      transition: color .2s;
    }
    .khl-footer-logo:hover { color: rgba(255,255,255,0.45); }
    .khl-footer-copy {
      font-size: 12px; color: rgba(255,255,255,0.15);
    }

    /* ── DIVIDER ── */
    .khl-divider {
      width: 100%; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,200,0,0.08), transparent);
      margin: 0;
    }

    @keyframes khl-fade-up {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes khl-rotate {
      from { transform: rotate(-30deg); }
      to { transform: rotate(330deg); }
    }

    @media (min-width: 768px) {
      .khl-section { padding: 100px 48px; }
      .khl-hero-stats { gap: 48px; }
      .khl-pix-section { padding: 60px; width: calc(100% - 96px); margin: 0 auto 100px; }
    }
    @media (max-width: 640px) {
      .khl-nav { padding: calc(env(safe-area-inset-top, 0px) + 16px) 20px 16px; }
      .khl-steps::before { display: none; }
      .khl-footer { padding: 24px; }
    }
    @media (max-width: 430px) {
      .khl-hero-sub { font-size: 15px; }
      .khl-btn-primary, .khl-btn-secondary { padding: 14px 28px; font-size: 14px; }
      .khl-stat-num { font-size: 28px; }
      .khl-pix-section { padding: 24px 16px; }
    }
  `;

  var styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  var landing = document.createElement('div');
  landing.id = 'kh-landing';
  landing.innerHTML = `
    <!-- NAV -->
    <nav class="khl-nav">
      <div class="khl-nav-logo">🔪 KNIFE HIT</div>
      <button class="khl-nav-btn" id="khl-nav-play">JOGAR AGORA</button>
    </nav>

    <!-- HERO -->
    <section class="khl-hero">
      <div class="khl-knife-bg">🔪</div>
      <div class="khl-badge">🎮 Jogo Online · Ganhe Coins Reais</div>
      <h1 class="khl-hero-title">JOGUE.<br><span>GANHE.</span><br>SAQUE.</h1>
      <p class="khl-hero-sub">
        O clássico Knife Hit com sistema de recompensas em dinheiro real.
        Acerte as facas, colete coins e saque via Pix instantâneo.
      </p>
      <div class="khl-hero-cta">
        <button class="khl-btn-primary" id="khl-hero-play">🎮 JOGAR GRÁTIS</button>
        <button class="khl-btn-secondary" id="khl-hero-scroll">Ver como funciona</button>
      </div>
      <div class="khl-hero-stats">
        <div class="khl-stat">
          <div class="khl-stat-num">+100</div>
          <div class="khl-stat-label">Coins de bônus</div>
        </div>
        <div class="khl-stat">
          <div class="khl-stat-num">10seg</div>
          <div class="khl-stat-label">Tempo de saque</div>
        </div>
        <div class="khl-stat">
          <div class="khl-stat-num">24/7</div>
          <div class="khl-stat-label">Online sempre</div>
        </div>
      </div>
    </section>

    <div class="khl-divider"></div>

    <!-- FEATURES -->
    <section class="khl-section" id="khl-features">
      <div class="khl-section-label">Por que jogar</div>
      <div class="khl-section-title">Tudo que você precisa<br>em um só <em>jogo</em></div>
      <div class="khl-features">
        <div class="khl-feature-card">
          <span class="khl-feature-icon">🪙</span>
          <div class="khl-feature-title">Coins Reais</div>
          <div class="khl-feature-desc">Cada partida rende coins que valem dinheiro real. Saque quando quiser via Pix sem burocracia.</div>
        </div>
        <div class="khl-feature-card">
          <span class="khl-feature-icon">🔪</span>
          <div class="khl-feature-title">Gameplay Viciante</div>
          <div class="khl-feature-desc">O clássico Knife Hit que você ama, agora com missões, recordes e rankings semanais com prêmios.</div>
        </div>
        <div class="khl-feature-card">
          <span class="khl-feature-icon">⚡</span>
          <div class="khl-feature-title">Pix Instantâneo</div>
          <div class="khl-feature-desc">Gere o QR Code, escaneie e o dinheiro cai na sua conta em segundos. Zero taxa, zero espera.</div>
        </div>
        <div class="khl-feature-card">
          <span class="khl-feature-icon">🛡️</span>
          <div class="khl-feature-title">100% Seguro</div>
          <div class="khl-feature-desc">Login com usuário e senha. Seus dados e coins protegidos com criptografia de ponta.</div>
        </div>
        <div class="khl-feature-card">
          <span class="khl-feature-icon">🏆</span>
          <div class="khl-feature-title">Ranking Global</div>
          <div class="khl-feature-desc">Dispute com jogadores do Brasil. Veja seu desempenho no placar e suba no ranking.</div>
        </div>
        <div class="khl-feature-card">
          <span class="khl-feature-icon">🤝</span>
          <div class="khl-feature-title">Programa de Afiliados</div>
          <div class="khl-feature-desc">Indique amigos e ganhe 50 coins por cada cadastro. Sem limite de indicações.</div>
        </div>
      </div>
    </section>

    <div class="khl-divider"></div>

    <!-- HOW IT WORKS -->
    <section class="khl-section">
      <div class="khl-section-label">Como funciona</div>
      <div class="khl-section-title">Em 4 passos você já<br>está <em>ganhando</em></div>
      <div class="khl-steps">
        <div class="khl-step">
          <div class="khl-step-num">1</div>
          <div class="khl-step-title">Crie sua conta</div>
          <div class="khl-step-desc">Cadastro em 30 segundos com usuário, celular e senha. Sem cartão de crédito.</div>
        </div>
        <div class="khl-step">
          <div class="khl-step-num">2</div>
          <div class="khl-step-title">Jogue e colete</div>
          <div class="khl-step-desc">Acerte facas no alvo, desvie dos obstáculos e colete coins a cada partida.</div>
        </div>
        <div class="khl-step">
          <div class="khl-step-num">3</div>
          <div class="khl-step-title">Acumule coins</div>
          <div class="khl-step-desc">Multiplique seus coins comprando pacotes com Pix ou ganhando em torneios.</div>
        </div>
        <div class="khl-step">
          <div class="khl-step-num">4</div>
          <div class="khl-step-title">Saque via Pix</div>
          <div class="khl-step-desc">Converta coins em reais e receba instantaneamente no seu banco, qualquer hora.</div>
        </div>
      </div>
    </section>

    <!-- PIX SECTION -->
    <div class="khl-pix-section">
      <div class="khl-pix-content">
        <div class="khl-section-label">Pagamentos</div>
        <div class="khl-pix-title">Pix rápido,<br>seguro e sem taxa</div>
        <p class="khl-pix-desc">
          Integração direta com o sistema bancário brasileiro.
          Compre coins ou saque seus ganhos com Pix instantâneo 24 horas por dia.
        </p>
        <div class="khl-pix-features">
          <div class="khl-pix-feat">Transferência em menos de 10 segundos</div>
          <div class="khl-pix-feat">Disponível 24h, 7 dias por semana</div>
          <div class="khl-pix-feat">Zero taxa para saques acima de R$10</div>
          <div class="khl-pix-feat">QR Code gerado automaticamente</div>
        </div>
      </div>
      <div class="khl-pix-visual">
        <span>📱⚡</span>
        <span>Pix Instantâneo</span>
      </div>
    </div>

    <!-- FINAL CTA -->
    <section class="khl-final-cta">
      <div class="khl-final-title">Pronto para<br>jogar e ganhar?</div>
      <div class="khl-final-sub">Cadastro grátis · +100 coins de bônus · Pix instantâneo</div>
      <button class="khl-btn-primary" id="khl-final-play" style="font-size:18px;padding:20px 64px">
        🎮 COMEÇAR AGORA
      </button>
    </section>

    <!-- FOOTER -->
    <div class="khl-divider"></div>
    <footer class="khl-footer" style="flex-direction:column;gap:12px;text-align:center">
      <div style="font-size:10px;color:rgba(255,200,0,0.45);letter-spacing:0.5px;max-width:520px">
        ⚠️ Jogue com responsabilidade · Apenas para maiores de 18 anos · Se o jogo estiver afetando sua vida, busque ajuda: <strong>0800 722 8400</strong>
      </div>
      <div style="display:flex;gap:32px;align-items:center;justify-content:center;flex-wrap:wrap">
        <a class="khl-footer-logo" href="#" style="text-decoration:none">🔪 KNIFE HIT</a>
        <div class="khl-footer-copy">© 2026 Knife Hit · Todos os direitos reservados</div>
      </div>
      <div style="display:flex;gap:20px;align-items:center;justify-content:center;flex-wrap:wrap">
        <a href="#" style="font-size:11px;color:rgba(255,255,255,0.2);text-decoration:none;transition:color .2s" onmouseover="this.style.color='rgba(255,255,255,0.5)'" onmouseout="this.style.color='rgba(255,255,255,0.2)'">Termos de Uso</a>
        <span style="color:rgba(255,255,255,0.08)">·</span>
        <a href="#" style="font-size:11px;color:rgba(255,255,255,0.2);text-decoration:none;transition:color .2s" onmouseover="this.style.color='rgba(255,255,255,0.5)'" onmouseout="this.style.color='rgba(255,255,255,0.2)'">Política de Privacidade</a>
        <span style="color:rgba(255,255,255,0.08)">·</span>
        <a href="#" style="font-size:11px;color:rgba(255,255,255,0.2);text-decoration:none;transition:color .2s" onmouseover="this.style.color='rgba(255,255,255,0.5)'" onmouseout="this.style.color='rgba(255,255,255,0.2)'">Contato</a>
      </div>
    </footer>
  `;

  document.body.appendChild(landing);

  // ── CTAs → abre auth overlay ──
  function goPlay() {
    landing.classList.add('hidden');
    localStorage.setItem(SEEN_KEY, '1');
    // Aguardar auth.js criar o overlay (máx 50 tentativas × 50ms = 2.5s)
    var _authAttempts = 0;
    function showAuth() {
      var overlay = document.getElementById('kh-auth-overlay');
      if (overlay) {
        overlay.classList.remove('hidden');
      } else if (++_authAttempts < 50) {
        setTimeout(showAuth, 50);
      }
    }
    showAuth();
  }

  document.getElementById('khl-nav-play').addEventListener('click', goPlay);
  document.getElementById('khl-hero-play').addEventListener('click', goPlay);
  document.getElementById('khl-final-play').addEventListener('click', goPlay);

  // Scroll suave para features
  document.getElementById('khl-hero-scroll').addEventListener('click', function () {
    document.getElementById('khl-features').scrollIntoView({ behavior: 'smooth' });
  });

})();
