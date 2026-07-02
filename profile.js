/**
 * Knife Hit — Profile Pages
 * Páginas full-screen de perfil, afiliados, histórico, depósito e saque.
 * Expostas via window.KH_PROFILE para auth.js conectar.
 */
(function() {
  'use strict';

  var API = (window.KH_CONFIG && window.KH_CONFIG.apiUrl) || 'http://localhost:5001';

  // ── CSS base (injetado uma vez) ───────────────────────────
  var style = document.createElement('style');
  style.textContent = `
    /* ── Página full-screen ── */
    .kh-page {
      position: fixed; inset: 0; z-index: 99997;
      background: linear-gradient(180deg, #110d00 0%, #070400 100%);
      transform: translateX(100%);
      transition: transform .32s cubic-bezier(0.32, 0.72, 0, 1);
      will-change: transform;
      display: flex; flex-direction: column;
      font-family: 'Inter', sans-serif; color: #fff;
      overflow: hidden;
    }
    .kh-page.open { transform: translateX(0); }

    .kh-page-header {
      display: flex; align-items: center; gap: 14px;
      padding: 12px 16px; min-height: 56px;
      border-bottom: 1px solid rgba(255,185,0,0.1);
      background: rgba(0,0,0,0.3); flex-shrink: 0;
    }
    .kh-back-btn {
      width: 38px; height: 38px; border-radius: 50%;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.7); font-size: 18px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; flex-shrink: 0;
      transition: background .15s;
    }
    .kh-back-btn:active { background: rgba(255,255,255,0.12); }
    .kh-page-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 700; color: #FFD700;
      letter-spacing: 0.5px;
    }
    .kh-page-body {
      flex: 1; overflow-y: auto;
      padding: 20px 16px calc(32px + env(safe-area-inset-bottom, 0px));
    }

    /* ── Seção card ── */
    .kh-section {
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.07);
      border-radius: 14px;
      margin-bottom: 14px;
      overflow: hidden;
    }
    .kh-section-title {
      font-size: 10px; font-weight: 700;
      color: rgba(255,255,255,0.25);
      letter-spacing: 2px; text-transform: uppercase;
      padding: 14px 16px 8px;
    }

    /* ── Hero de perfil ── */
    .kh-profile-hero {
      display: flex; flex-direction: column; align-items: center;
      padding: 28px 16px 20px;
    }
    .kh-profile-avatar {
      width: 72px; height: 72px; border-radius: 50%;
      background: linear-gradient(135deg, #FFD700, #FF8C00);
      display: flex; align-items: center; justify-content: center;
      font-family: 'Rajdhani', sans-serif;
      font-size: 34px; font-weight: 800; color: #1a0a00;
      border: 3px solid #FFD700;
      box-shadow: 0 0 28px rgba(255,180,0,0.5), 0 0 0 5px rgba(255,215,0,0.15);
      margin-bottom: 12px;
    }
    .kh-profile-name {
      font-family: 'Rajdhani', sans-serif;
      font-size: 26px; font-weight: 800; color: #fff;
      letter-spacing: 0.5px; margin-bottom: 4px;
    }
    .kh-profile-badge {
      font-size: 11px; font-weight: 700;
      background: rgba(255,180,0,0.12);
      border: 1px solid rgba(255,180,0,0.35);
      color: #FFB300; border-radius: 20px;
      padding: 3px 12px; letter-spacing: 1.5px;
      animation: kh-badge-glow 2.5s ease-in-out infinite;
    }
    @keyframes kh-badge-glow {
      0%,100% { box-shadow: 0 0 6px rgba(255,180,0,0.2); }
      50%      { box-shadow: 0 0 12px rgba(255,180,0,0.45); border-color: rgba(255,180,0,0.6); }
    }

    /* ── Stats row ── */
    .kh-stats-row {
      display: grid; grid-template-columns: repeat(3, 1fr);
      gap: 1px; background: rgba(255,255,255,0.07);
      border-top: 1px solid rgba(255,255,255,0.07);
    }
    .kh-stat-cell {
      background: rgba(255,215,0,0.05);
      border-top: 1px solid rgba(255,215,0,0.08);
      padding: 14px 8px; text-align: center;
    }
    .kh-stat-val {
      font-family: 'Rajdhani', sans-serif;
      font-size: 22px; font-weight: 800; color: #FFD700;
      display: block; margin-bottom: 2px;
    }
    .kh-stat-lbl {
      font-size: 10px; color: rgba(255,255,255,0.3);
      letter-spacing: 1px; text-transform: uppercase;
    }

    /* ── Row item (usado em várias páginas) ── */
    .kh-row-item {
      display: flex; align-items: center; gap: 12px;
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      cursor: pointer;
      transition: background .15s;
    }
    .kh-row-item:last-child { border-bottom: none; }
    .kh-row-item:active { background: rgba(255,255,255,0.04); }
    .kh-row-icon { font-size: 20px; width: 28px; text-align: center; flex-shrink: 0; }
    .kh-row-label { flex: 1; font-size: 15px; font-weight: 500; color: rgba(255,255,255,0.85); }
    .kh-row-arrow { font-size: 18px; color: rgba(255,255,255,0.2); }

    /* ── Form inline (trocar senha) ── */
    .kh-form-block {
      padding: 0 16px 16px; display: none;
    }
    .kh-form-block.open { display: block; }
    .kh-field { margin-bottom: 10px; }
    .kh-field label {
      display: block; font-size: 10px;
      color: rgba(255,255,255,0.35);
      letter-spacing: 1.5px; text-transform: uppercase;
      margin-bottom: 5px;
    }
    .kh-field input, .kh-field select {
      width: 100%; padding: 11px 14px;
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; color: #fff;
      font-size: 14px; font-family: 'Inter', sans-serif;
      outline: none; transition: border-color .2s;
      -webkit-appearance: none;
    }
    .kh-field input:focus, .kh-field select:focus {
      border-color: rgba(255,180,0,0.5);
    }
    .kh-form-err { font-size: 12px; color: #f87171; min-height: 16px; margin-bottom: 8px; }
    .kh-form-ok  { font-size: 12px; color: #4ade80; min-height: 16px; margin-bottom: 8px; }

    /* ── Botões ── */
    .kh-btn-gold {
      width: 100%; padding: 14px;
      background: linear-gradient(135deg, #FFD700, #FF8C00);
      border: none; border-radius: 12px;
      font-family: 'Rajdhani', sans-serif;
      font-size: 16px; font-weight: 800; color: #1a0a00;
      letter-spacing: 1px; cursor: pointer;
      transition: opacity .2s, transform .2s, box-shadow .2s; margin-top: 4px;
    }
    .kh-btn-gold:disabled { opacity: .4; cursor: default; }
    .kh-btn-gold:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(255,180,0,.4); opacity: .95; }
    .kh-btn-gold:not(:disabled):active { transform: translateY(0); }
    .kh-btn-ghost {
      width: 100%; padding: 12px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 12px; color: rgba(255,255,255,0.6);
      font-size: 14px; font-weight: 500; cursor: pointer;
      transition: background .15s; margin-top: 8px;
      font-family: 'Inter', sans-serif;
    }
    .kh-btn-ghost:active { background: rgba(255,255,255,0.08); }

    /* ── Tabs (Histórico) ── */
    .kh-tabs-bar {
      display: flex; gap: 0;
      background: rgba(0,0,0,0.2);
      border-bottom: 1px solid rgba(255,255,255,0.07);
      flex-shrink: 0;
    }
    .kh-tab-btn {
      flex: 1; padding: 13px 4px;
      background: transparent; border: none;
      color: rgba(255,255,255,0.3);
      font-size: 12px; font-weight: 600;
      letter-spacing: 0.5px; cursor: pointer;
      border-bottom: 2px solid transparent;
      transition: all .2s;
      font-family: 'Inter', sans-serif;
      min-height: 44px;
    }
    .kh-tab-btn:hover:not(.active) { color: rgba(255,255,255,0.6); }
    .kh-tab-btn:active { transform: scale(0.97); }
    .kh-tab-btn.active {
      color: #FFD700;
      border-bottom-color: #FFD700;
      background: rgba(255,215,0,0.05);
    }
    .kh-tab-panel { display: none; }
    .kh-tab-panel.active { display: block; }

    /* ── Histórico items ── */
    .kh-hist-item {
      display: flex; align-items: center; gap: 10px;
      padding: 12px 0;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .kh-hist-item:last-child { border-bottom: none; }
    .kh-hist-icon { font-size: 20px; flex-shrink: 0; }
    .kh-hist-info { flex: 1; min-width: 0; }
    .kh-hist-main { font-size: 14px; font-weight: 500; color: rgba(255,255,255,0.85); }
    .kh-hist-sub  { font-size: 11px; color: rgba(255,255,255,0.3); margin-top: 1px; }
    .kh-hist-right { text-align: right; flex-shrink: 0; }
    .kh-hist-val  { font-size: 13px; font-weight: 700; }
    .kh-hist-date { font-size: 10px; color: rgba(255,255,255,0.25); margin-top: 1px; }
    .kh-hist-win  { color: #4ade80; }
    .kh-hist-lose { color: #f87171; }
    .kh-hist-pend { color: #FFB300; }

    /* ── Afiliados hero ── */
    .kh-aff-hero-block {
      background: linear-gradient(135deg, rgba(255,180,0,0.1), rgba(255,100,0,0.06));
      border: 1px solid rgba(255,180,0,0.22);
      border-radius: 14px; padding: 20px 16px;
      text-align: center; margin-bottom: 14px;
      position: relative; overflow: hidden;
    }
    .kh-aff-hero-block::after {
      content: '';
      position: absolute; top: 0; left: -100%;
      width: 60%; height: 100%;
      background: linear-gradient(90deg, transparent, rgba(255,215,0,0.07), transparent);
      animation: kh-shimmer 3s ease-in-out infinite;
    }
    @keyframes kh-shimmer {
      0%   { left: -100%; }
      100% { left: 200%; }
    }
    .kh-aff-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 28px; font-weight: 800; color: #fff; margin-bottom: 4px;
    }
    .kh-aff-sub { font-size: 13px; color: rgba(255,255,255,0.4); line-height: 1.5; }
    .kh-aff-sub b { color: #FFD700; }
    .kh-code-box {
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,200,0,0.2);
      border-radius: 12px; padding: 16px;
      text-align: center; margin-bottom: 10px;
    }
    .kh-code-lbl {
      font-size: 9px; color: rgba(255,200,0,0.4);
      letter-spacing: 3px; text-transform: uppercase; margin-bottom: 4px;
    }
    .kh-code-val {
      font-family: 'Rajdhani', sans-serif;
      font-size: 32px; font-weight: 800; color: #FFD700; letter-spacing: 4px;
      overflow-wrap: break-word; word-break: break-all;
      animation: kh-code-pulse 2.8s ease-in-out infinite;
    }
    @keyframes kh-code-pulse {
      0%,100% { text-shadow: 0 0 8px rgba(255,215,0,0.3); }
      50%      { text-shadow: 0 0 20px rgba(255,215,0,0.7), 0 0 40px rgba(255,180,0,0.3); }
    }
    .kh-link-row { display: flex; gap: 8px; margin-bottom: 10px; }
    .kh-link-input {
      flex: 1; padding: 11px 12px;
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; color: rgba(255,255,255,0.45);
      font-size: 12px; font-family: 'Inter', sans-serif;
      outline: none; min-width: 0;
    }
    .kh-copy-btn {
      padding: 11px 16px;
      background: linear-gradient(135deg, #FFD700, #FFA000);
      border: none; border-radius: 10px;
      font-size: 13px; font-weight: 700; color: #1a0a00;
      cursor: pointer; font-family: 'Rajdhani', sans-serif;
      letter-spacing: 1px; white-space: nowrap; flex-shrink: 0;
      transition: transform .15s, box-shadow .15s, background .2s;
    }
    .kh-copy-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(255,180,0,.35); }
    .kh-copy-btn:active { transform: translateY(0); }
    .kh-copy-btn.copied {
      background: linear-gradient(135deg, #4ade80, #22c55e);
      color: #052e0f;
    }
    .kh-aff-stat {
      text-align: center;
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 700; color: #fff;
      padding: 6px 0;
    }
    .kh-aff-stat span { color: #FFD700; font-size: 28px; }
    .kh-how-step {
      display: flex; align-items: flex-start; gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .kh-how-step:last-child { border-bottom: none; }
    .kh-step-num {
      width: 26px; height: 26px; border-radius: 50%;
      background: rgba(255,180,0,0.12);
      border: 1px solid rgba(255,180,0,0.25);
      color: #FFB300; font-size: 12px; font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; margin-top: 1px;
    }
    .kh-step-text { font-size: 14px; color: rgba(255,255,255,0.7); line-height: 1.5; }
    .kh-step-text b { color: #FFD700; }

    /* ── Depositar / Sacar ── */
    .kh-amount-presets {
      display: grid; grid-template-columns: repeat(4, 1fr);
      gap: 8px; margin-bottom: 14px;
    }
    @media (max-width: 400px) {
      .kh-amount-presets { grid-template-columns: repeat(2, 1fr); }
    }
    .kh-preset-btn {
      padding: 10px 4px; border-radius: 10px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.7); font-size: 14px; font-weight: 600;
      cursor: pointer; text-align: center;
      transition: all .15s; font-family: 'Inter', sans-serif;
    }
    .kh-preset-btn:hover:not(.selected) { background: rgba(255,215,0,0.1); border-color: rgba(255,215,0,0.35); color: #FFD700; }
    .kh-preset-btn:active { transform: scale(0.96); }
    .kh-preset-btn.selected {
      background: rgba(255,180,0,0.12);
      border-color: rgba(255,180,0,0.4);
      color: #FFD700;
    }
    .kh-convert-hint {
      text-align: center; font-size: 12px;
      color: rgba(255,180,0,0.6); margin-bottom: 14px;
    }
    .kh-convert-hint b { color: #FFD700; font-size: 15px; }

    /* ── QR Code ── */
    .kh-qr-block {
      text-align: center; padding: 10px 0 14px;
    }
    .kh-qr-block img {
      width: 200px; height: 200px;
      border-radius: 12px; border: 2px solid rgba(255,215,0,0.35);
      box-shadow: 0 0 20px rgba(255,215,0,0.12);
      margin-bottom: 12px;
    }
    .kh-qr-code-box {
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; padding: 12px 14px;
      font-size: 11px; color: rgba(255,255,255,0.4);
      word-break: break-all; line-height: 1.5;
      text-align: left; margin-bottom: 10px;
    }

    /* ── Status / Waiting ── */
    .kh-status-block {
      text-align: center; padding: 32px 0;
    }
    .kh-spinner {
      width: 48px; height: 48px; border-radius: 50%;
      border: 3px solid rgba(255,180,0,0.3);
      border-top-color: #FFD700;
      animation: kh-spin .8s linear infinite;
      will-change: transform;
      margin: 0 auto 16px;
    }
    @keyframes kh-spin { to { transform: rotate(360deg); } }
    .kh-status-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 22px; font-weight: 700; color: #fff; margin-bottom: 6px;
    }
    .kh-status-sub { font-size: 13px; color: rgba(255,255,255,0.35); line-height: 1.5; }

    /* ── Sucesso ── */
    .kh-success-block {
      text-align: center; padding: 32px 0;
    }
    .kh-success-icon { font-size: 56px; margin-bottom: 12px; }
    .kh-success-title {
      font-family: 'Rajdhani', sans-serif;
      font-size: 28px; font-weight: 800; color: #4ade80; margin-bottom: 6px;
    }
    .kh-success-val {
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 700; color: #FFD700; margin-bottom: 14px;
    }

    /* ── Empty state ── */
    .kh-empty {
      text-align: center; padding: 40px 20px;
      color: rgba(255,255,255,0.2); font-size: 14px;
    }
    .kh-empty-icon { font-size: 36px; margin-bottom: 10px; }

    /* ── Info member since ── */
    .kh-member-since {
      font-size: 12px; color: rgba(255,255,255,0.25);
      text-align: center; padding: 12px 0 4px;
    }

    /* ── Confirmação saque ── */
    .kh-confirm-block {
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 12px; padding: 16px; margin-bottom: 14px;
    }
    .kh-confirm-row {
      display: flex; justify-content: space-between;
      padding: 6px 0; font-size: 14px;
    }
    .kh-confirm-row span:first-child { color: rgba(255,255,255,0.4); flex-shrink: 0; }
    .kh-confirm-row span:last-child  { color: #fff; font-weight: 600; word-break: break-all; overflow-wrap: break-word; max-width: 65%; text-align: right; }
    .kh-warning-box {
      background: rgba(255,100,0,0.08);
      border: 1px solid rgba(255,100,0,0.2);
      border-radius: 10px; padding: 10px 14px;
      font-size: 12px; color: rgba(255,200,100,0.7);
      line-height: 1.5; margin-bottom: 14px;
    }
  `;
  document.head.appendChild(style);

  // ── Helpers ──────────────────────────────────────────────

  function getToken() {
    if (window.KH_AUTH && window.KH_AUTH.token) return window.KH_AUTH.token;
    return localStorage.getItem('kh_token') || '';
  }

  function apiFetch(method, path, body) {
    var opts = {
      method: method,
      headers: { 'Authorization': 'Bearer ' + getToken() }
    };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(API + path, opts).then(function(r) { return r.json().then(function(d) { return { status: r.status, data: d }; }); });
  }

  function fmt(ts) {
    if (!ts) return '—';
    var d = new Date(ts.replace ? ts.replace(' ', 'T') : ts);
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function fmtCoins(n) {
    return Number(n || 0).toLocaleString('pt-BR');
  }

  function fmtBRL(n) {
    return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function coinIcon() {
    return '<span style="font-size:16px;vertical-align:middle;margin-right:2px">🪙</span>';
  }

  // ── openPage / closePage ─────────────────────────────────

  function openPage(id, buildFn) {
    var existing = document.getElementById(id);
    if (existing) existing.parentNode.removeChild(existing);
    var el = document.createElement('div');
    el.id = id;
    el.className = 'kh-page';
    buildFn(el);
    document.body.appendChild(el);
    // Esconde overlay de aposta enquanto página de perfil estiver aberta
    var betOverlay = document.getElementById('kh-bet-overlay');
    if (betOverlay) betOverlay.style.display = 'none';
    requestAnimationFrame(function() {
      requestAnimationFrame(function() { el.classList.add('open'); });
    });
  }

  function closePage(id) {
    var el = document.getElementById(id);
    if (!el) return;
    // Dispara evento customizado para que handlers internos limpem timers/pollings
    el.dispatchEvent(new CustomEvent('kh-page-close'));
    el.classList.remove('open');
    setTimeout(function() {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (!document.querySelector('.kh-page.open')) {
        var betOverlay = document.getElementById('kh-bet-overlay');
        if (betOverlay) betOverlay.style.display = '';
      }
    }, 350);
  }

  function makeHeader(title, pageId) {
    var h = document.createElement('div');
    h.className = 'kh-page-header';
    h.innerHTML = '<button class="kh-back-btn" id="' + pageId + '-back"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg></button>' +
                  '<div class="kh-page-title">' + title + '</div>';
    h.querySelector('.kh-back-btn').addEventListener('click', function() { closePage(pageId); });
    return h;
  }

  function makeBody() {
    var b = document.createElement('div');
    b.className = 'kh-page-body';
    return b;
  }

  // ── showToast (reutilizável aqui também) ──────────────────
  function showToast(msg) {
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%) translateY(20px);z-index:999999;background:rgba(20,14,0,0.95);border:1px solid rgba(255,180,0,0.25);border-radius:12px;padding:10px 22px;font-family:Inter,sans-serif;font-size:14px;color:rgba(255,255,255,0.85);opacity:0;transition:opacity .25s,transform .25s;white-space:nowrap;box-shadow:0 4px 20px rgba(0,0,0,0.6);pointer-events:none;';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function() { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; }, 10);
    setTimeout(function() {
      t.style.opacity = '0';
      setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
    }, 2500);
  }

  // ════════════════════════════════════════════════════════
  // PÁGINA 1 — MEU PERFIL
  // ════════════════════════════════════════════════════════

  function openProfile() {
    openPage('kh-page-profile', function(el) {
      el.appendChild(makeHeader('Meu Perfil', 'kh-page-profile'));
      var body = makeBody();
      body.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.2);padding:40px 0">Carregando...</div>';
      el.appendChild(body);

      Promise.all([
        apiFetch('GET', '/api/user/profile'),
        apiFetch('GET', '/api/game/sessions')
      ]).then(function(results) {
        var profile = results[0].data;
        var sessions = results[1].data;
        var letter = (profile.username || '?')[0].toUpperCase();
        var totalGames = sessions.total || 0;
        var memberSince = fmt(profile.created_at).split(' ')[0];

        body.innerHTML =
          // Hero
          '<div class="kh-profile-hero">' +
            '<div class="kh-profile-avatar">' + letter + '</div>' +
            '<div class="kh-profile-name">' + escapeHtml(profile.username) + '</div>' +
            '<div class="kh-profile-badge">LV 1 · JOGADOR</div>' +
          '</div>' +

          // Stats
          '<div class="kh-section" style="margin-bottom:14px">' +
            '<div class="kh-stats-row">' +
              '<div class="kh-stat-cell"><span class="kh-stat-val"><span style="font-size:16px;vertical-align:middle;margin-right:4px">🪙</span>' + fmtCoins(profile.coins) + '</span><span class="kh-stat-lbl">Saldo</span></div>' +
              '<div class="kh-stat-cell"><span class="kh-stat-val">' + fmtCoins(profile.total_coins_earned) + '</span><span class="kh-stat-lbl">Total Ganho</span></div>' +
              '<div class="kh-stat-cell"><span class="kh-stat-val">' + totalGames + '</span><span class="kh-stat-lbl">Partidas</span></div>' +
            '</div>' +
          '</div>' +

          // Trocar senha
          '<div class="kh-section">' +
            '<div class="kh-row-item" id="kh-pw-toggle">' +
              '<span class="kh-row-icon">🔒</span>' +
              '<span class="kh-row-label">Trocar senha</span>' +
              '<span class="kh-row-arrow" id="kh-pw-arrow">›</span>' +
            '</div>' +
            '<div class="kh-form-block" id="kh-pw-form">' +
              '<div class="kh-field"><label>Senha Atual</label><input type="password" id="kh-pw-cur" placeholder="••••••"></div>' +
              '<div class="kh-field"><label>Nova Senha</label><input type="password" id="kh-pw-new" placeholder="••••••"></div>' +
              '<div class="kh-field"><label>Confirmar Nova Senha</label><input type="password" id="kh-pw-new2" placeholder="••••••"></div>' +
              '<div class="kh-form-err" id="kh-pw-err"></div>' +
              '<div class="kh-form-ok" id="kh-pw-ok"></div>' +
              '<button class="kh-btn-gold" id="kh-pw-save">SALVAR SENHA</button>' +
            '</div>' +
          '</div>' +

          // Membro desde
          '<div class="kh-member-since">Membro desde ' + memberSince + '</div>';

        // Toggle form de senha
        body.querySelector('#kh-pw-toggle').addEventListener('click', function() {
          var form  = body.querySelector('#kh-pw-form');
          var arrow = body.querySelector('#kh-pw-arrow');
          var open  = form.classList.toggle('open');
          arrow.textContent = open ? '⌄' : '›';
        });

        // Salvar senha
        body.querySelector('#kh-pw-save').addEventListener('click', function() {
          var cur   = body.querySelector('#kh-pw-cur').value;
          var nw    = body.querySelector('#kh-pw-new').value;
          var nw2   = body.querySelector('#kh-pw-new2').value;
          var errEl = body.querySelector('#kh-pw-err');
          var okEl  = body.querySelector('#kh-pw-ok');
          errEl.textContent = ''; okEl.textContent = '';
          if (!cur || !nw || !nw2) { errEl.textContent = 'Preencha todos os campos'; return; }
          if (nw !== nw2) { errEl.textContent = 'Senhas não conferem'; return; }
          if (nw.length < 8) { errEl.textContent = 'Nova senha muito curta (mínimo 8 caracteres)'; return; }
          var btn = body.querySelector('#kh-pw-save');
          btn.disabled = true;
          apiFetch('PUT', '/api/user/password', { current_password: cur, new_password: nw })
            .then(function(r) {
              if (r.status === 200) {
                okEl.textContent = 'Senha alterada com sucesso!';
                body.querySelector('#kh-pw-cur').value = '';
                body.querySelector('#kh-pw-new').value = '';
                body.querySelector('#kh-pw-new2').value = '';
              } else {
                errEl.textContent = r.data.error || 'Erro ao salvar';
              }
              btn.disabled = false;
            }).catch(function() {
              errEl.textContent = 'Erro de conexão. Tente novamente.';
              btn.disabled = false;
            });
        });

      }).catch(function() {
        body.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">⚠️</div>Erro ao carregar perfil</div>';
      });
    });
  }

  // ════════════════════════════════════════════════════════
  // PÁGINA 2 — AFILIADOS
  // ════════════════════════════════════════════════════════

  function openAffiliate() {
    openPage('kh-page-affiliate', function(el) {
      el.appendChild(makeHeader('Afiliados', 'kh-page-affiliate'));
      var body = makeBody();
      body.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.2);padding:40px 0">Carregando...</div>';
      el.appendChild(body);

      apiFetch('GET', '/api/user/referrals').then(function(r) {
        var data = r.data;
        var code = data.ref_code || '';
        var link = data.link || (window.location.origin + '/?ref=' + code);
        var count = data.count || 0;

        body.innerHTML =
          // Hero
          '<div class="kh-aff-hero-block">' +
            '<div class="kh-aff-title">🤝 Indique e Ganhe!</div>' +
            '<div class="kh-aff-sub">Compartilhe seu link. Para cada amigo que criar uma conta, você ganha <b>50 coins</b>.</div>' +
          '</div>' +

          // Código
          '<div class="kh-code-box">' +
            '<div class="kh-code-lbl">Seu código</div>' +
            '<div class="kh-code-val">' + escapeHtml(code) + '</div>' +
          '</div>' +

          // Link + copiar
          '<div class="kh-link-row">' +
            '<input class="kh-link-input" id="kh-aff-link" value="' + link.replace(/"/g, '&quot;') + '" readonly>' +
            '<button class="kh-copy-btn" id="kh-aff-copy">Copiar</button>' +
          '</div>' +

          // Stats
          '<div class="kh-section" style="margin-bottom:14px">' +
            '<div class="kh-section-title">Resultado</div>' +
            '<div class="kh-aff-stat"><span>' + count + '</span> amigo' + (count !== 1 ? 's' : '') + ' indicado' + (count !== 1 ? 's' : '') + '</div>' +
            '<div class="kh-aff-stat" style="font-size:15px;color:rgba(255,255,255,0.3);padding-bottom:12px">+<span style="font-size:20px">' + fmtCoins(count * 50) + '</span> coins ganhos</div>' +
          '</div>' +

          // Como funciona
          '<div class="kh-section">' +
            '<div class="kh-section-title">Como funciona</div>' +
            '<div style="padding:4px 16px 12px">' +
              '<div class="kh-how-step"><div class="kh-step-num">1</div><div class="kh-step-text">Copie seu link e <b>compartilhe</b> com amigos</div></div>' +
              '<div class="kh-how-step"><div class="kh-step-num">2</div><div class="kh-step-text">Seu amigo <b>cria uma conta</b> usando seu link</div></div>' +
              '<div class="kh-how-step"><div class="kh-step-num">3</div><div class="kh-step-text">Você recebe <b>50 coins</b> automaticamente</div></div>' +
            '</div>' +
          '</div>';

        // Copiar link
        body.querySelector('#kh-aff-copy').addEventListener('click', function() {
          var btn = this;
          var val = body.querySelector('#kh-aff-link').value;
          function flashCopied() {
            btn.textContent = '✓ Copiado';
            btn.classList.add('copied');
            setTimeout(function() { btn.textContent = 'Copiar'; btn.classList.remove('copied'); }, 1800);
          }
          if (navigator.clipboard) {
            navigator.clipboard.writeText(val).then(function() { flashCopied(); showToast('Link copiado! 🎉'); }).catch(function() { showToast('Não foi possível copiar. Copie manualmente.'); });
          } else {
            body.querySelector('#kh-aff-link').select();
            document.execCommand('copy');
            flashCopied(); showToast('Link copiado! 🎉');
          }
        });

      }).catch(function() {
        body.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">⚠️</div>Erro ao carregar</div>';
      });
    });
  }

  // ════════════════════════════════════════════════════════
  // PÁGINA 3 — HISTÓRICO
  // ════════════════════════════════════════════════════════

  function openHistory() {
    openPage('kh-page-history', function(el) {
      el.appendChild(makeHeader('Histórico', 'kh-page-history'));

      // Tabs bar
      var tabsBar = document.createElement('div');
      tabsBar.className = 'kh-tabs-bar';
      tabsBar.innerHTML =
        '<button class="kh-tab-btn active" data-tab="bets">🎲 Apostas</button>' +
        '<button class="kh-tab-btn" data-tab="deposits">💰 Depósitos</button>' +
        '<button class="kh-tab-btn" data-tab="games">🎯 Partidas</button>';
      el.appendChild(tabsBar);

      var body = makeBody();
      body.innerHTML =
        '<div class="kh-tab-panel active" id="kh-hist-bets">'+
          '<div style="text-align:center;color:rgba(255,255,255,0.2);padding:40px 0">Carregando...</div>'+
        '</div>' +
        '<div class="kh-tab-panel" id="kh-hist-deposits">'+
          '<div style="text-align:center;color:rgba(255,255,255,0.2);padding:40px 0">Carregando...</div>'+
        '</div>' +
        '<div class="kh-tab-panel" id="kh-hist-games">'+
          '<div style="text-align:center;color:rgba(255,255,255,0.2);padding:40px 0">Carregando...</div>'+
        '</div>';
      el.appendChild(body);

      // Tab switching
      tabsBar.querySelectorAll('.kh-tab-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          tabsBar.querySelectorAll('.kh-tab-btn').forEach(function(b) { b.classList.remove('active'); });
          body.querySelectorAll('.kh-tab-panel').forEach(function(p) { p.classList.remove('active'); });
          btn.classList.add('active');
          body.querySelector('#kh-hist-' + btn.getAttribute('data-tab')).classList.add('active');
        });
      });

      // Carrega as 3 tabs em paralelo
      Promise.all([
        apiFetch('GET', '/api/bet/history'),
        apiFetch('GET', '/api/user/transactions'),
        apiFetch('GET', '/api/game/sessions')
      ]).then(function(results) {
        var bets     = (results[0].data.items || []);
        var deposits = (results[1].data.items || []);
        var games    = (results[2].data.items || []);

        // Apostas
        var betsEl = body.querySelector('#kh-hist-bets');
        if (!bets.length) {
          betsEl.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">🎲</div>Nenhuma aposta ainda</div>';
        } else {
          betsEl.innerHTML = bets.map(function(b) {
            var won  = b.status === 'won';
            var lost = b.status === 'lost';
            var valClass = won ? 'kh-hist-win' : (lost ? 'kh-hist-lose' : 'kh-hist-pend');
            var valText  = won  ? '+' + fmtCoins(b.profit) + ' ' + coinIcon()
                         : lost ? '-' + fmtCoins(b.amount) + ' ' + coinIcon()
                                : '⏳ Pendente';
            return '<div class="kh-hist-item">' +
              '<div class="kh-hist-icon">🎲</div>' +
              '<div class="kh-hist-info">' +
                '<div class="kh-hist-main">' + fmtCoins(b.amount) + ' coins · ' + escapeHtml((b.mode === 'demo' || b.mode === 'normal') ? b.mode.toUpperCase() : 'NORMAL') + '</div>' +
                '<div class="kh-hist-sub">Stage ' + (b.stage_reached || 0) + ' · x' + Number(b.multiplier || 1).toFixed(2) + '</div>' +
              '</div>' +
              '<div class="kh-hist-right">' +
                '<div class="kh-hist-val ' + valClass + '">' + valText + '</div>' +
                '<div class="kh-hist-date">' + fmt(b.created_at) + '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        // Depósitos
        var depEl = body.querySelector('#kh-hist-deposits');
        if (!deposits.length) {
          depEl.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">💰</div>Nenhum depósito ainda</div>';
        } else {
          depEl.innerHTML = deposits.map(function(d) {
            var confirmed = d.status === 'confirmed';
            return '<div class="kh-hist-item">' +
              '<div class="kh-hist-icon">💰</div>' +
              '<div class="kh-hist-info">' +
                '<div class="kh-hist-main">' + fmtBRL(d.amount) + ' · ' + fmtCoins(d.coins_amount) + ' coins</div>' +
                '<div class="kh-hist-sub">Depósito Pix</div>' +
              '</div>' +
              '<div class="kh-hist-right">' +
                '<div class="kh-hist-val ' + (confirmed ? 'kh-hist-win' : 'kh-hist-pend') + '">' + (confirmed ? '✅ Confirmado' : '⏳ Pendente') + '</div>' +
                '<div class="kh-hist-date">' + fmt(d.created_at) + '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        // Partidas
        var gamesEl = body.querySelector('#kh-hist-games');
        if (!games.length) {
          gamesEl.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">🎯</div>Nenhuma partida ainda</div>';
        } else {
          gamesEl.innerHTML = games.map(function(g) {
            return '<div class="kh-hist-item">' +
              '<div class="kh-hist-icon">🎯</div>' +
              '<div class="kh-hist-info">' +
                '<div class="kh-hist-main">Stage ' + (g.stage || 0) + ' · Score ' + fmtCoins(g.score) + '</div>' +
                '<div class="kh-hist-sub">Moedas: ' + (g.apples_hit || 0) + '</div>' +
              '</div>' +
              '<div class="kh-hist-right">' +
                '<div class="kh-hist-val kh-hist-win">+' + fmtCoins(g.coins_earned) + ' ' + coinIcon() + '</div>' +
                '<div class="kh-hist-date">' + fmt(g.created_at) + '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

      }).catch(function() {
        body.innerHTML = '<div class="kh-empty"><div class="kh-empty-icon">⚠️</div>Erro ao carregar histórico</div>';
      });
    });
  }

  // ════════════════════════════════════════════════════════
  // PÁGINA 4 — DEPOSITAR
  // ════════════════════════════════════════════════════════

  function openDeposit() {
    openPage('kh-page-deposit', function(el) {
      el.appendChild(makeHeader('Depositar', 'kh-page-deposit'));
      var body = makeBody();
      el.appendChild(body);

      var selectedAmount = 0;
      var pollingTimer   = null;
      var currentTxid    = null;

      function stopPolling() {
        if (pollingTimer) { clearInterval(pollingTimer); pollingTimer = null; }
      }

      // Limpa polling ao fechar a página (via back-btn ou closePage())
      el.addEventListener('kh-page-close', stopPolling);

      function renderStep1() {
        body.innerHTML =
          '<div class="kh-section" style="margin-bottom:14px;padding:16px">' +
            '<div class="kh-section-title" style="padding:0 0 10px">Escolha o valor</div>' +
            '<div class="kh-amount-presets">' +
              '<button class="kh-preset-btn" data-val="5">R$5</button>' +
              '<button class="kh-preset-btn" data-val="10">R$10</button>' +
              '<button class="kh-preset-btn" data-val="20">R$20</button>' +
              '<button class="kh-preset-btn" data-val="50">R$50</button>' +
            '</div>' +
            '<div class="kh-field"><label>Outro valor (R$)</label><input type="number" id="kh-dep-custom" placeholder="Ex: 30" min="1" step="1"></div>' +
            '<div class="kh-convert-hint" id="kh-dep-hint">Selecione um valor acima</div>' +
          '</div>' +
          '<div class="kh-section" style="margin-bottom:14px;padding:12px 16px;font-size:12px;color:rgba(255,255,255,0.3);line-height:1.6">' +
            '💡 <b style="color:rgba(255,255,255,0.5)">R$ 1,00 = 1 coin</b> · Pagamento instantâneo via Pix · Confirmação automática' +
          '</div>' +
          '<button class="kh-btn-gold" id="kh-dep-btn" disabled>GERAR PIX</button>';

        function updateHint() {
          var custom = parseFloat(body.querySelector('#kh-dep-custom').value) || 0;
          if (custom > 0) {
            selectedAmount = custom;
            body.querySelectorAll('.kh-preset-btn').forEach(function(b) { b.classList.remove('selected'); });
          }
          var amt = selectedAmount;
          var hint = body.querySelector('#kh-dep-hint');
          var btn  = body.querySelector('#kh-dep-btn');
          if (amt >= 1) {
            hint.innerHTML = '= <b>' + fmtCoins(Math.round(amt)) + ' coins</b>';
            btn.disabled = false;
          } else {
            hint.textContent = 'Selecione um valor acima';
            btn.disabled = true;
          }
        }

        body.querySelectorAll('.kh-preset-btn').forEach(function(btn) {
          btn.addEventListener('click', function() {
            body.querySelectorAll('.kh-preset-btn').forEach(function(b) { b.classList.remove('selected'); });
            btn.classList.add('selected');
            selectedAmount = parseFloat(btn.getAttribute('data-val'));
            body.querySelector('#kh-dep-custom').value = '';
            updateHint();
          });
        });

        body.querySelector('#kh-dep-custom').addEventListener('input', updateHint);

        body.querySelector('#kh-dep-btn').addEventListener('click', function() {
          var custom = parseFloat(body.querySelector('#kh-dep-custom').value) || 0;
          if (custom > 0) selectedAmount = custom;
          if (selectedAmount < 1) return;
          renderStep2();
        });
      }

      function renderStep2() {
        var coinsAmount = Math.round(selectedAmount);
        body.innerHTML =
          '<div style="font-size:13px;color:rgba(255,255,255,0.3);margin-bottom:16px;text-align:center">Confirme o depósito</div>' +
          '<div class="kh-confirm-block">' +
            '<div class="kh-confirm-row"><span>Valor</span><span>' + fmtBRL(selectedAmount) + '</span></div>' +
            '<div class="kh-confirm-row"><span>Coins a receber</span><span>' + coinIcon() + ' ' + fmtCoins(coinsAmount) + '</span></div>' +
          '</div>' +
          '<div class="kh-warning-box">⚠️ Ao confirmar, será gerado um Pix no valor acima. Verifique antes de prosseguir.</div>' +
          '<div class="kh-form-err" id="kh-dep-err"></div>' +
          '<button class="kh-btn-gold" id="kh-dep-confirm">CONFIRMAR E GERAR PIX</button>' +
          '<button class="kh-btn-ghost" id="kh-dep-corrigir" style="margin-top:8px">Corrigir valor</button>';

        body.querySelector('#kh-dep-corrigir').addEventListener('click', renderStep1);

        body.querySelector('#kh-dep-confirm').addEventListener('click', function() {
          var btn   = body.querySelector('#kh-dep-confirm');
          var errEl = body.querySelector('#kh-dep-err');
          btn.disabled = true; btn.textContent = 'Gerando...';
          apiFetch('POST', '/api/pix/create', { amount: selectedAmount })
            .then(function(r) {
              if (r.status === 200 || r.status === 201) {
                currentTxid = r.data.txid;
                renderStep3(r.data);
              } else {
                btn.disabled = false; btn.textContent = 'CONFIRMAR E GERAR PIX';
                errEl.textContent = r.data.error || 'Erro ao gerar Pix';
              }
            }).catch(function() {
              btn.disabled = false; btn.textContent = 'CONFIRMAR E GERAR PIX';
              errEl.textContent = 'Backend offline';
            });
        });
      }

      function renderStep3(pixData) {
        var coinsAmount = Math.round(pixData.amount || selectedAmount);
        body.innerHTML =
          '<div class="kh-section" style="padding:16px;margin-bottom:14px">' +
            '<div class="kh-section-title" style="padding:0 0 10px">Pague o Pix</div>' +
            '<div class="kh-qr-block">' +
              (pixData.pix_qr ? '<img src="' + pixData.pix_qr + '" alt="QR Code Pix" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'">' + '<div style="font-size:48px;margin:20px 0;display:none">📱</div>' : '<div style="font-size:48px;margin:20px 0">📱</div>') +
              '<div style="font-size:11px;color:rgba(255,255,255,0.2);margin-bottom:4px">Se o QR não aparecer, use o código abaixo</div>' +
              '<div style="font-size:13px;color:rgba(255,255,255,0.4);margin-bottom:8px">Ou copie o código abaixo</div>' +
              '<div class="kh-qr-code-box" id="kh-pix-code">' + escapeHtml(pixData.pix_code || '—') + '</div>' +
              '<button class="kh-btn-gold" id="kh-pix-copy" style="margin-bottom:8px">COPIAR CÓDIGO PIX</button>' +
            '</div>' +
          '</div>' +
          '<div style="text-align:center;font-size:12px;color:rgba(255,255,255,0.25);margin-bottom:8px">Após pagar, aguarde a confirmação automática abaixo</div>' +
          '<div class="kh-status-block" id="kh-dep-status">' +
            '<div class="kh-spinner"></div>' +
            '<div class="kh-status-title">Aguardando pagamento...</div>' +
            '<div class="kh-status-sub">' + fmtBRL(pixData.amount || selectedAmount) + ' · ' + fmtCoins(coinsAmount) + ' coins</div>' +
          '</div>';

        body.querySelector('#kh-pix-copy').addEventListener('click', function() {
          var code = (body.querySelector('#kh-pix-code').textContent || '').trim();
          if (navigator.clipboard) {
            navigator.clipboard.writeText(code).then(function() { showToast('Código Pix copiado!'); }).catch(function() { showToast('Não foi possível copiar. Copie manualmente.'); });
          } else {
            showToast('Código copiado!');
          }
        });

        // Polling a cada 3s, máximo 100 tentativas (~5min)
        var attempts = 0;
        pollingTimer = setInterval(function() {
          attempts++;
          if (attempts > 100) {
            stopPolling();
            body.querySelector('#kh-dep-status').innerHTML =
              '<div class="kh-status-title" style="color:#FFB300">⏱️ Tempo esgotado</div>' +
              '<div class="kh-status-sub">Verifique seu extrato e acesse Histórico para confirmar o status.</div>' +
              '<button class="kh-btn-ghost" style="margin-top:16px" id="kh-dep-retry">Tentar novamente</button>';
            body.querySelector('#kh-dep-retry').addEventListener('click', function() { stopPolling(); renderStep1(); });
            return;
          }
          if (!currentTxid) return;
          apiFetch('GET', '/api/pix/check/' + currentTxid).then(function(r) {
            if (r.data && (r.data.status === 'confirmed' || r.data.status === 'paid')) {
              stopPolling();
              renderStep4(coinsAmount);
              // Usa saldo real do backend (r.data.coins = saldo total atualizado)
              var newCoins = r.data.coins != null ? r.data.coins : ((window.KH_AUTH ? window.KH_AUTH.coins : 0) + coinsAmount);
              if (window.KH_AUTH) window.KH_AUTH.coins = newCoins;
              localStorage.setItem('kh_balance', newCoins);
              localStorage.setItem('knifehit_coins', newCoins);
              var hudEl = document.getElementById('kh-hud-coins');
              if (hudEl) hudEl.textContent = fmtCoins(newCoins);
              var brlEl = document.getElementById('kh-hud-brl');
              if (brlEl) brlEl.textContent = fmtBRL(newCoins);
            }
          }).catch(function() {});
        }, 3000);
      }

      function renderStep4(coinsAmount) {
        body.innerHTML =
          '<div class="kh-success-block">' +
            '<div class="kh-success-icon">🎉</div>' +
            '<div class="kh-success-title">Pagamento Confirmado!</div>' +
            '<div class="kh-success-val">+' + fmtCoins(coinsAmount) + ' coins adicionados</div>' +
            '<div style="font-size:13px;color:rgba(255,255,255,0.3);margin-bottom:24px">Seu saldo foi atualizado</div>' +
            '<button class="kh-btn-gold" id="kh-dep-close">FECHAR</button>' +
          '</div>';
        body.querySelector('#kh-dep-close').addEventListener('click', function() { closePage('kh-page-deposit'); });
      }

      renderStep1();
    });
  }

  // ════════════════════════════════════════════════════════
  // PÁGINA 5 — SACAR
  // ════════════════════════════════════════════════════════

  function openWithdraw() {
    openPage('kh-page-withdraw', function(el) {
      el.appendChild(makeHeader('Sacar', 'kh-page-withdraw'));
      var body = makeBody();
      el.appendChild(body);

      var withdrawData = null;

      function renderStep1() {
        var balance = 0;
        if (window.KH_AUTH) balance = window.KH_AUTH.coins || 0;
        else {
          var b = localStorage.getItem('kh_balance') || localStorage.getItem('knifehit_coins');
          balance = parseInt(b) || 0;
        }

        body.innerHTML =
          '<div class="kh-section" style="padding:16px;margin-bottom:14px">' +
            '<div class="kh-section-title" style="padding:0 0 10px">Valor do saque</div>' +
            '<div class="kh-field"><label>Valor em reais (mínimo R$ 10,00)</label><input type="number" id="kh-wdw-amount" placeholder="10" min="10" step="1"></div>' +
            '<div class="kh-convert-hint" id="kh-wdw-hint">Seu saldo: ' + coinIcon() + ' ' + fmtCoins(balance) + ' coins</div>' +
          '</div>' +
          '<div class="kh-section" style="padding:16px;margin-bottom:14px">' +
            '<div class="kh-section-title" style="padding:0 0 10px">Chave Pix</div>' +
            '<div class="kh-field"><label>Tipo de chave</label>' +
              '<select id="kh-wdw-type">' +
                '<option value="cpf">CPF</option>' +
                '<option value="email">E-mail</option>' +
                '<option value="phone">Telefone</option>' +
                '<option value="random">Chave Aleatória</option>' +
              '</select>' +
            '</div>' +
            '<div class="kh-field"><label id="kh-wdw-key-lbl">CPF (000.000.000-00)</label><input type="text" id="kh-wdw-key" placeholder="000.000.000-00"></div>' +
          '</div>' +
          '<div class="kh-warning-box">⚠️ O valor em coins será descontado imediatamente. O pagamento será processado em até <b>24 horas</b>.</div>' +
          '<div class="kh-form-err" id="kh-wdw-err"></div>' +
          '<button class="kh-btn-gold" id="kh-wdw-btn">CONTINUAR</button>';

        var placeholders = { cpf: '000.000.000-00', email: 'seu@email.com', phone: '(11) 99999-9999', random: 'Chave aleatória de 32 dígitos' };
        var labels = { cpf: 'CPF (000.000.000-00)', email: 'E-mail', phone: 'Telefone', random: 'Chave Aleatória' };
        var inputModes = { cpf: 'numeric', email: 'email', phone: 'tel', random: 'text' };

        body.querySelector('#kh-wdw-type').addEventListener('change', function() {
          var t = this.value;
          var keyInput = body.querySelector('#kh-wdw-key');
          keyInput.placeholder = placeholders[t] || '';
          keyInput.inputMode = inputModes[t] || 'text';
          body.querySelector('#kh-wdw-key-lbl').textContent = labels[t] || 'Chave';
        });

        body.querySelector('#kh-wdw-amount').addEventListener('input', function() {
          var amt = parseFloat(this.value) || 0;
          var coins = Math.round(amt);
          body.querySelector('#kh-wdw-hint').innerHTML =
            amt >= 10
              ? '= <b>' + fmtCoins(coins) + ' coins</b> · Saldo: ' + coinIcon() + ' ' + fmtCoins(balance)
              : 'Seu saldo: ' + coinIcon() + ' ' + fmtCoins(balance) + ' coins';
        });

        body.querySelector('#kh-wdw-btn').addEventListener('click', function() {
          var amount   = parseFloat(body.querySelector('#kh-wdw-amount').value) || 0;
          var keyType  = body.querySelector('#kh-wdw-type').value;
          var key      = body.querySelector('#kh-wdw-key').value.trim();
          var errEl    = body.querySelector('#kh-wdw-err');
          errEl.textContent = '';
          if (amount < 10) { errEl.textContent = 'Valor mínimo: R$ 10,00'; return; }
          if (!key) { errEl.textContent = 'Informe sua chave Pix'; return; }
          var coinsNeeded = Math.round(amount);
          if (coinsNeeded > balance) { errEl.textContent = 'Saldo insuficiente (' + fmtCoins(balance) + ' coins)'; return; }
          withdrawData = { amount_reais: amount, pix_key: key, pix_key_type: keyType, coins: coinsNeeded };
          renderStep2(balance);
        });
      }

      function renderStep2(balance) {
        var d = withdrawData;
        body.innerHTML =
          '<div style="font-size:13px;color:rgba(255,255,255,0.3);margin-bottom:16px;text-align:center">Confirme os dados do saque</div>' +
          '<div class="kh-confirm-block">' +
            '<div class="kh-confirm-row"><span>Valor</span><span>' + fmtBRL(d.amount_reais) + '</span></div>' +
            '<div class="kh-confirm-row"><span>Coins descontados</span><span>' + coinIcon() + ' ' + fmtCoins(d.coins) + '</span></div>' +
            '<div class="kh-confirm-row"><span>Tipo de chave</span><span>' + d.pix_key_type.toUpperCase() + '</span></div>' +
            '<div class="kh-confirm-row"><span>Chave Pix</span><span>' + escapeHtml(d.pix_key) + '</span></div>' +
            '<div class="kh-confirm-row"><span>Saldo após</span><span>' + coinIcon() + ' ' + fmtCoins(balance - d.coins) + '</span></div>' +
          '</div>' +
          '<div class="kh-warning-box">Os coins serão descontados agora. O Pix chegará em até 24h no seu banco.</div>' +
          '<div class="kh-form-err" id="kh-wdw-err2"></div>' +
          '<button class="kh-btn-gold" id="kh-wdw-confirm">CONFIRMAR SAQUE</button>' +
          '<button class="kh-btn-ghost" id="kh-wdw-back">Voltar e editar</button>';

        body.querySelector('#kh-wdw-back').addEventListener('click', renderStep1);

        body.querySelector('#kh-wdw-confirm').addEventListener('click', function() {
          var btn   = body.querySelector('#kh-wdw-confirm');
          var errEl = body.querySelector('#kh-wdw-err2');
          btn.disabled = true; btn.textContent = 'Processando...';
          apiFetch('POST', '/api/pix/withdraw', withdrawData)
            .then(function(r) {
              if (r.status === 200 || r.status === 201) {
                var newCoins = r.data.coins;
                if (window.KH_AUTH) window.KH_AUTH.coins = newCoins;
                localStorage.setItem('kh_balance', newCoins);
                localStorage.setItem('knifehit_coins', newCoins);
                var hudEl = document.getElementById('kh-hud-coins');
                if (hudEl) hudEl.textContent = fmtCoins(newCoins);
                var brlEl = document.getElementById('kh-hud-brl');
                if (brlEl) brlEl.textContent = fmtBRL(newCoins);
                renderStep3(r.data);
              } else {
                errEl.textContent = r.data.error || 'Erro ao solicitar saque';
                btn.disabled = false; btn.textContent = 'CONFIRMAR SAQUE';
              }
            }).catch(function() {
              errEl.textContent = 'Backend offline';
              btn.disabled = false; btn.textContent = 'CONFIRMAR SAQUE';
            });
        });
      }

      function renderStep3(data) {
        body.innerHTML =
          '<div class="kh-success-block">' +
            '<div class="kh-success-icon">✅</div>' +
            '<div class="kh-success-title">Solicitação Enviada!</div>' +
            '<div class="kh-success-val">' + fmtBRL(data.amount) + ' em até 24h</div>' +
            '<div style="font-size:13px;color:rgba(255,255,255,0.3);margin-bottom:8px">Pedido #' + data.request_id + '</div>' +
            '<div style="font-size:12px;color:rgba(255,255,255,0.2);margin-bottom:24px">Saldo restante: ' + coinIcon() + ' ' + fmtCoins(data.coins) + '</div>' +
            '<button class="kh-btn-gold" id="kh-wdw-close">FECHAR</button>' +
          '</div>';
        body.querySelector('#kh-wdw-close').addEventListener('click', function() { closePage('kh-page-withdraw'); });
      }

      renderStep1();
    });
  }

  // ── API pública ───────────────────────────────────────────
  window.KH_PROFILE = {
    openProfile:   openProfile,
    openAffiliate: openAffiliate,
    openHistory:   openHistory,
    openDeposit:   openDeposit,
    openWithdraw:  openWithdraw
  };

})();
