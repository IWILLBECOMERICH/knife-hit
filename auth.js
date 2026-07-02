/**
 * Knife Hit — Auth UI
 * Overlay de login/cadastro que aparece sobre o jogo
 */
(function () {
  'use strict';

  var API = (window.KH_CONFIG && window.KH_CONFIG.apiUrl) || 'http://localhost:5001';
  var TOKEN_KEY = 'kh_token';
  var USER_KEY  = 'kh_user';

  /* ── helpers ── */
  function api(method, path, body, token) {
    // Usar XMLHttpRequest como fallback se fetch não disponível
    if (typeof fetch === 'undefined') {
      return new Promise(function(resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open(method, API + path, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
        xhr.onload = function() {
          try { resolve({ status: xhr.status, data: JSON.parse(xhr.responseText) }); }
          catch(e) { reject(e); }
        };
        xhr.onerror = function() { reject(new Error('Erro de conexão')); };
        xhr.send(body ? JSON.stringify(body) : null);
      });
    }
    return fetch(API + path, {
      method: method,
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        token ? { 'Authorization': 'Bearer ' + token } : {}
      ),
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); });
  }

  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function getSession() {
    var token = localStorage.getItem(TOKEN_KEY);
    var user  = localStorage.getItem(USER_KEY);
    try { return token ? { token: token, user: JSON.parse(user) } : null; } catch(e) { localStorage.removeItem(USER_KEY); return null; }
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('kh_balance');
    localStorage.removeItem('knifehit_coins');
    delete window.KH_AUTH;
  }

  /* ── CSS ── */
  var style = document.createElement('style');
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&family=Inter:wght@400;500;600&display=swap');

    #kh-auth-overlay {
      position: fixed; inset: 0; z-index: 10002;
      background: linear-gradient(180deg, #110d00 0%, #070400 100%);
      display: flex; align-items: center; justify-content: center;
      font-family: 'Inter', sans-serif;
      backdrop-filter: blur(4px);
    }
    #kh-auth-overlay.hidden { display: none; }

    @keyframes kh-card-enter {
      from { transform: translateY(16px) scale(.97); opacity: 0; }
      to   { transform: translateY(0) scale(1);      opacity: 1; }
    }
    @keyframes kh-avatar-glow {
      0%,100% { box-shadow: 0 0 14px rgba(255,180,0,.4); }
      50%      { box-shadow: 0 0 24px rgba(255,180,0,.7), 0 0 0 3px rgba(255,200,0,.15); }
    }
    @keyframes kh-coin-bump {
      0%   { transform: scale(1); }
      40%  { transform: scale(1.18); color: #fff; text-shadow: 0 0 24px rgba(255,215,0,0.9); }
      100% { transform: scale(1); }
    }
    .kh-coins-val.bump { animation: kh-coin-bump .35s ease-out; }
    @keyframes kh-hud-slide-in {
      from { opacity: 0; transform: translateY(-8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    #kh-hud:not(.hidden) { animation: kh-hud-slide-in .35s ease-out; }

    .kh-card {
      background: linear-gradient(145deg, #1a1408 0%, #0d0d0d 100%);
      border: 1px solid rgba(255,200,0,0.15);
      border-radius: 20px;
      padding: 40px 36px 32px;
      width: min(360px, calc(100vw - 32px));
      box-shadow: 0 0 60px rgba(255,180,0,0.08), 0 20px 60px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,200,0,0.1);
      position: relative;
      overflow: hidden;
      animation: kh-card-enter .3s cubic-bezier(0.175,.885,.32,1.275) forwards;
    }
    .kh-card::before {
      content: '';
      position: absolute; top: 0; left: 0; right: 0; height: 2px;
      background: linear-gradient(90deg, transparent, #FFD700, transparent);
    }

    .kh-logo {
      text-align: center;
      font-family: 'Rajdhani', sans-serif;
      font-size: 32px; font-weight: 700;
      letter-spacing: 4px;
      background: linear-gradient(180deg, #FFE566 0%, #FFB300 60%, #CC8800 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
      margin-bottom: 4px;
      text-shadow: none;
      filter: drop-shadow(0 0 12px rgba(255,180,0,0.4));
    }
    .kh-subtitle {
      text-align: center;
      color: rgba(255,255,255,0.45);
      font-size: 11px;
      margin-bottom: 32px;
      letter-spacing: 2px;
      text-transform: uppercase;
    }

    .kh-tabs {
      display: flex;
      margin-bottom: 28px;
      background: rgba(255,255,255,0.04);
      border-radius: 10px;
      padding: 4px;
      gap: 4px;
    }
    .kh-tab {
      flex: 1; text-align: center; padding: 9px;
      border-radius: 8px; cursor: pointer;
      font-size: 13px; font-weight: 600;
      color: rgba(255,255,255,0.3);
      transition: all .25s ease;
      border: none; background: none;
      letter-spacing: 0.5px;
    }
    .kh-tab.active {
      background: linear-gradient(135deg, rgba(255,200,0,0.15), rgba(255,160,0,0.08));
      color: #FFD700;
      border: 1px solid rgba(255,200,0,0.2);
    }

    .kh-input-wrap {
      position: relative; margin-bottom: 12px;
    }
    .kh-input-icon {
      position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
      font-size: 15px; opacity: 0.35; pointer-events: none;
    }
    .kh-input {
      width: 100%; box-sizing: border-box;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 10px; padding: 13px 14px 13px 40px;
      color: rgba(255,255,255,0.9); font-size: 14px;
      outline: none; transition: border .2s, background .2s;
      font-family: 'Inter', sans-serif;
    }
    .kh-input:focus {
      border-color: rgba(255,200,0,0.6);
      background: rgba(255,200,0,0.07);
      box-shadow: 0 0 12px rgba(255,200,0,0.18);
    }
    .kh-input::placeholder { color: rgba(255,255,255,0.2); }

    .kh-btn {
      width: 100%; padding: 14px;
      background: linear-gradient(135deg, #FFD700 0%, #FF8C00 100%);
      color: #111;
      border: none; border-radius: 10px;
      font-size: 14px; font-weight: 700;
      cursor: pointer; margin-top: 8px;
      letter-spacing: 2px;
      font-family: 'Rajdhani', sans-serif;
      transition: all .2s ease;
      box-shadow: 0 4px 20px rgba(255,180,0,0.3);
    }
    .kh-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 6px 28px rgba(255,180,0,0.45);
    }
    .kh-btn:active { transform: translateY(0); }
    .kh-btn:disabled { opacity: 0.35; cursor: default; transform: none; box-shadow: none; }

    .kh-divider {
      display: flex; align-items: center; gap: 12px;
      margin: 16px 0 4px;
    }
    .kh-divider span { color: rgba(255,255,255,0.12); font-size: 11px; white-space: nowrap; }
    .kh-divider::before, .kh-divider::after {
      content: ''; flex: 1; height: 1px;
      background: rgba(255,255,255,0.07);
    }

    .kh-btn-guest {
      width: 100%; padding: 12px;
      background: transparent;
      color: rgba(255,255,255,0.3);
      border: 1px solid rgba(255,255,255,0.08); border-radius: 10px;
      font-size: 13px; cursor: pointer;
      transition: all .2s ease;
      font-family: 'Inter', sans-serif;
    }
    .kh-btn-guest:hover {
      color: rgba(255,255,255,0.6);
      border-color: rgba(255,255,255,0.18);
      background: rgba(255,255,255,0.04);
    }

    .kh-error {
      color: #ff7070; font-size: 12px;
      text-align: center; margin-bottom: 12px;
      min-height: 16px; letter-spacing: 0.3px;
      background: rgba(255,85,85,0.08);
      border: 1px solid rgba(255,85,85,0.25);
      border-radius: 8px; padding: 9px 12px;
    }
    .kh-error:empty { background: none; border: none; padding: 0; }
    .kh-success {
      color: #44dd88; font-size: 12px;
      text-align: center; margin-bottom: 12px;
    }

    /* ── HUD — estilo casino/tigrinho mobile ── */
    #kh-hud {
      position: fixed;
      top: 0; left: 0; right: 0;
      z-index: 9999;
      height: calc(60px + env(safe-area-inset-top, 0px));
      background: linear-gradient(180deg, #0f0a00 0%, #1a1000 100%);
      border-bottom: 1px solid rgba(255,170,0,0.18);
      display: flex; align-items: center;
      padding: env(safe-area-inset-top, 0px) 10px 0;
      gap: 8px;
      box-shadow:
        0 1px 0 rgba(255,200,0,0.07) inset,
        0 4px 24px rgba(0,0,0,0.9);
    }
    #kh-hud.hidden { display: none; }

    /* Chip do usuário — esquerda, compacto */
    #kh-hud .kh-user-chip {
      display: flex; align-items: center; gap: 5px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 20px;
      padding: 5px 10px;
      flex-shrink: 0;
      max-width: 90px;
    }
    #kh-hud .kh-user-chip-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 6px #22c55e;
      flex-shrink: 0;
    }
    #kh-hud .kh-user-name {
      font-family: 'Inter', sans-serif;
      color: rgba(255,255,255,0.4);
      font-size: 11px; letter-spacing: 0.2px;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }

    /* Display de saldo — CENTRO, elemento principal */
    #kh-hud .kh-balance-display {
      flex: 1;
      display: flex; align-items: center; justify-content: center;
      gap: 7px;
      background: linear-gradient(135deg, rgba(255,185,0,0.13) 0%, rgba(255,120,0,0.07) 100%);
      border: 1px solid rgba(255,185,0,0.28);
      border-radius: 28px;
      padding: 7px 16px 7px 10px;
      min-height: 40px;
      position: relative;
      overflow: hidden;
    }
    #kh-hud .kh-balance-display::before {
      content: '';
      position: absolute; top: 0; left: 0; right: 0; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,220,80,0.5), transparent);
    }
    #kh-hud .kh-balance-display img {
      width: 26px; height: 26px; object-fit: contain;
      filter: drop-shadow(0 0 6px rgba(255,200,0,0.6));
      flex-shrink: 0;
    }
    #kh-hud .kh-balance-col {
      display: flex; flex-direction: column; align-items: flex-start; line-height: 1;
    }
    #kh-hud .kh-balance-label {
      font-family: 'Inter', sans-serif;
      font-size: 10px; font-weight: 600;
      color: rgba(255,200,0,0.65);
      letter-spacing: 1.5px; text-transform: uppercase;
      margin-bottom: 1px;
    }
    #kh-hud .kh-coins-val {
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 800;
      color: #FFD700;
      letter-spacing: 0.5px;
      text-shadow: 0 0 18px rgba(255,200,0,0.55);
      line-height: 1;
    }
    #kh-hud .kh-brl-val {
      font-family: 'Inter', sans-serif;
      font-size: 10px; font-weight: 600;
      color: rgba(255,255,255,0.28);
      letter-spacing: 0.3px;
      margin-top: 2px;
    }

    /* ── Botão avatar (abre sheet) ── */
    #kh-hud .kh-avatar-btn {
      width: 44px; height: 44px; border-radius: 50%;
      background: linear-gradient(135deg, #FFD700 0%, #FF8C00 100%);
      border: 2px solid rgba(255,220,80,0.5);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; flex-shrink: 0;
      font-family: 'Rajdhani', sans-serif;
      font-size: 17px; font-weight: 800;
      color: #1a0a00;
      box-shadow: 0 0 14px rgba(255,180,0,0.4);
      transition: transform .15s, box-shadow .15s;
      padding: 0;
      animation: kh-avatar-glow 2.5s ease-in-out infinite;
    }
    #kh-hud .kh-avatar-btn:hover {
      transform: scale(1.05);
      box-shadow: 0 0 20px rgba(255,180,0,0.6);
    }
    #kh-hud .kh-avatar-btn:active {
      transform: scale(0.93);
      box-shadow: 0 0 8px rgba(255,180,0,0.3);
    }

    /* ── Botão depósito rápido ── */
    #kh-hud .kh-deposit-quick {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 6px 14px;
      background: linear-gradient(135deg, #FFD700, #CC8800);
      border: 1px solid rgba(255,215,0,0.4);
      border-radius: 22px;
      cursor: pointer; flex-shrink: 0;
      box-shadow: 0 0 14px rgba(255,180,0,0.3), inset 0 1px 0 rgba(255,255,255,0.15);
      transition: transform .15s, box-shadow .15s;
      min-height: 44px; min-width: 72px;
    }
    #kh-hud .kh-deposit-quick:hover {
      transform: translateY(-1px);
      box-shadow: 0 0 20px rgba(255,180,0,0.5), inset 0 1px 0 rgba(255,255,255,0.2);
    }
    #kh-hud .kh-deposit-quick:active {
      transform: scale(0.94);
      box-shadow: 0 0 6px rgba(255,180,0,0.2);
    }
    #kh-hud .kh-deposit-quick .kh-dep-icon {
      font-size: 14px; line-height: 1; margin-bottom: 1px;
    }
    #kh-hud .kh-deposit-quick .kh-dep-label {
      font-family: 'Rajdhani', sans-serif;
      font-size: 11px; font-weight: 800;
      color: #fff; letter-spacing: 1px;
      line-height: 1;
    }

    /* ── Profile Bottom Sheet ── */
    #kh-profile-sheet {
      position: fixed; inset: 0; z-index: 10001;
      display: flex; flex-direction: column; justify-content: flex-end;
      pointer-events: none;
    }
    #kh-profile-sheet.open { pointer-events: all; }
    .kh-sheet-backdrop {
      position: absolute; inset: 0;
      background: rgba(0,0,0,0);
      transition: background .3s ease;
    }
    #kh-profile-sheet.open .kh-sheet-backdrop {
      background: rgba(0,0,0,0.72);
    }
    .kh-sheet-card {
      position: relative; z-index: 1;
      background: linear-gradient(180deg, #1a1200 0%, #0e0900 100%);
      border-top: 1px solid rgba(255,185,0,0.2);
      border-radius: 22px 22px 0 0;
      padding: 0 0 env(safe-area-inset-bottom, 16px);
      max-height: 88vh; overflow-y: auto;
      transform: translateY(100%);
      transition: transform .32s cubic-bezier(0.32, 0.72, 0, 1);
      box-shadow: 0 -8px 48px rgba(0,0,0,0.8);
    }
    #kh-profile-sheet.open .kh-sheet-card { transform: translateY(0); }

    .kh-sheet-handle {
      width: 36px; height: 4px; border-radius: 2px;
      background: rgba(255,255,255,0.12);
      margin: 12px auto 0;
    }

    /* User info no topo do sheet */
    .kh-sheet-user {
      display: flex; align-items: center; gap: 14px;
      padding: 20px 20px 16px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .kh-sheet-avatar {
      width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0;
      background: linear-gradient(135deg, #FFD700, #FF8C00);
      display: flex; align-items: center; justify-content: center;
      font-family: 'Rajdhani', sans-serif;
      font-size: 24px; font-weight: 800; color: #1a0a00;
      box-shadow: 0 0 20px rgba(255,180,0,0.35);
    }
    .kh-sheet-user-info { flex: 1; min-width: 0; }
    .kh-sheet-username {
      font-family: 'Rajdhani', sans-serif;
      font-size: 20px; font-weight: 700; color: #fff;
      letter-spacing: 0.5px;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .kh-sheet-coins {
      font-size: 13px; color: #FFD700; margin-top: 2px; font-weight: 600;
    }
    .kh-sheet-level {
      background: rgba(255,180,0,0.12);
      border: 1px solid rgba(255,180,0,0.25);
      border-radius: 20px;
      padding: 4px 12px;
      font-size: 12px; font-weight: 700;
      color: #FFB300; letter-spacing: 1px;
      flex-shrink: 0;
    }

    /* Rótulo de seção */
    .kh-sheet-section-label {
      font-size: 10px; font-weight: 700;
      color: rgba(255,255,255,0.2);
      letter-spacing: 2px; text-transform: uppercase;
      padding: 18px 20px 6px;
    }

    /* Item do menu */
    .kh-menu-item {
      width: 100%; display: flex; align-items: center; gap: 14px;
      padding: 14px 20px;
      background: transparent; border: none; cursor: pointer;
      text-align: left; color: #fff;
      font-family: 'Inter', sans-serif;
      transition: background .15s;
      min-height: 52px;
    }
    .kh-menu-item:hover { background: rgba(255,255,255,0.04); }
    .kh-menu-item:active { background: rgba(255,255,255,0.05); }
    .kh-mi-icon { font-size: 20px; width: 28px; text-align: center; flex-shrink: 0; }
    .kh-mi-label {
      flex: 1; font-size: 15px; font-weight: 500;
      color: rgba(255,255,255,0.88);
    }
    .kh-mi-sub {
      font-size: 11px; color: rgba(255,255,255,0.28);
      margin-right: 4px;
    }
    .kh-mi-badge {
      font-size: 9px; font-weight: 800; letter-spacing: 1px;
      background: linear-gradient(135deg, #FFD700, #FF8C00);
      color: #1a0a00; border-radius: 4px;
      padding: 2px 6px; margin-right: 4px;
    }
    .kh-mi-arrow { font-size: 18px; color: rgba(255,255,255,0.2); }
    .kh-menu-logout .kh-mi-label { color: rgba(255,80,80,0.7); }
    .kh-menu-logout .kh-mi-icon { filter: grayscale(0.3); }

    .kh-sheet-sep {
      height: 1px; margin: 8px 20px;
      background: rgba(255,255,255,0.07);
    }

    /* ── Toast ── */
    .kh-toast {
      position: fixed;
      top: calc(70px + env(safe-area-inset-top, 0px));
      left: 50%;
      transform: translateX(-50%) translateY(-12px);
      z-index: 10010;
      background: rgba(20,14,0,0.96);
      border: 1px solid rgba(255,180,0,0.3);
      border-radius: 12px;
      padding: 10px 22px;
      font-family: 'Inter', sans-serif;
      font-size: 14px; color: rgba(255,255,255,0.9);
      opacity: 0; transition: opacity .22s, transform .22s;
      white-space: normal; max-width: calc(100vw - 48px); text-align: center;
      box-shadow: 0 4px 20px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,200,0,0.08);
      pointer-events: none;
    }
    .kh-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    /* ── Modal genérico (Afiliados, etc) ── */
    .kh-modal-wrap {
      position: fixed; inset: 0; z-index: 10004;
      background: rgba(0,0,0,0.82);
      display: flex; align-items: flex-end; justify-content: center;
      opacity: 0; transition: opacity .25s;
      backdrop-filter: blur(4px);
    }
    .kh-modal-wrap.open { opacity: 1; }
    .kh-modal-card {
      background: linear-gradient(180deg, #1a1200 0%, #0e0900 100%);
      border: 1px solid rgba(255,185,0,0.18);
      border-radius: 20px 20px 0 0;
      width: 100%; max-width: 480px;
      padding-bottom: env(safe-area-inset-bottom, 20px);
      transform: translateY(40px);
      transition: transform .3s cubic-bezier(0.32,0.72,0,1);
    }
    .kh-modal-wrap.open .kh-modal-card { transform: translateY(0); }
    .kh-modal-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 18px 20px 14px;
      border-bottom: 1px solid rgba(255,255,255,0.07);
      font-family: 'Rajdhani', sans-serif;
      font-size: 18px; font-weight: 700; color: #FFD700;
    }
    .kh-modal-close {
      background: rgba(255,255,255,0.06); border: none;
      color: rgba(255,255,255,0.4); cursor: pointer;
      border-radius: 8px; padding: 6px 10px; font-size: 14px;
      transition: background .2s, color .2s;
    }
    .kh-modal-close:hover {
      background: rgba(255,255,255,0.12);
      color: rgba(255,255,255,0.75);
    }
    .kh-modal-body { padding: 20px; }

    /* Afiliados */
    .kh-aff-hero {
      font-family: 'Rajdhani', sans-serif;
      font-size: 26px; font-weight: 800; color: #fff;
      margin-bottom: 8px;
    }
    .kh-aff-desc {
      font-size: 14px; color: rgba(255,255,255,0.45);
      line-height: 1.6; margin-bottom: 20px;
    }
    .kh-aff-desc b { color: #FFD700; }
    .kh-aff-code-box {
      background: rgba(255,200,0,0.06);
      border: 1px solid rgba(255,200,0,0.18);
      border-radius: 12px; padding: 14px 16px; margin-bottom: 12px;
    }
    .kh-aff-code-label {
      font-size: 10px; color: rgba(255,200,0,0.45);
      letter-spacing: 2px; text-transform: uppercase; margin-bottom: 4px;
    }
    .kh-aff-code {
      font-family: 'Rajdhani', sans-serif;
      font-size: 28px; font-weight: 800; color: #FFD700; letter-spacing: 3px;
    }
    .kh-aff-link-box { display: flex; gap: 8px; }
    .kh-aff-link-input {
      flex: 1; padding: 11px 12px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; color: rgba(255,255,255,0.5);
      font-size: 12px; font-family: 'Inter', sans-serif; outline: none;
    }
    .kh-aff-copy {
      padding: 11px 18px;
      background: linear-gradient(135deg, #FFD700, #FFA000);
      border: none; border-radius: 10px;
      font-size: 13px; font-weight: 700; color: #1a0a00;
      cursor: pointer; font-family: 'Rajdhani', sans-serif;
      letter-spacing: 1px; white-space: nowrap;
    }
  `;
  document.head.appendChild(style);

  /* ── HTML ── */
  var overlay = document.createElement('div');
  overlay.id = 'kh-auth-overlay';
  // Começar hidden se landing page estiver ativa
  if (document.getElementById('kh-landing') && !document.getElementById('kh-landing').classList.contains('hidden')) {
    overlay.classList.add('hidden');
  }
  overlay.innerHTML = `
    <div class="kh-card">
      <div class="kh-logo">🔪 KNIFE HIT</div>
      <div class="kh-subtitle">Faça login para salvar progresso</div>
      <div class="kh-tabs">
        <button class="kh-tab active" id="kh-tab-login">Entrar</button>
        <button class="kh-tab" id="kh-tab-register">Cadastrar</button>
      </div>
      <div id="kh-error" class="kh-error"></div>
      <div id="kh-msg" class="kh-success" style="display:none"></div>
      <div class="kh-input-wrap">
        <span class="kh-input-icon">👤</span>
        <input class="kh-input" id="kh-username" type="text" placeholder="Usuário" autocomplete="off" maxlength="20" />
      </div>
      <div class="kh-input-wrap" id="kh-phone-wrap" style="display:none">
        <span class="kh-input-icon">📱</span>
        <input class="kh-input" id="kh-phone" type="tel" placeholder="Celular (ex: 11999999999)" maxlength="15" />
      </div>
      <div class="kh-input-wrap">
        <span class="kh-input-icon">🔒</span>
        <input class="kh-input" id="kh-password" type="password" placeholder="Senha" autocomplete="off" />
      </div>
      <div class="kh-input-wrap" id="kh-pw2-wrap" style="display:none">
        <span class="kh-input-icon">🔒</span>
        <input class="kh-input" id="kh-password2" type="password" placeholder="Confirmar senha" />
      </div>
      <button class="kh-btn" id="kh-submit">ENTRAR</button>
      <div class="kh-divider"><span>ou</span></div>
      <button class="kh-btn-guest" id="kh-guest">Jogar como visitante</button>
    </div>
  `;
  document.body.appendChild(overlay);

  /* ── HUD ── */
  var hud = document.createElement('div');
  hud.id = 'kh-hud';
  hud.classList.add('hidden');
  hud.innerHTML = `
    <div class="kh-user-chip">
      <div class="kh-user-chip-dot"></div>
      <span id="kh-hud-user" class="kh-user-name">-</span>
    </div>
    <div class="kh-balance-display">
      <img src="images/menuapple-sheet0.png" alt="coin">
      <div class="kh-balance-col">
        <span class="kh-balance-label">moedas</span>
        <span id="kh-hud-coins" class="kh-coins-val">0</span>
        <span id="kh-hud-brl" class="kh-brl-val">R$ 0,00</span>
      </div>
    </div>
    <button class="kh-deposit-quick" id="kh-deposit-quick-btn" title="Depositar">
      <span class="kh-dep-icon">💰</span>
      <span class="kh-dep-label">DEPOSITAR</span>
    </button>
    <button class="kh-avatar-btn" id="kh-profile-btn" title="Perfil">
      <span id="kh-avatar-letter">?</span>
    </button>
  `;
  document.body.appendChild(hud);

  /* ── state ── */
  var mode = 'login'; // 'login' | 'register'

  function setMode(m) {
    mode = m;
    document.getElementById('kh-tab-login').classList.toggle('active', m === 'login');
    document.getElementById('kh-tab-register').classList.toggle('active', m === 'register');
    document.getElementById('kh-pw2-wrap').style.display    = m === 'register' ? 'block' : 'none';
    document.getElementById('kh-phone-wrap').style.display  = m === 'register' ? 'block' : 'none';
    document.getElementById('kh-submit').textContent = m === 'login' ? 'ENTRAR' : 'CADASTRAR';
    setError('');
  }

  function setError(msg) {
    document.getElementById('kh-error').textContent = msg;
    document.getElementById('kh-msg').style.display = 'none';
  }

  function setMsg(msg) {
    var el = document.getElementById('kh-msg');
    el.textContent = msg;
    el.style.display = 'block';
    document.getElementById('kh-error').textContent = '';
  }

  function setLoading(v) {
    document.getElementById('kh-submit').disabled = v;
    document.getElementById('kh-guest').disabled = v;
  }

  function showHUD(user, coins) {
    document.getElementById('kh-hud-user').textContent = user;
    document.getElementById('kh-hud-coins').textContent = Number(coins).toLocaleString('pt-BR');
    var brlEl = document.getElementById('kh-hud-brl');
    if (brlEl) brlEl.textContent = Number(coins).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    var avatarEl = document.getElementById('kh-avatar-letter');
    if (avatarEl) avatarEl.textContent = (user || '?')[0].toUpperCase();
    hud.classList.remove('hidden');
  }

  function hideHUD() { hud.classList.add('hidden'); }

  function onLoggedIn(token, data) {
    saveSession(token, { username: data.username, coins: data.coins });
    overlay.classList.add('hidden');
    setLoading(false);
    // Esconde landing se ainda visível (ex: auto-login de sessão salva ou retorno)
    var landingEl = document.getElementById('kh-landing');
    if (landingEl) landingEl.classList.add('hidden');
    showHUD(data.username, data.coins);
    // Sincroniza coins com sistema de betting e api-bridge
    localStorage.setItem('kh_balance', data.coins);
    localStorage.setItem('knifehit_coins', data.coins);
    // Expõe globalmente e sinaliza módulos dependentes
    window.KH_AUTH = { token: token, username: data.username, coins: data.coins };
    window.dispatchEvent(new CustomEvent('kh:loggedin', { detail: window.KH_AUTH }));
  }

  /* ── eventos ── */
  document.getElementById('kh-tab-login').addEventListener('click', function () { setMode('login'); });
  document.getElementById('kh-tab-register').addEventListener('click', function () { setMode('register'); });

  document.getElementById('kh-submit').addEventListener('click', function () {
    var username  = document.getElementById('kh-username').value.trim();
    var password  = document.getElementById('kh-password').value;
    var password2 = document.getElementById('kh-password2').value;
    var phone     = document.getElementById('kh-phone').value.trim();

    if (!username || !password) { setError('Preencha todos os campos'); return; }
    if (username.length < 3) { setError('Usuário muito curto (mín. 3)'); return; }
    if (mode === 'register' && password.length < 8) { setError('Senha muito curta (mínimo 8 caracteres)'); return; }
    if (mode === 'register') {
      if (!phone) { setError('Informe seu celular'); return; }
      if (password !== password2) { setError('Senhas não conferem'); return; }
    }

    setLoading(true);
    setError('');

    var endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    var body = mode === 'login'
      ? { username: username, password: password }
      : { username: username, password: password, phone: phone };

    api('POST', endpoint, body)
      .then(function (res) {
        if (res.status === 200 || res.status === 201) {
          if (mode === 'register') setMsg('Conta criada! Entrando...');
          setTimeout(function () { onLoggedIn(res.data.token, res.data); }, mode === 'register' ? 800 : 0);
        } else {
          var errMap = {
            'Username taken': 'Usuário já existe',
            'Username and password required': 'Preencha usuário e senha',
            'Invalid credentials': 'Usuário ou senha incorretos',
            'Username muito longo (máx 32)': 'Usuário muito longo (máx 32 caracteres)',
            'Senha muito curta (mín. 8 caracteres)': 'Senha muito curta (mínimo 8 caracteres)'
          };
          var raw = res.data.error || 'Erro desconhecido';
          setError(errMap[raw] || raw);
          setLoading(false);
        }
      })
      .catch(function () { setError('Servidor offline'); setLoading(false); });
  });

  document.getElementById('kh-guest').addEventListener('click', function () {
    setLoading(true);
    api('POST', '/api/auth/guest', {})
      .then(function (res) {
        if (res.status === 200 || res.status === 201) {
          onLoggedIn(res.data.token, res.data);
        } else {
          setError('Erro ao entrar como visitante');
          setLoading(false);
        }
      })
      .catch(function () { setError('Servidor offline'); setLoading(false); });
  });

  document.getElementById('kh-profile-btn').addEventListener('click', showProfileSheet);
  document.getElementById('kh-deposit-quick-btn').addEventListener('click', function() {
    if (window.KH_PROFILE) window.KH_PROFILE.openDeposit();
  });

  /* ── Profile bottom sheet ── */
  function showProfileSheet() {
    if (document.getElementById('kh-profile-sheet')) return;
    var usernameRaw = document.getElementById('kh-hud-user').textContent || '?';
    var username = escapeHTML(usernameRaw);
    var coins    = escapeHTML(document.getElementById('kh-hud-coins').textContent || '0');
    var letter   = escapeHTML(usernameRaw[0].toUpperCase());
    var refCode  = localStorage.getItem('knifehit_ref') || usernameRaw.toUpperCase();

    var sheet = document.createElement('div');
    sheet.id = 'kh-profile-sheet';
    sheet.innerHTML =
      '<div class="kh-sheet-backdrop"></div>' +
      '<div class="kh-sheet-card">' +
        '<div class="kh-sheet-handle"></div>' +
        '<div class="kh-sheet-user">' +
          '<div class="kh-sheet-avatar">' + letter + '</div>' +
          '<div class="kh-sheet-user-info">' +
            '<div class="kh-sheet-username">' + username + '</div>' +
            '<div class="kh-sheet-coins">🪙 ' + coins + ' coins</div>' +
          '</div>' +
          '<div class="kh-sheet-level">Lv 1</div>' +
        '</div>' +
        '<div class="kh-sheet-section-label">Conta</div>' +
        '<button class="kh-menu-item" data-action="profile"><span class="kh-mi-icon">👤</span><span class="kh-mi-label">Meu Perfil</span><span class="kh-mi-arrow">›</span></button>' +
        '<button class="kh-menu-item" data-action="affiliate"><span class="kh-mi-icon">🤝</span><span class="kh-mi-label">Afiliados</span><span class="kh-mi-badge">GANHE</span><span class="kh-mi-arrow">›</span></button>' +
        '<button class="kh-menu-item" data-action="history"><span class="kh-mi-icon">📊</span><span class="kh-mi-label">Histórico</span><span class="kh-mi-arrow">›</span></button>' +
        '<div class="kh-sheet-section-label">Financeiro</div>' +
        '<button class="kh-menu-item" data-action="deposit"><span class="kh-mi-icon">💰</span><span class="kh-mi-label">Depositar</span><span class="kh-mi-sub">Via Pix</span><span class="kh-mi-arrow">›</span></button>' +
        '<button class="kh-menu-item" data-action="withdraw"><span class="kh-mi-icon">💸</span><span class="kh-mi-label">Sacar</span><span class="kh-mi-sub">Via Pix</span><span class="kh-mi-arrow">›</span></button>' +
        '<div class="kh-sheet-sep"></div>' +
        '<button class="kh-menu-item kh-menu-logout" data-action="logout"><span class="kh-mi-icon">🚪</span><span class="kh-mi-label">Sair da conta</span></button>' +
      '</div>';

    document.body.appendChild(sheet);
    requestAnimationFrame(function() { sheet.classList.add('open'); });

    sheet.querySelector('.kh-sheet-backdrop').addEventListener('click', hideProfileSheet);

    sheet.querySelectorAll('.kh-menu-item').forEach(function(btn) {
      btn.addEventListener('click', function() {
        handleSheetAction(this.getAttribute('data-action'), refCode);
      });
    });

    var startY = 0;
    var card = sheet.querySelector('.kh-sheet-card');
    card.addEventListener('touchstart', function(e) { startY = e.touches[0].clientY; }, { passive: true });
    card.addEventListener('touchend', function(e) {
      if (e.changedTouches[0].clientY - startY > 80) hideProfileSheet();
    }, { passive: true });
  }

  function hideProfileSheet() {
    var sheet = document.getElementById('kh-profile-sheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    setTimeout(function() { if (sheet.parentNode) sheet.parentNode.removeChild(sheet); }, 320);
  }

  function handleSheetAction(action, refCode) {
    switch (action) {
      case 'profile':
        hideProfileSheet();
        setTimeout(function() { if (window.KH_PROFILE) { window.KH_PROFILE.openProfile(); } else { showToast('Funcionalidade indisponível'); } }, 200);
        break;
      case 'affiliate':
        hideProfileSheet();
        setTimeout(function() { if (window.KH_PROFILE) { window.KH_PROFILE.openAffiliate(); } else { showAffiliateModal(refCode); } }, 200);
        break;
      case 'history':
        hideProfileSheet();
        setTimeout(function() { if (window.KH_PROFILE) { window.KH_PROFILE.openHistory(); } else { showToast('Funcionalidade indisponível'); } }, 200);
        break;
      case 'deposit':
        hideProfileSheet();
        setTimeout(function() { if (window.KH_PROFILE) { window.KH_PROFILE.openDeposit(); } else { showToast('Funcionalidade indisponível'); } }, 200);
        break;
      case 'withdraw':
        hideProfileSheet();
        setTimeout(function() { if (window.KH_PROFILE) { window.KH_PROFILE.openWithdraw(); } else { showToast('Funcionalidade indisponível'); } }, 200);
        break;
      case 'logout':
        hideProfileSheet();
        setTimeout(function() {
          window.dispatchEvent(new CustomEvent('kh:logout'));
          clearSession();
          hideHUD();
          setLoading(false);
          overlay.classList.remove('hidden');
          setMode('login');
          document.getElementById('kh-username').value = '';
          document.getElementById('kh-password').value = '';
        }, 220);
        break;
    }
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    var t = document.createElement('div');
    t.className = 'kh-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function() { t.classList.add('show'); }, 10);
    setTimeout(function() {
      t.classList.remove('show');
      setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
    }, 2500);
  }

  function showAffiliateModal(refCode) {
    var link = window.location.origin + window.location.pathname + '?ref=' + encodeURIComponent(refCode);
    var modal = document.createElement('div');
    modal.className = 'kh-modal-wrap';
    modal.innerHTML =
      '<div class="kh-modal-card">' +
        '<div class="kh-modal-header">' +
          '<span>🤝 Afiliados</span>' +
          '<button class="kh-modal-close" id="kh-aff-close">✕</button>' +
        '</div>' +
        '<div class="kh-modal-body">' +
          '<div class="kh-aff-hero">Indique e ganhe!</div>' +
          '<p class="kh-aff-desc">Compartilhe seu link e ganhe <b>50 coins</b> para cada amigo que criar uma conta.</p>' +
          '<div class="kh-aff-code-box">' +
            '<div class="kh-aff-code-label">Seu código</div>' +
            '<div class="kh-aff-code">' + escapeHTML(refCode) + '</div>' +
          '</div>' +
          '<div class="kh-aff-link-box">' +
            '<input class="kh-aff-link-input" id="kh-aff-link" value="' + link + '" readonly>' +
            '<button class="kh-aff-copy" id="kh-aff-copy">Copiar</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
    setTimeout(function() { modal.classList.add('open'); }, 10);

    modal.addEventListener('click', function(e) {
      if (e.target === modal) {
        modal.classList.remove('open');
        setTimeout(function() { if (modal.parentNode) modal.parentNode.removeChild(modal); }, 280);
      }
    });

    document.getElementById('kh-aff-close').addEventListener('click', function() {
      modal.classList.remove('open');
      setTimeout(function() { if (modal.parentNode) modal.parentNode.removeChild(modal); }, 280);
    });

    document.getElementById('kh-aff-copy').addEventListener('click', function() {
      var val = document.getElementById('kh-aff-link').value;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(val).then(function() { showToast('Link copiado! 🎉'); });
      } else {
        var inp = document.getElementById('kh-aff-link');
        inp.select(); document.execCommand('copy');
        showToast('Link copiado! 🎉');
      }
    });
  }

  /* Enter pra submeter */
  overlay.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') document.getElementById('kh-submit').click();
  });

  /* ── auto-login se já tem sessão ── */
  var session = getSession();
  if (session) {
    var _autoLoginTimeout = new Promise(function(_, reject) {
      setTimeout(function() { reject(new Error('timeout')); }, 5000);
    });
    Promise.race([api('GET', '/api/user/profile', null, session.token), _autoLoginTimeout])
      .then(function (res) {
        if (res.status === 200) {
          onLoggedIn(session.token, res.data);
        } else {
          clearSession();
        }
      })
      .catch(function () {
        // Backend offline ou timeout de 5s: usa dados do cache local
        if (session && session.user) {
          onLoggedIn(session.token, session.user);
        }
      });
  }

})();
