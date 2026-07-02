/**
 * Knife Hit — Betting System + Difficulty Control
 * Overlay HTML/JS que opera SOBRE o jogo C2 original (intocado).
 * 
 * Features:
 *  - Modo Demo (SpeedList lento) vs Normal (SpeedList rápido/difícil)
 *  - Aposta pré-jogo (bet amount deduzido da wallet)
 *  - Monitoramento em tempo real do C2 (Step, Lose, Knives)
 *  - Multiplicador progressivo por level
 *  - Payout automático ao morrer
 *  - Integração com backend Flask via window.KnifeHitAPI
 */

(function() {
  'use strict';

  /* ── CSS injetado para os overlays de aposta ── */
  (function() {
    var s = document.createElement('style');
    s.textContent = `
      /* ═══════════════════════════════════════════════
         KNIFE HIT — Casino Premium UI (Fortune-style)
         ═══════════════════════════════════════════════ */
      @keyframes khb-border-glow {
        0%,100% { opacity:.7; } 50% { opacity:1; }
      }
      @keyframes khb-pulse-btn {
        0%,100% { box-shadow:0 4px 24px rgba(255,170,0,.35); }
        50%      { box-shadow:0 4px 48px rgba(255,170,0,.65), 0 0 0 3px rgba(255,200,0,.18); }
      }
      @keyframes khb-coin-spin {
        0% { transform:rotateY(0deg); } 100% { transform:rotateY(360deg); }
      }
      @keyframes khb-fade-slide-in {
        from { opacity:0; transform:translateY(28px) scale(0.96); }
        to   { opacity:1; transform:translateY(0) scale(1); }
      }
      @keyframes kh-pop-in {
        from { transform:translate(-50%,-50%) scale(.5) rotate(-4deg); opacity:0; }
        to   { transform:translate(-50%,-50%) scale(1)  rotate(0deg);  opacity:1; }
      }
      @keyframes kh-pop-out {
        from { transform:translate(-50%,-50%) scale(1);    opacity:1; }
        to   { transform:translate(-50%,-50%) scale(1.1);  opacity:0; }
      }
      @keyframes khb-float-coin {
        0%   { transform:translateY(0) scale(1);   opacity:1; }
        100% { transform:translateY(-80px) scale(.4); opacity:0; }
      }
      @keyframes khb-confetti-fall {
        0%   { transform:translateY(0) rotate(0deg) scale(1);   opacity:1; }
        80%  { opacity:1; }
        100% { transform:translateY(110vh) rotate(720deg) scale(.5); opacity:0; }
      }
      @keyframes khb-shimmer {
        0%   { background-position:-200% center; }
        100% { background-position: 200% center; }
      }
      @keyframes kh-result-in {
        from { transform:scale(.88) translateY(24px); opacity:0; }
        to   { transform:scale(1)   translateY(0);    opacity:1; }
      }
      @keyframes kh-win-glow {
        0%,100% { text-shadow:0 0 30px rgba(255,220,0,.6); }
        50%      { text-shadow:0 0 60px rgba(255,220,0,1), 0 0 100px rgba(255,160,0,.5); }
      }
      @keyframes kh-mult-rise {
        0%   { transform:scale(1.4) translateY(-4px); color:#69F0AE; }
        100% { transform:scale(1)   translateY(0);    color:#FFD700; }
      }

      /* ── Backdrop ── */
      #kh-bet-overlay {
        position:fixed; inset:0; z-index:99990;
        background:rgba(4,2,0,.96);
        display:flex; align-items:center; justify-content:center;
        font-family:'Inter',sans-serif;
        backdrop-filter:blur(14px) saturate(1.3);
      }

      /* ── Card ── */
      .khb-card {
        background:linear-gradient(165deg,#1f1200 0%,#0e0800 55%,#0D0800 100%);
        border-radius:22px;
        padding:26px 22px 22px;
        width:340px; max-width:96vw;
        max-height:92vh; overflow-y:auto;
        text-align:center; color:#fff;
        position:relative;
        animation:khb-fade-slide-in .32s cubic-bezier(0.32,0.72,0,1);
        box-shadow:
          0 0 0 1.5px rgba(255,150,0,.4),
          0 0 40px rgba(255,120,0,.14),
          0 0 80px rgba(255,80,0,.07),
          0 28px 80px rgba(0,0,0,.95);
      }
      /* Animated top stripe */
      .khb-card::before {
        content:'';
        position:absolute; top:0; left:0; right:0; height:3px;
        background:linear-gradient(90deg,transparent 0%,#FF6000 20%,#FFD700 50%,#FF6000 80%,transparent 100%);
        border-radius:22px 22px 0 0;
        animation:khb-border-glow 2.4s ease-in-out infinite;
      }
      /* Tiger stripe texture overlay */
      .khb-card::after {
        content:''; position:absolute; inset:0; pointer-events:none;
        background:repeating-linear-gradient(
          -48deg,
          transparent,transparent 38px,
          rgba(255,90,0,.045) 38px,rgba(255,90,0,.045) 40px
        );
        border-radius:22px;
      }

      /* ── Title ── */
      .khb-title {
        font-family:'Rajdhani',sans-serif;
        font-size:28px; font-weight:800; letter-spacing:4px;
        background:linear-gradient(135deg,#FFE566 0%,#FF8C00 50%,#FFE566 100%);
        background-size:200% auto;
        -webkit-background-clip:text; -webkit-text-fill-color:transparent;
        background-clip:text;
        animation:khb-shimmer 4s linear infinite;
        margin-bottom:3px;
      }
      .khb-subtitle {
        font-size:11px; color:rgba(255,255,255,.28);
        letter-spacing:.8px; margin-bottom:18px;
      }

      /* ── Mode buttons ── */
      .khb-mode-row { display:flex; gap:8px; margin-bottom:12px; }
      .khb-mode-btn {
        flex:1; padding:11px 8px;
        border-radius:11px; cursor:pointer;
        font-weight:700; font-size:13px; letter-spacing:1px;
        transition:all .22s; font-family:'Inter',sans-serif;
      }
      .khb-mode-btn.demo {
        border:1px solid rgba(200,200,200,.2);
        background:rgba(200,200,200,.05); color:rgba(200,200,200,.7);
      }
      .khb-mode-btn.demo:hover:not(.active) { background:rgba(200,200,200,.1); color:rgba(220,220,220,.85); }
      .khb-mode-btn.demo:active { transform:scale(0.97); }
      .khb-mode-btn.demo.active {
        border-color:rgba(200,200,200,.4); background:rgba(200,200,200,.1); color:rgba(220,220,220,.85);
        box-shadow:0 0 18px rgba(180,180,180,.2);
      }
      .khb-mode-btn.normal {
        border:1px solid rgba(255,100,0,.3);
        background:rgba(255,100,0,.07); color:rgba(255,140,80,.7);
      }
      .khb-mode-btn.normal:hover:not(.active) { background:rgba(255,100,0,.14); color:rgba(255,140,80,.9); }
      .khb-mode-btn.normal:active { transform:scale(0.97); }
      .khb-mode-btn.normal.active {
        border-color:#FF5500; background:rgba(255,85,0,.2); color:#FF8844;
        box-shadow:0 0 18px rgba(255,85,0,.25);
      }
      .khb-mode-info {
        font-size:11px; color:rgba(255,255,255,.28);
        margin-bottom:12px; letter-spacing:.3px;
      }

      /* ── Balance box ── */
      .khb-balance-box {
        background:linear-gradient(135deg,rgba(255,180,0,.07),rgba(255,100,0,.04));
        border:1px solid rgba(255,180,0,.2);
        border-radius:14px; padding:14px 14px 10px;
        margin-bottom:14px;
        position:relative; overflow:hidden;
      }
      .khb-balance-box::before {
        content:''; position:absolute; top:0; left:-100%; right:-100%; height:1px;
        background:linear-gradient(90deg,transparent,rgba(255,180,0,.4),transparent);
        animation:khb-shimmer 3s linear infinite;
      }
      .khb-balance-label {
        font-size:10px; color:rgba(255,255,255,.3);
        letter-spacing:2.5px; text-transform:uppercase; margin-bottom:4px;
      }
      .khb-balance-val {
        font-family:'Rajdhani',sans-serif;
        font-size:38px; font-weight:800;
        color:#FFD700; line-height:1;
        text-shadow:0 0 20px rgba(255,215,0,.35);
      }
      .khb-balance-unit { font-size:11px; color:rgba(255,255,255,.22); margin-top:2px; }

      /* ── Bet amount label ── */
      .khb-bet-label {
        font-size:10px; color:rgba(255,255,255,.28);
        letter-spacing:2.5px; text-transform:uppercase; margin-bottom:10px;
      }

      /* ── Bet grid — casino chip style ── */
      .khb-bet-grid {
        display:flex; gap:7px; justify-content:center;
        flex-wrap:wrap; margin-bottom:10px;
      }
      .kh-bet-btn {
        padding:9px 13px; border-radius:50px;
        border:1.5px solid rgba(255,255,255,.14);
        background:rgba(255,255,255,.04);
        color:rgba(255,255,255,.5);
        cursor:pointer; font-size:13px; font-weight:600;
        font-family:'Inter',sans-serif;
        transition:all .18s; min-width:48px; min-height:38px;
      }
      .kh-bet-btn:hover {
        border-color:rgba(255,190,0,.5); color:#FFD700;
        background:rgba(255,190,0,.1);
        transform:translateY(-1px);
      }
      .kh-bet-btn.selected {
        border-color:#FFD700; color:#FFD700;
        background:rgba(255,200,0,.15);
        box-shadow:0 0 16px rgba(255,200,0,.3);
        transform:translateY(-1px);
      }

      /* ── Custom input ── */
      .khb-custom-input {
        width:100%; box-sizing:border-box;
        padding:11px 14px; border-radius:12px;
        border:1.5px solid rgba(255,255,255,.1);
        background:rgba(255,255,255,.04);
        color:#fff; text-align:center;
        font-size:14px; font-family:'Inter',sans-serif;
        outline:none; margin-bottom:12px; transition:border .2s;
      }
      .khb-custom-input:focus {
        border-color:rgba(255,190,0,.5);
        background:rgba(255,190,0,.04);
      }
      .khb-custom-input::placeholder { color:rgba(255,255,255,.18); }

      /* ── Mult info ── */
      .khb-mult-info {
        background:rgba(0,0,0,.3); border-radius:10px;
        padding:10px 12px; margin-bottom:12px;
        font-size:11px; color:rgba(255,255,255,.32); line-height:1.9;
        border:1px solid rgba(255,255,255,.04);
      }
      .khb-mult-info b { color:#FFD700; }

      /* ── Place bet button ── */
      .khb-place-btn {
        width:100%; padding:16px;
        border-radius:14px; border:none;
        background:linear-gradient(135deg,#FFD700 0%,#FF8C00 100%);
        color:#0D0800; font-weight:800;
        font-size:16px; cursor:pointer; letter-spacing:1.5px;
        font-family:'Rajdhani',sans-serif;
        transition:transform .18s, box-shadow .18s;
        box-shadow:0 4px 24px rgba(255,170,0,.35);
      }
      .khb-place-btn:not(:disabled) {
        animation:khb-pulse-btn 2.2s ease-in-out infinite;
      }
      .khb-place-btn:not(:disabled):hover {
        transform:translateY(-2px) scale(1.01);
        box-shadow:0 8px 36px rgba(255,170,0,.55);
        animation:none;
      }
      .khb-place-btn:not(:disabled):active { transform:translateY(0) scale(.99); }
      .khb-place-btn:disabled {
        opacity:.25; cursor:default;
        transform:none; box-shadow:none; animation:none;
      }

      /* ── Demo link ── */
      .khb-free-demo-btn {
        background:transparent; border:none;
        color:rgba(255,255,255,.22);
        font-size:12px; cursor:pointer; letter-spacing:.5px;
        padding:6px; margin-top:10px;
        font-family:'Inter',sans-serif; transition:color .2s;
      }
      .khb-free-demo-btn:hover { color:rgba(255,255,255,.5); }

      .khb-divider {
        height:1px; background:rgba(255,255,255,.05);
        margin:14px 0 8px;
      }

      /* ── Knife selector ── */
      .khb-knives-label {
        font-size:10px; color:rgba(255,255,255,.28);
        letter-spacing:2px; text-transform:uppercase;
        margin-bottom:8px; margin-top:14px;
      }
      .khb-knives-row { display:flex; gap:6px; margin-bottom:6px; }
      .khb-knife-btn {
        flex:1; padding:10px 4px;
        border-radius:11px; cursor:pointer;
        font-weight:700; font-size:12px; letter-spacing:.5px;
        border:1.5px solid rgba(255,80,0,.25);
        background:rgba(255,80,0,.06);
        color:rgba(255,130,80,.55);
        transition:all .2s; text-align:center;
        font-family:'Inter',sans-serif;
      }
      .khb-knife-btn:hover {
        border-color:rgba(255,80,0,.4);
        color:rgba(255,150,100,.8);
      }
      .khb-knife-btn.active {
        border-color:#FF5500; background:rgba(255,85,0,.2); color:#FF8855;
        box-shadow:0 0 16px rgba(255,85,0,.28);
      }
      .khb-knife-btn .khb-knife-sub {
        display:block; font-size:9px;
        color:rgba(255,255,255,.18); font-weight:400;
        margin-top:2px; letter-spacing:0;
      }
      .khb-knife-btn.active .khb-knife-sub { color:rgba(255,180,130,.45); }

      /* ── Game HUD (during play) ── */
      #kh-game-hud {
        position:fixed; top:calc(64px + env(safe-area-inset-top, 0px)); left:50%;
        transform:translateX(-50%);
        z-index:99985; pointer-events:none; text-align:center;
      }
      #kh-game-hud-inner {
        background:rgba(5,3,0,.92);
        border:1.5px solid rgba(255,180,0,.35);
        border-radius:16px;
        padding:10px 22px 13px;
        backdrop-filter:blur(12px);
        min-width:200px; pointer-events:none;
        box-shadow:0 0 30px rgba(255,130,0,.12), 0 8px 32px rgba(0,0,0,.8);
      }
      #kh-game-hud-inner .khg-label {
        font-size:10px; color:rgba(255,255,255,.28);
        text-transform:uppercase; letter-spacing:2px; margin-bottom:2px;
      }
      #kh-live-mult {
        font-family:'Rajdhani',sans-serif;
        font-size:44px; font-weight:800;
        color:#FFD700; line-height:1;
        text-shadow:0 0 30px rgba(255,215,0,.55), 0 0 60px rgba(255,150,0,.2);
        transition:color .3s;
        animation:kh-mult-pulse 2s ease-in-out infinite;
      }
      @keyframes kh-mult-pulse {
        0%,100%{text-shadow:0 0 20px rgba(255,215,0,.5),0 0 40px rgba(255,150,0,.15);}
        50%{text-shadow:0 0 50px rgba(255,215,0,.85),0 0 80px rgba(255,150,0,.4);}
      }
      #kh-live-mult.rising {
        color:#69F0AE;
        text-shadow:0 0 30px rgba(105,240,174,.7), 0 0 60px rgba(0,200,100,.3);
        animation:kh-mult-rise .4s ease-out;
      }
      #kh-live-payout {
        font-size:13px; color:rgba(255,255,255,.5); margin-top:2px; font-weight:600;
      }
      #kh-live-stage {
        font-size:9px; color:rgba(255,255,255,.2);
        letter-spacing:2px; text-transform:uppercase; margin-top:4px;
      }

      /* ── Cash out button ── */
      #kh-cashout-btn {
        display:block; width:100%; pointer-events:auto;
        margin-top:10px; padding:10px 14px;
        border-radius:11px; border:none;
        background:linear-gradient(135deg,#00C853,#00E676);
        color:#001a08; font-weight:800; font-size:13px;
        cursor:pointer; font-family:'Rajdhani',sans-serif;
        letter-spacing:1.2px; transition:all .18s;
        box-shadow:0 2px 18px rgba(0,200,83,.45);
        white-space:nowrap;
      }
      #kh-cashout-btn:not(:disabled):hover {
        box-shadow:0 4px 28px rgba(0,200,83,.65);
        transform:translateY(-1px);
      }
      #kh-cashout-btn:not(:disabled):active { transform:translateY(0); }
      #kh-cashout-btn:disabled {
        opacity:.28; cursor:default; transform:none; box-shadow:none;
        background:rgba(255,255,255,.1); color:rgba(255,255,255,.3);
      }

      /* ── Multiplier popup ── */
      #kh-mult-popup {
        position:fixed; top:42%; left:50%;
        transform:translate(-50%,-50%);
        z-index:99993; pointer-events:none; text-align:center;
        animation:kh-pop-in .28s cubic-bezier(0.175,.885,.32,1.275) forwards;
      }
      #kh-mult-popup.kh-pop-out { animation:kh-pop-out .28s ease forwards; }
      #kh-mult-popup-inner {
        background:linear-gradient(150deg,#0b1a0b 0%,#060d06 100%);
        border:2px solid rgba(0,230,118,.6);
        border-radius:20px; padding:18px 40px 16px;
        box-shadow:
          0 0 0 1px rgba(0,200,83,.2),
          0 0 50px rgba(0,230,118,.3),
          0 20px 60px rgba(0,0,0,.97);
        min-width:180px;
      }
      .khp-apple { font-size:34px; line-height:1; animation:khb-coin-spin .5s ease-out; }
      .khp-label {
        font-size:9px; letter-spacing:3px; text-transform:uppercase;
        color:rgba(0,230,118,.55); margin-top:5px;
      }
      .khp-mult {
        font-family:'Rajdhani',sans-serif;
        font-size:68px; font-weight:900; line-height:1; color:#00E676;
        text-shadow:0 0 30px rgba(0,230,118,.9), 0 0 70px rgba(0,200,83,.5);
        letter-spacing:-1px;
      }
      .khp-coins { font-size:13px; color:rgba(255,255,255,.4); margin-top:4px; }
      .khp-coins b { color:#FFD700; font-weight:700; }

      /* ── Result overlay ── */
      #kh-result-overlay {
        position:fixed; inset:0; z-index:99995;
        background:rgba(0,0,0,.9);
        display:flex; align-items:center; justify-content:center;
        font-family:'Inter',sans-serif;
      }
      .kh-result-card {
        background:linear-gradient(150deg,#1a1000,#0c0900,#080808);
        border-radius:22px; padding:32px 28px;
        width:320px; max-width:94vw;
        text-align:center; color:#fff; position:relative;
        box-shadow:0 32px 80px rgba(0,0,0,.95);
        animation:kh-result-in .36s cubic-bezier(.175,.885,.32,1.275) forwards;
      }
      .kh-result-card.kh-result-win {
        border:1.5px solid #FFD700;
        box-shadow:0 0 60px rgba(255,200,0,.18),0 32px 80px rgba(0,0,0,.95);
      }
      .kh-result-card.kh-result-cashout {
        border:1.5px solid #00E676;
        box-shadow:0 0 60px rgba(0,230,118,.15),0 32px 80px rgba(0,0,0,.95);
      }
      .kh-result-card.kh-result-lose {
        border:1.5px solid #FF4444;
        box-shadow:0 0 60px rgba(255,68,68,.1),0 32px 80px rgba(0,0,0,.95);
      }
      .kh-result-card.kh-result-demo {
        border:1.5px solid rgba(200,200,200,.25);
        box-shadow:0 0 40px rgba(180,180,180,.07),0 32px 80px rgba(0,0,0,.95);
      }
      .kh-result-title {
        font-family:'Rajdhani',sans-serif;
        font-weight:800; letter-spacing:2px; margin-bottom:4px;
      }
      .kh-result-title-win     { font-size:26px; color:#FFD700; }
      .kh-result-title-cashout { font-size:28px; color:#00E676; }
      .kh-result-title-lose    { font-size:30px; color:#FF4444; }
      .kh-result-title-demo    { font-size:26px; color:rgba(220,220,220,.85); }
      .kh-result-subtitle {
        font-size:11px; letter-spacing:2px; text-transform:uppercase; margin-bottom:14px;
      }
      .kh-result-subtitle-win     { color:rgba(255,200,0,.4); margin:8px 0 14px; }
      .kh-result-subtitle-cashout { color:rgba(0,230,118,.5); }
      .kh-result-subtitle-lose    { color:rgba(255,80,80,.4); margin-bottom:16px; }
      .kh-result-subtitle-demo    { color:rgba(200,200,200,.4); margin-bottom:16px; }
      .kh-result-mult-label {
        font-size:11px; letter-spacing:4px; color:rgba(255,200,0,.5);
        text-transform:uppercase; margin-bottom:4px;
      }
      .kh-result-mult-bigwin {
        font-family:'Rajdhani',sans-serif;
        font-size:64px; font-weight:900; color:#FFD700; line-height:1;
        text-shadow:0 0 50px rgba(255,215,0,.8),0 0 100px rgba(255,150,0,.4);
        animation:kh-win-glow 1.5s ease-in-out infinite;
      }
      .kh-result-mult {
        font-family:'Rajdhani',sans-serif;
        font-size:52px; font-weight:900; line-height:1; margin:6px 0;
      }
      .kh-result-mult-win     { color:#FFD700; text-shadow:0 0 40px rgba(255,215,0,.7); }
      .kh-result-mult-cashout { color:#00E676; text-shadow:0 0 40px rgba(0,230,118,.7); }
      .kh-result-stats { border-radius:14px; padding:14px; margin-bottom:14px; }
      .kh-result-stats-win     { background:rgba(255,180,0,.06); border:1px solid rgba(255,180,0,.2); }
      .kh-result-stats-cashout { background:rgba(0,200,83,.07);  border:1px solid rgba(0,200,83,.25); }
      .kh-result-stats-lose    { background:rgba(255,68,68,.06); border:1px solid rgba(255,68,68,.22); }
      .kh-result-stats-demo    { background:rgba(180,180,180,.04); border:1px solid rgba(180,180,180,.12); font-size:13px; color:rgba(255,255,255,.55); line-height:1.7; }
      .kh-result-row {
        display:flex; justify-content:space-between;
        font-size:13px; margin-bottom:8px;
      }
      .kh-result-row-total {
        display:flex; justify-content:space-between;
        font-weight:800; font-size:22px;
        border-top:1px solid rgba(255,180,0,.2);
        padding-top:10px; margin-top:2px;
      }
      .kh-result-row-total-cashout { border-top-color:rgba(0,200,83,.2); }
      .kh-result-profit { display:flex; justify-content:space-between; font-size:12px; margin-top:4px; }
      .kh-result-col-label   { color:rgba(255,255,255,.35); }
      .kh-result-col-win     { color:#FFD700; }
      .kh-result-col-cashout { color:#00E676; }
      .kh-result-col-lose    { color:rgba(255,100,100,.8); }
      .kh-result-col-bet     { color:#fff; }
      .kh-result-balance { font-size:12px; color:rgba(255,255,255,.35); margin-bottom:14px; }
      .kh-result-balance b { color:#FFD700; }
      .kh-result-tip {
        font-size:11px; color:rgba(255,100,80,.5);
        margin-top:6px; padding-top:8px;
        border-top:1px solid rgba(255,68,68,.15);
      }
      .kh-result-tip b { color:#00E676; }
      .kh-result-btn-primary {
        width:100%; padding:15px; border-radius:13px; border:none;
        background:linear-gradient(135deg,#FFD700,#FF8C00);
        color:#0D0800; font-weight:800; font-size:15px;
        cursor:pointer; margin-bottom:8px; letter-spacing:1px;
        font-family:'Rajdhani',sans-serif;
        box-shadow:0 4px 24px rgba(255,170,0,.4); display:block;
      }
      .kh-result-btn-secondary {
        width:100%; padding:10px; border-radius:12px;
        border:1.5px solid rgba(255,255,255,.12);
        background:rgba(255,255,255,.04);
        color:rgba(255,255,255,.45); cursor:pointer;
        font-size:13px; margin-bottom:5px;
        font-family:'Inter',sans-serif; display:block;
      }
      .kh-result-btn-close {
        width:100%; padding:8px; border-radius:10px;
        border:none; background:transparent;
        color:rgba(255,255,255,.18); cursor:pointer;
        font-size:11px; font-family:'Inter',sans-serif; display:block;
      }

      /* ── Bet overlay close button ── */
      #kh-bet-close {
        position:absolute; top:10px; right:12px;
        background:rgba(255,255,255,.07);
        border:1px solid rgba(255,255,255,.1);
        border-radius:50%; width:44px; height:44px;
        display:flex; align-items:center; justify-content:center;
        cursor:pointer; color:rgba(255,255,255,.35);
        font-size:18px; line-height:1; box-sizing:border-box;
        transition:background .2s, border-color .2s, color .2s;
      }
      #kh-bet-close:hover {
        background:rgba(255,80,80,.15);
        border-color:rgba(255,80,80,.3);
        color:rgba(255,120,120,.9);
      }
    `;
    document.head.appendChild(s);
  })();

  var API = window.KnifeHitAPI;
  var API_URL = (window.KH_CONFIG && window.KH_CONFIG.apiUrl) || 'http://localhost:5001';
  var sessionToken = null;
  var COINS_KEY = 'knifehit_coins';
  var BALANCE_KEY = 'kh_balance';
  var currentBetId = null; // ID da aposta no backend

  // ─── CONFIG ──────────────────────────────────────────
  var MODE = localStorage.getItem('kh_game_mode') || 'normal'; // 'demo' | 'normal'
  var POLL_INTERVAL = 200; // ms entre polls do C2

  // ─── MATEMÁTICA: Maçãs e Facas (PDF) ────────────────
  // Fórmula: P = C(N-M, k) / C(N, k)  |  Mult = RTP / P
  var BOARD_N = 25;  // Total de posições do tabuleiro
  var RTP_RATE = 0.97; // Return to Player: 97% (house edge 3%)
  var numKnives = parseInt(localStorage.getItem('kh_num_knives')) || 3; // Facas (M)

  // Combinação C(n, k) — sem overflow usando divisão incremental
  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    k = Math.min(k, n - k);
    var r = 1;
    for (var i = 0; i < k; i++) {
      r = r * (n - i) / (i + 1);
    }
    return r;
  }

  // Multiplicador baseado na fórmula do PDF: Mult = RTP / P, onde P = C(N-M,k)/C(N,k)
  // k = maçãs reveladas (stages completados no Knife Hit)
  var MAX_MULT = 1000; // Teto de multiplicador para evitar payouts absurdos

  function getMultiplier(k) {
    if (!k || k <= 0) return 0;
    var apples = BOARD_N - numKnives; // N - M
    var kCapped = Math.min(k, apples); // Cap: não pode revelar mais maçãs do que existem
    var p = comb(apples, kCapped) / comb(BOARD_N, kCapped);
    if (!p || p <= 0) return 0;
    var raw = RTP_RATE / p;
    return parseFloat(Math.min(raw, MAX_MULT).toFixed(2));
  }

  function setKnives(m) {
    numKnives = m;
    localStorage.setItem('kh_num_knives', m);
    showBetOverlay(); // Reconstrói overlay com novos multiplicadores
  }

  // Retorna texto com exemplos de multiplicadores para o número de facas atual
  function buildMultInfo() {
    var examples = [1, 3, 5, 10];
    var parts = [];
    for (var i = 0; i < examples.length; i++) {
      var k = examples[i];
      var mult = getMultiplier(k);
      if (mult > 0) parts.push('Moeda ' + k + ': <b>' + mult.toFixed(2) + '×</b>');
    }
    return parts.join(' &nbsp;|&nbsp; ');
  }

  // SpeedList por modo
  var SPEED_DEMO   = [30, 35, 38, 40, 42, 45, 48, 50, 52, 55, 58, 60, 62, 65, 68, 70, 72, 75, 78, 80];
  var SPEED_NORMAL = [55, 65, 72, 78, 85, 92, 100, 110, 120, 130, 140, 150, 165, 180, 200, 220, 240, 260, 280, 300];

  // ─── STATE ───────────────────────────────────────────
  var currentBet = 0;
  var lastBetAmount = 0;
  var gameActive = false;
  var lastStep = -1;
  var lastLose = 0;
  var lastNewGame = -1; // Rastreia mudanças na variável C2 'New' (independente de lastStep)
  var pollTimer = null;
  var betPlaced = false;
  var hasCashedOut = false;
  var prevModeBeforeDemo = null; // Guarda mode anterior ao demo gratuito
  var difficultyTimers = []; // IDs dos setTimeouts de applyDifficulty (para cancelamento)
  var menuInterceptor = null; // Camada transparente que intercepta cliques no Menu do C2
  // Rastreia a promise pendente do backend ao registrar aposta.
  // Necessário para evitar race: se o jogo terminar antes da promise resolver,
  // currentBetId ainda é null — aguardamos a promise antes de chamar resolveBet.
  var _pendingBetPromise = null;

  // ─── C2 RUNTIME ACCESS ───────────────────────────────
  function getC2Runtime() {
    if (typeof cr_getC2Runtime === 'function') {
      return cr_getC2Runtime();
    }
    return null;
  }

  function getRunningLayout() {
    var rt = getC2Runtime();
    return rt && rt.running_layout ? rt.running_layout : null;
  }

  // ─── C2 VARIABLE ACCESS ──────────────────────────────
  function getC2Var(name) {
    try {
      var rt = getC2Runtime();
      if (!rt) return null;
      var vars = rt.all_global_vars;
      if (!vars) return null;
      for (var i = 0; i < vars.length; i++) {
        if (vars[i].name === name) return vars[i];
      }
    } catch(e) {}
    return null;
  }

  function getC2VarValue(name) {
    var v = getC2Var(name);
    return v ? v.data : null;
  }

  function setC2VarValue(name, value) {
    var v = getC2Var(name);
    if (v) {
      try { v.setValue(value); return true; } catch(e) {}
    }
    return false;
  }

  // ─── WALLET ──────────────────────────────────────────
  function getBalance() {
    return parseInt(localStorage.getItem(BALANCE_KEY)) || 0;
  }

  function setBalance(amount) {
    localStorage.setItem(BALANCE_KEY, amount);
    // Não escrever COINS_KEY aqui: dispara o hook do api-bridge que faz fetch
    // ao backend e pode restaurar o saldo pré-dedução antes da aposta ser
    // confirmada. BALANCE_KEY é a fonte autoritativa; o HUD é atualizado
    // diretamente por updateBalanceDisplay().
    // Mantém KH_AUTH em sincronia para evitar stale ao re-render do HUD
    if (window.KH_AUTH) window.KH_AUTH.coins = amount;
    updateBalanceDisplay();
  }

  function addBalance(amount) {
    setBalance(getBalance() + amount);
  }

  function deductBalance(amount) {
    setBalance(Math.max(0, getBalance() - amount));
  }

  function getToken() {
    // Prioridade: window.KH_AUTH (auth.js) > kh_token (localStorage) > api-bridge guest
    if (window.KH_AUTH && window.KH_AUTH.token) return window.KH_AUTH.token;
    if (sessionToken) return sessionToken;
    var stored = localStorage.getItem('kh_token');
    if (stored) { sessionToken = stored; return sessionToken; }
    if (API && API.getToken) { sessionToken = API.getToken(); return sessionToken; }
    return null;
  }

  function apiCall(method, path, body) {
    var token = getToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function() { controller.abort(); }, 10000) : null;
    return fetch(API_URL + path, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller ? controller.signal : undefined
    }).then(function(r) {
      if (timeoutId) clearTimeout(timeoutId);
      if (!r.ok) throw new Error('API error ' + r.status);
      return r.json();
    }).catch(function(e) {
      if (timeoutId) clearTimeout(timeoutId);
      throw e;
    });
  }

  // ─── BET API CALLS ───────────────────────────────────
  function placeBetBackend(amount, mode) {
    return apiCall('POST', '/api/bet/place', { amount: amount, mode: mode, knives: numKnives });
  }

  function resolveBetBackend(betId, stage, payout) {
    return apiCall('POST', '/api/bet/resolve', { bet_id: betId, stage: stage, payout: payout });
  }

  function updateBalanceDisplay() {
    var bal = getBalance();
    var el = document.getElementById('kh-bet-balance');
    if (el) el.textContent = bal;
    // Atualiza HUD principal (auth.js) em tempo real
    var hudEl = document.getElementById('kh-hud-coins');
    if (hudEl) {
      hudEl.textContent = Number(bal).toLocaleString('pt-BR');
      hudEl.classList.remove('bump');
      void hudEl.offsetWidth; // força reflow para reiniciar animação
      hudEl.classList.add('bump');
      setTimeout(function() { hudEl.classList.remove('bump'); }, 400);
    }
    var brlEl = document.getElementById('kh-hud-brl');
    if (brlEl) brlEl.textContent = Number(bal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    // Não setar ApplesNum/Apples com o saldo: são variáveis de mecânica do jogo
    // (maçãs coletadas na rodada), não campos de display de carteira.
  }

  // ─── MENU INTERCEPTOR ────────────────────────────────
  // Camada transparente sobre o canvas C2 no Menu.
  // Garante que qualquer toque/clique em "Start" sempre abre o overlay de aposta.
  function showMenuInterceptor() {
    if (menuInterceptor || betPlaced) return;
    // Não criar interceptor se usuário estiver em página de perfil (BUG #5 fix)
    if (document.querySelector('.kh-page') || document.getElementById('kh-profile-sheet')) return;
    menuInterceptor = document.createElement('div');
    menuInterceptor.id = 'kh-menu-interceptor';
    menuInterceptor.style.cssText = 'position:fixed;inset:0;z-index:99985;background:transparent;cursor:pointer;';
    function onTap(e) {
      e.preventDefault();
      if (!betPlaced) showBetOverlay();
    }
    menuInterceptor.addEventListener('click', onTap);
    menuInterceptor.addEventListener('touchstart', onTap, { passive: false });
    document.body.appendChild(menuInterceptor);
  }

  function removeMenuInterceptor() {
    if (menuInterceptor) {
      menuInterceptor.remove();
      menuInterceptor = null;
    }
  }

  // ─── GAME MONITOR (polling) ──────────────────────────
  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(pollC2State, POLL_INTERVAL);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    difficultyTimers.forEach(function(id) { clearTimeout(id); });
    difficultyTimers = [];
    removeMenuInterceptor();
  }

  function pollC2State() {
    var layout = getRunningLayout();
    if (!layout) return;

    if (layout.name === 'Menu') {
      // No Menu: intercepta cliques se nenhuma aposta foi feita
      if (!betPlaced) showMenuInterceptor();
      else removeMenuInterceptor();
      return;
    }
    // Fora do Menu (jogo rodando): remove interceptador
    removeMenuInterceptor();

    var lose = getC2VarValue('Lose');
    var step = getC2VarValue('Step');
    var knives = getC2VarValue('Knives');
    var newGame = getC2VarValue('New');

    // Detecta game over — só quando a partida realmente começou (onNewGame define gameActive=true)
    // lastLose === -1 significa "ainda não lemos o estado inicial": ignora para evitar
    // falso positivo com Lose=1 do jogo anterior.
    if (lose === 1 && lastLose === 0 && gameActive && betPlaced) {
      handleGameOver(step || lastStep);
    }

    // Detecta novo jogo — usa lastNewGame para rastrear mudanças na var C2 'New'
    if (newGame !== null && newGame !== lastNewGame) {
      lastNewGame = newGame;
      if (step === 0 && lose === 0) {
        onNewGame();
      }
    }

    // Primeiro tick (lastLose === -1): registra estado real do C2 sem reagir.
    // Evita falso handleGameOver com Lose=1 do jogo anterior.
    if (lastLose === -1) {
      lastLose = lose || 0;
      return;
    }

    // Atualiza HUD quando step muda E:
    //   a) a partida está oficialmente ativa (onNewGame disparou), OU
    //   b) step > 0 com aposta ativa e jogo não encerrado — fallback caso
    //      a variável C2 'New' nunca mude e onNewGame não dispare.
    var stepChanged = step !== null && step !== undefined && step !== lastStep;
    var canUpdate   = gameActive || (betPlaced && step > 0 && lose === 0);
    if (stepChanged && canUpdate) {
      if (!gameActive && step > 0) gameActive = true; // ativa pelo 1º step visível
      lastStep = step;
      updateLiveHUD(step);
    }

    lastLose = lose || 0;
  }

  function applyDifficulty() {
    var speeds = MODE === 'demo' ? SPEED_DEMO : SPEED_NORMAL;
    var jsonStr = JSON.stringify(speeds);
    // Tenta setar via setValue
    var v = getC2Var('SpeedList');
    if (v) {
      try {
        v.setValue(jsonStr);
        v.data = jsonStr; // força também
      } catch(e) {}
    }
    console.log('[Betting] Difficulty applied:', MODE, speeds.slice(0, 5).join(',') + '...');
  }

  function updateLiveHUD(step) {
    var mult = getMultiplier(step);
    var multEl = document.getElementById('kh-live-mult');
    var payoutEl = document.getElementById('kh-live-payout');
    var stageEl = document.getElementById('kh-live-stage');
    var cashoutBtn = document.getElementById('kh-cashout-btn');

    if (multEl) {
      multEl.textContent = mult.toFixed(2) + '×';
      if (step > 0) {
        multEl.classList.add('rising');
        setTimeout(function() { multEl && multEl.classList.remove('rising'); }, 600);
      }
    }
    var payout = currentBet > 0 ? Math.floor(currentBet * mult) : 0;
    if (currentBet > 0) {
      if (payoutEl) payoutEl.textContent = payout > 0 ? '→ ' + payout.toLocaleString('pt-BR') + ' coins' : 'aguardando moeda 1…';
      if (cashoutBtn) {
        if (step > 0 && mult > 0) {
          cashoutBtn.disabled = false;
          cashoutBtn.textContent = '💰 SACAR ' + payout.toLocaleString('pt-BR') + ' coins';
        } else {
          cashoutBtn.disabled = true;
          cashoutBtn.textContent = 'Colete 1 moeda para sacar';
        }
      }
    }
    // Popup de multiplicador a cada moeda — mostra sempre (bet ou demo)
    if (step > 0 && betPlaced && !hasCashedOut) {
      showMultiplierPopup(step, mult, payout);
    }
    if (stageEl) stageEl.textContent = 'MOEDA ' + (step || 0);
  }

  // ─── POPUP: MULTIPLICADOR (aparece a cada maçã) ──────
  var popupTimer = null;
  function showMultiplierPopup(step, mult, payout) {
    // Remove popup anterior imediatamente
    var prev = document.getElementById('kh-mult-popup');
    if (prev) prev.remove();
    if (popupTimer) { clearTimeout(popupTimer); popupTimer = null; }

    var popup = document.createElement('div');
    popup.id = 'kh-mult-popup';
    var payoutLine = payout > 0
      ? '<div class="khp-coins">Saque agora: <b>' + payout.toLocaleString('pt-BR') + ' coins</b></div>'
      : '<div class="khp-coins" style="color:rgba(255,255,255,.2)">DEMO</div>';
    popup.innerHTML =
      '<div id="kh-mult-popup-inner">' +
        '<div class="khp-apple">🪙</div>' +
        '<div class="khp-label">MOEDA ' + step + '</div>' +
        '<div class="khp-mult">' + mult.toFixed(2) + '×</div>' +
        payoutLine +
      '</div>';
    document.body.appendChild(popup);

    // Some após 1.6 segundos
    popupTimer = setTimeout(function() {
      var el = document.getElementById('kh-mult-popup');
      if (el) {
        el.classList.add('kh-pop-out');
        setTimeout(function() {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 350);
      }
      popupTimer = null;
    }, 1600);
  }

  // ─── GAME EVENT HANDLERS ─────────────────────────────
  function onNewGame() {
    if (!betPlaced) return;
    gameActive = true;
    lastStep = 0;
    lastLose = 0;

    // Aplica dificuldade após um curto delay (C2 precisa inicializar)
    difficultyTimers.push(setTimeout(applyDifficulty, 500));
    difficultyTimers.push(setTimeout(applyDifficulty, 1500));

    // Esconde overlay de aposta
    var betOverlay = document.getElementById('kh-bet-overlay');
    if (betOverlay) betOverlay.style.display = 'none';
  }

  // ─── CASH OUT (Mines: saque antecipado) ─────────────
  function handleCashOut() {
    if (hasCashedOut || !betPlaced || currentBet === 0) return;
    if (lastStep <= 0) return; // Nenhum stage completado ainda

    hasCashedOut = true;
    gameActive = false;
    betPlaced = false;
    stopPolling();
    removeMultPopup();
    removeHUD();

    var mult = getMultiplier(lastStep);
    var payout = Math.floor(currentBet * mult);
    var profit = payout - currentBet;

    addBalance(payout);

    function doResolveCashout(betId) {
      resolveBetBackend(betId, lastStep, payout).then(function(data) {
        setBalance(data.coins);
      }).catch(function(err) {
        // Rollback do crédito otimista se o backend rejeitar
        setBalance(Math.max(0, getBalance() - payout));
        console.error('[Betting] Backend cashout resolve failed:', err);
        if (window.showToast) showToast('⚠️ Saque não confirmado pelo servidor. Saldo ajustado.', 'error');
      });
    }

    if (currentBetId) {
      doResolveCashout(currentBetId);
    } else if (_pendingBetPromise) {
      // Race: aposta ainda não confirmada pelo backend — aguarda e resolve depois
      _pendingBetPromise.then(function() {
        if (currentBetId) doResolveCashout(currentBetId);
      });
    }

    if (API && API.saveSession) {
      API.saveSession(lastStep, payout, 0, lastStep).catch(function(){});
    }

    showResultOverlay(lastStep, mult, payout, profit, true);
  }

  function handleGameOver(finalStage) {
    if (hasCashedOut) return; // Já sacou, ignora morte

    gameActive = false;
    betPlaced = false;
    stopPolling();
    removeMultPopup(); // Garante que popup de multiplicador não fica preso na tela
    removeHUD();

    // Demo grátis: sem payout, tela especial
    if (currentBet === 0) {
      showResultOverlay(finalStage || 0, 0, 0, 0, false);
      return;
    }

    // Mines: morte = perda total (payout sempre 0, independente do stage)
    var payout = 0;
    var profit = -currentBet;
    var mult = 0;

    function doResolveLoss(betId) {
      resolveBetBackend(betId, finalStage || 0, 0).then(function(data) {
        setBalance(data.coins);
        console.log('[Betting] Bet lost. Stage:', finalStage, 'Coins now:', data.coins);
      }).catch(function(err) {
        console.error('[Betting] Backend resolve failed:', err);
        if (window.showToast) showToast('⚠️ Erro ao sincronizar resultado. Verifique seu saldo.', 'error');
      });
    }

    if (currentBetId) {
      doResolveLoss(currentBetId);
    } else if (_pendingBetPromise) {
      // Race: backend ainda não confirmou a aposta — aguarda antes de resolver
      _pendingBetPromise.then(function() {
        if (currentBetId) doResolveLoss(currentBetId);
      });
    }

    if (API && API.saveSession) {
      API.saveSession(finalStage || 0, 0, 0, finalStage || 1).catch(function(){});
    }

    showResultOverlay(finalStage || 0, mult, payout, profit, false);
  }

  // ─── OVERLAY: TELA DE APOSTA ─────────────────────────
  function showBetOverlay() {
    // Não mostrar se o usuário está em uma página de perfil ou no sheet
    if (document.querySelector('.kh-page') || document.getElementById('kh-profile-sheet')) return;
    removeOverlays();
    var balance = getBalance();
    var isDemo = MODE === 'demo';

    // Opções de facas: [M, label, subtext]
    var knifeOptions = [
      [1,  '1 Faca',  'Fácil'],
      [3,  '3 Facas', 'Médio'],
      [5,  '5 Facas', 'Difícil'],
      [10, '10 Facas','Extremo']
    ];

    var html = '<div id="kh-bet-overlay"><div class="khb-card">';

    // Botão fechar (X)
    html += '<button id="kh-bet-close">✕</button>';

    // Cabeçalho
    html += '<div class="khb-title">🎯 KNIFE HIT</div>';
    html += '<div class="khb-subtitle">Moedas &amp; Facas · RTP 97% · Saque na hora</div>';

    // Seletor de modo
    html += '<div class="khb-mode-row">';
    html += '<button id="kh-mode-demo" class="khb-mode-btn demo' + (isDemo ? ' active' : '') + '">DEMO</button>';
    html += '<button id="kh-mode-normal" class="khb-mode-btn normal' + (!isDemo ? ' active' : '') + '">NORMAL</button>';
    html += '</div>';
    html += '<div id="kh-mode-info" class="khb-mode-info">' + (isDemo ? 'Rotação lenta · Ideal para treinar' : 'Rotação rápida · Vale grana de verdade') + '</div>';

    // Seletor de facas
    html += '<div class="khb-knives-label">🗡️ Facas no tabuleiro (risco)</div>';
    html += '<div class="khb-knives-row">';
    for (var knifeIdx = 0; knifeIdx < knifeOptions.length; knifeIdx++) {
      var opt = knifeOptions[knifeIdx];
      var isActive = opt[0] === numKnives;
      html += '<button class="khb-knife-btn' + (isActive ? ' active' : '') + '" data-knives="' + opt[0] + '">';
      html += opt[1];
      html += '<span class="khb-knife-sub">' + opt[2] + '</span>';
      html += '</button>';
    }
    html += '</div>';

    // Saldo
    html += '<div class="khb-balance-box">';
    html += '<div class="khb-balance-label">Seu saldo</div>';
    html += '<div id="kh-bet-balance" class="khb-balance-val">' + balance + '</div>';
    html += '<div class="khb-balance-unit">coins</div>';
    html += '</div>';

    // Valor da aposta
    html += '<div class="khb-bet-label">Valor da aposta</div>';
    html += '<div class="khb-bet-grid">';
    var betAmounts = [10, 25, 50, 100, 250];
    for (var betIdx = 0; betIdx < betAmounts.length; betIdx++) {
      html += '<button class="kh-bet-btn" data-amt="' + betAmounts[betIdx] + '">' + betAmounts[betIdx] + '</button>';
    }
    html += '</div>';
    html += '<input id="kh-bet-custom" class="khb-custom-input" type="number" placeholder="Outro valor..." min="1">';

    // Multiplicadores dinâmicos baseados na fórmula do PDF
    html += '<div class="khb-mult-info">';
    html += buildMultInfo() + '<br>';
    html += '<span style="color:rgba(0,230,118,0.6)">💰 Saque a qualquer momento ou perca tudo ao morrer!</span>';
    html += '</div>';

    // Botão apostar
    html += '<button id="kh-btn-place-bet" class="khb-place-btn" disabled>ESCOLHA UM VALOR</button>';

    // Demo grátis
    html += '<div class="khb-divider"></div>';
    html += '<button id="kh-btn-free-demo" class="khb-free-demo-btn">▶ Jogar demo grátis sem apostas</button>';

    html += '</div></div>';

    document.body.insertAdjacentHTML('beforeend', html);
    currentBet = 0;

    // Event listeners
    setTimeout(function() {
      // Fechar overlay sem apostar
      var closeBtn = document.getElementById('kh-bet-close');
      if (closeBtn) closeBtn.addEventListener('click', function() {
        var ov = document.getElementById('kh-bet-overlay');
        if (ov) ov.remove();
      });

      // Botões de valor
      var betBtns = document.querySelectorAll('.kh-bet-btn');
      for (var btnIdx = 0; btnIdx < betBtns.length; btnIdx++) {
        betBtns[btnIdx].addEventListener('click', function() {
          var amt = parseInt(this.getAttribute('data-amt'));
          selectBet(amt);
        });
      }

      // Custom input
      var customEl = document.getElementById('kh-bet-custom');
      if (customEl) {
        customEl.addEventListener('input', function() {
          var v = parseInt(this.value) || 0;
          if (v > 0) selectBet(v);
        });
      }

      // Place bet button
      var placeBtn = document.getElementById('kh-btn-place-bet');
      if (placeBtn) {
        placeBtn.addEventListener('click', placeBet);
      }

      // Mode buttons
      var demoBtn = document.getElementById('kh-mode-demo');
      var normalBtn = document.getElementById('kh-mode-normal');
      if (demoBtn) demoBtn.addEventListener('click', function() { setMode('demo'); });
      if (normalBtn) normalBtn.addEventListener('click', function() { setMode('normal'); });

      // Botões de facas
      var knifeBtns = document.querySelectorAll('.khb-knife-btn');
      for (var kBtnIdx = 0; kBtnIdx < knifeBtns.length; kBtnIdx++) {
        knifeBtns[kBtnIdx].addEventListener('click', function() {
          var m = parseInt(this.getAttribute('data-knives'));
          setKnives(m);
        });
      }

      // Demo grátis
      var freeDemoBtn = document.getElementById('kh-btn-free-demo');
      if (freeDemoBtn) freeDemoBtn.addEventListener('click', playFreeDemo);
    }, 100);
  }

  function selectBet(amount) {
    currentBet = amount;
    var balance = getBalance();
    var btn = document.getElementById('kh-btn-place-bet');
    var infoEl = document.getElementById('kh-mode-info');

    // Highlight do botão selecionado via classe CSS
    var btns = document.querySelectorAll('.kh-bet-btn');
    for (var i = 0; i < btns.length; i++) {
      var amt = parseInt(btns[i].getAttribute('data-amt'));
      btns[i].classList.toggle('selected', amt === amount);
    }

    if (balance === 0) {
      btn.textContent = '💰 DEPOSITE PARA JOGAR';
      btn.disabled = true;
      btn.style.background = 'linear-gradient(135deg,#FFD700,#CC8800)';
      btn.onclick = function() {
        if (window.KH_PROFILE && window.KH_PROFILE.openDeposit) {
          var overlay = document.getElementById('kh-bet-overlay');
          if (overlay) overlay.style.display = 'none';
          window.KH_PROFILE.openDeposit();
        }
      };
    } else if (amount > balance) {
      btn.textContent = 'SALDO INSUFICIENTE';
      btn.disabled = true;
      btn.style.background = '';
      btn.onclick = null;
    } else if (amount <= 0) {
      btn.textContent = 'ESCOLHA UM VALOR';
      btn.disabled = true;
      btn.style.background = '';
      btn.onclick = null;
    } else {
      // Mostra ganho potencial na 5ª moeda com a fórmula real
      var mult5 = getMultiplier(5);
      var potencial = Math.floor(amount * mult5);
      btn.textContent = 'APOSTAR ' + amount + ' · MOEDA 5: ~' + potencial.toLocaleString('pt-BR') + ' coins';
      btn.disabled = false;
      btn.style.background = '';
      btn.onclick = null;
    }
  }

  function setMode(mode) {
    MODE = mode;
    localStorage.setItem('kh_game_mode', mode);
    // Recria overlay
    showBetOverlay();
  }

  function placeBet() {
    if (betPlaced) return; // Guard contra double-invocation
    if (currentBet <= 0 || currentBet > getBalance()) return;

    var amount = currentBet;
    var mode = MODE;

    // Desabilita botão imediatamente e mostra loading state
    var placeBtn = document.getElementById('kh-btn-place-bet');
    var originalBtnText = placeBtn ? placeBtn.textContent : '';
    if (placeBtn) {
      placeBtn.disabled = true;
      placeBtn.textContent = 'Processando aposta…';
    }

    // Deduz localmente primeiro (otimista)
    deductBalance(amount);

    // Chama backend — guarda promise para evitar race com handleGameOver/handleCashOut
    _pendingBetPromise = placeBetBackend(amount, mode).then(function(data) {
      currentBetId = data.bet_id;
      _pendingBetPromise = null;
      setBalance(data.coins); // sincroniza com valor real do backend
      console.log('[Betting] Bet placed backend:', data.bet_id, 'coins:', data.coins);
    }).catch(function(err) {
      _pendingBetPromise = null;
      // Rollback local se backend falhar
      betPlaced = false;
      gameActive = false;
      addBalance(amount);
      currentBetId = null;
      console.error('[Betting] Backend bet failed:', err);
      var msg = (err && err.status === 409)
        ? 'Aposta já registrada. Tente novamente em alguns segundos.'
        : 'Erro ao registrar aposta. Tente novamente.';
      if (window.showToast) {
        showToast(msg, 'error');
      }
      showBetOverlay();
    });

    lastBetAmount = amount; // Guarda para "Apostar Novamente"
    betPlaced = true;
    // gameActive permanece false até onNewGame() ser chamado pelo polling.
    // Setar true aqui causaria falso handleGameOver: o C2 ainda tem Lose/Step
    // do jogo anterior quando o polling começa.
    gameActive = false;
    hasCashedOut = false;
    lastStep = -1;
    lastLose = -1; // -1 = "ainda não lemos o estado real do C2"

    // Esconde overlay de aposta
    var overlay = document.getElementById('kh-bet-overlay');
    if (overlay) overlay.style.display = 'none';

    // Mostra HUD durante o jogo
    showGameHUD();

    // Inicia polling do C2
    startPolling();

    // Tenta aplicar dificuldade
    difficultyTimers.push(setTimeout(applyDifficulty, 500));
    difficultyTimers.push(setTimeout(applyDifficulty, 1500));
    difficultyTimers.push(setTimeout(applyDifficulty, 3000));

    console.log('[Betting] Bet placed:', currentBet, 'Mode:', MODE);
  }

  // ─── OVERLAY: HUD DURANTE O JOGO (Mines-style) ──────
  function showGameHUD() {
    removeHUD();
    var hud = document.createElement('div');
    hud.id = 'kh-game-hud';
    var isDemo = (currentBet === 0);
    var modeLabel = isDemo ? 'DEMO GRÁTIS' : (currentBet + ' coins apostados');
    var cashoutHtml = isDemo ? '' :
      '<button id="kh-cashout-btn" disabled>Colete 1 moeda para sacar</button>';
    hud.innerHTML =
      '<div id="kh-game-hud-inner">' +
        '<div class="khg-label">' + modeLabel + '</div>' +
        '<div id="kh-live-mult">0.00×</div>' +
        '<div id="kh-live-payout">aguardando moeda 1…</div>' +
        '<div id="kh-live-stage">MOEDA 0</div>' +
        cashoutHtml +
      '</div>';
    document.body.appendChild(hud);
    if (!isDemo) {
      setTimeout(function() {
        var btn = document.getElementById('kh-cashout-btn');
        if (btn) btn.addEventListener('click', handleCashOut);
      }, 100);
    }
  }

  function removeHUD() {
    var el = document.getElementById('kh-game-hud');
    if (el) el.remove();
  }

  // ─── EFEITO: MOEDAS VOANDO (win/cashout) ────────────
  function spawnFloatingCoins() {
    for (var i = 0; i < 7; i++) {
      (function(idx) {
        var coin = document.createElement('div');
        coin.style.cssText =
          'position:fixed;z-index:99996;font-size:24px;pointer-events:none;' +
          'left:' + (35 + Math.random() * 30) + '%;' +
          'top:' + (42 + Math.random() * 18) + '%;' +
          'animation:khb-float-coin .85s ease-out forwards;' +
          'animation-delay:' + (idx * 0.07) + 's;opacity:1';
        coin.textContent = '🪙'; // 🪙
        document.body.appendChild(coin);
        setTimeout(function() {
          if (coin.parentNode) coin.parentNode.removeChild(coin);
        }, 1050 + idx * 70);
      })(i);
    }
  }

  function spawnConfetti() {
    var symbols = ['✨', '⭐', '💫', '🌟'];
    for (var i = 0; i < 24; i++) {
      (function(idx) {
        var conf = document.createElement('div');
        conf.style.cssText =
          'position:fixed;z-index:99995;font-size:' + (14 + Math.random() * 10) + 'px;pointer-events:none;' +
          'left:' + Math.random() * 100 + '%;top:-20px;' +
          'animation:khb-confetti-fall ' + (1.5 + Math.random() * 1.5) + 's linear forwards;' +
          'animation-delay:' + (idx * 0.055) + 's';
        conf.textContent = symbols[Math.floor(Math.random() * symbols.length)];
        document.body.appendChild(conf);
        setTimeout(function() {
          if (conf.parentNode) conf.parentNode.removeChild(conf);
        }, 3500 + idx * 55);
      })(i);
    }
  }

  // ─── OVERLAY: RESULTADO ──────────────────────────────
  function showResultOverlay(stage, mult, payout, profit, isCashout) {
    var overlay = document.createElement('div');
    overlay.id = 'kh-result-overlay';

    var isDemo = (currentBet === 0);
    var cardVariant, title;
    if (isDemo) {
      cardVariant = 'kh-result-demo'; title = 'DEMO CONCLUÍDO!';
    } else if (isCashout) {
      cardVariant = 'kh-result-cashout'; title = '💰 SAQUE REALIZADO!';
    } else if (profit > 0) {
      var isBigWin = currentBet > 0 && mult >= 3;
      cardVariant = 'kh-result-win'; title = isBigWin ? '🔥 BIG WIN!' : '🏆 VOCÊ GANHOU!';
    } else {
      cardVariant = 'kh-result-lose'; title = '💥 PERDEU!';
    }

    // Botões reutilizáveis — "play again" faz quickReplay (sem abrir overlay)
    var canRebet = !isDemo && lastBetAmount > 0 && lastBetAmount <= getBalance();
    var playAgainLabel = isDemo
      ? '▶ DEMO NOVAMENTE'
      : (canRebet ? '🎲 APOSTAR NOVAMENTE · ' + lastBetAmount + ' coins' : '🎲 JOGAR NOVAMENTE');
    var BTN_PLAY   = '<button id="kh-btn-play-again" class="kh-result-btn-primary">' + playAgainLabel + '</button>';
    var BTN_CHANGE = '<button id="kh-btn-change-bet" class="kh-result-btn-secondary">' + (isDemo ? '💰 Quero apostar de verdade' : 'Mudar aposta / configurações') + '</button>';
    var BTN_EXIT   = '<button id="kh-btn-exit" class="kh-result-btn-close">Fechar</button>';

    var bodyHtml;
    if (isDemo) {
      bodyHtml = [
        '<div class="kh-result-title kh-result-title-demo">' + title + '</div>',
        '<div class="kh-result-subtitle kh-result-subtitle-demo">MOEDA ' + stage + ' · SEM APOSTAS</div>',
        '<div class="kh-result-stats kh-result-stats-demo">',
          'Modo demo · treino gratuito<br>',
          '<b style="color:#FFD700">Deposite e aposte para ganhar de verdade!</b>',
        '</div>',
        '<div class="kh-result-balance">Saldo: <b>' + Number(getBalance()).toLocaleString('pt-BR') + '</b> coins</div>',
        BTN_PLAY, BTN_CHANGE, BTN_EXIT,
      ].join('');
    } else if (isCashout) {
      bodyHtml = [
        '<div class="kh-result-title kh-result-title-cashout">' + title + '</div>',
        '<div class="kh-result-mult kh-result-mult-cashout">' + mult.toFixed(2) + '×</div>',
        '<div class="kh-result-subtitle kh-result-subtitle-cashout">MOEDA ' + stage + ' · SAQUE ANTECIPADO</div>',
        '<div class="kh-result-stats kh-result-stats-cashout">',
          '<div class="kh-result-row"><span class="kh-result-col-label">Aposta</span><span class="kh-result-col-bet">' + Number(currentBet).toLocaleString('pt-BR') + ' coins</span></div>',
          '<div class="kh-result-row-total kh-result-row-total-cashout"><span class="kh-result-col-label">Recebeu</span><span class="kh-result-col-cashout">+' + Number(payout).toLocaleString('pt-BR') + ' coins</span></div>',
          '<div class="kh-result-profit"><span class="kh-result-col-label">Lucro</span><span class="kh-result-col-cashout">+' + Number(profit).toLocaleString('pt-BR') + ' coins</span></div>',
        '</div>',
        '<div class="kh-result-balance">Saldo: <b>' + Number(getBalance()).toLocaleString('pt-BR') + '</b> coins</div>',
        BTN_PLAY, BTN_CHANGE, BTN_EXIT,
      ].join('');
    } else if (profit > 0) {
      var multHtml = isBigWin
        ? '<div class="kh-result-mult-label">MULTIPLICADOR</div><div class="kh-result-mult-bigwin">' + mult.toFixed(2) + '×</div>'
        : '<div class="kh-result-mult kh-result-mult-win">' + mult.toFixed(2) + '×</div>';
      bodyHtml = [
        '<div class="kh-result-title kh-result-title-win">' + title + '</div>',
        multHtml,
        '<div class="kh-result-subtitle kh-result-subtitle-win">MOEDA ' + stage + ' COLETADA</div>',
        '<div class="kh-result-stats kh-result-stats-win">',
          '<div class="kh-result-row"><span class="kh-result-col-label">Aposta</span><span class="kh-result-col-bet">' + Number(currentBet).toLocaleString('pt-BR') + ' coins</span></div>',
          '<div class="kh-result-row-total"><span class="kh-result-col-label">Recebeu</span><span class="kh-result-col-win">+' + Number(payout).toLocaleString('pt-BR') + ' coins</span></div>',
        '</div>',
        '<div class="kh-result-balance">Saldo: <b>' + Number(getBalance()).toLocaleString('pt-BR') + '</b> coins</div>',
        BTN_PLAY, BTN_CHANGE, BTN_EXIT,
      ].join('');
    } else {
      var BTN_RESTART = '<button id="kh-btn-restart" class="kh-result-btn-primary">🎯 APOSTAR NOVAMENTE</button>';
      bodyHtml = [
        '<div class="kh-result-title kh-result-title-lose">' + title + '</div>',
        '<div class="kh-result-subtitle kh-result-subtitle-lose">MOEDA ' + stage + ' · SEM SAQUE</div>',
        '<div class="kh-result-stats kh-result-stats-lose">',
          '<div class="kh-result-row"><span class="kh-result-col-label">Aposta perdida</span><span class="kh-result-col-lose">-' + currentBet + ' coins</span></div>',
          '<div class="kh-result-tip">Da próxima, use o botão <b>SACAR</b> para garantir ganhos!</div>',
        '</div>',
        '<div class="kh-result-balance">Saldo: <b>' + Number(getBalance()).toLocaleString('pt-BR') + '</b> coins</div>',
        BTN_RESTART,
      ].join('');
    }

    overlay.innerHTML = '<div class="kh-result-card ' + cardVariant + '">' + bodyHtml + '</div>';
    document.body.appendChild(overlay);

    // Efeito de moedas voando + confetti em vitória ou saque
    if (isCashout || profit > 0) {
      spawnFloatingCoins();
      spawnConfetti();
    }

    // "Jogar novamente" = replay direto sem abrir overlay de aposta
    var playAgainBtn = document.getElementById('kh-btn-play-again');
    if (playAgainBtn) {
      playAgainBtn.addEventListener('click', function() {
        overlay.remove();
        removeHUD();
        quickReplay();
      });
    }

    // "Mudar aposta" = abre overlay de seleção
    var changeBtn = document.getElementById('kh-btn-change-bet');
    if (changeBtn) {
      changeBtn.addEventListener('click', function() {
        overlay.remove();
        removeHUD();
        resetGame();
        showBetOverlay();
      });
    }

    var exitBtn = document.getElementById('kh-btn-exit');
    if (exitBtn) {
      exitBtn.addEventListener('click', function() {
        overlay.remove();
        removeHUD();
        resetGame();
        // Reexibe overlay de aposta para evitar estado morto (polling parado,
        // canvas exposto sem bet ativo — usuário jogaria sem apostas serem cobradas)
        showBetOverlay();
      });
    }

    // Tela de perda: botão único que reabre o overlay de aposta
    var restartBtn = document.getElementById('kh-btn-restart');
    if (restartBtn) {
      restartBtn.addEventListener('click', function() {
        overlay.remove();
        removeHUD();
        resetGame();
        showBetOverlay();
      });
    }
  }

  // Replay rápido: reutiliza último valor/modo sem mostrar overlay
  function quickReplay() {
    if (betPlaced) return; // Guard contra dupla invocação via API pública
    resetGame();
    if (lastBetAmount > 0 && lastBetAmount <= getBalance()) {
      // Não demo: aposta direto com mesmo valor
      currentBet = lastBetAmount;
      var amount = lastBetAmount;
      deductBalance(amount);
      _pendingBetPromise = placeBetBackend(amount, MODE).then(function(data) {
        currentBetId = data.bet_id;
        _pendingBetPromise = null;
        setBalance(data.coins);
      }).catch(function(err) {
        _pendingBetPromise = null;
        betPlaced = false;
        gameActive = false;
        stopPolling();
        addBalance(amount);
        currentBetId = null;
        console.error('[Betting] QuickReplay backend failed:', err);
        showBetOverlay();
      });
      lastBetAmount = amount;
      betPlaced = true;
      gameActive = false;
      hasCashedOut = false;
      lastStep = -1;
      lastLose = -1;
      showGameHUD();
      startPolling();
      difficultyTimers.push(setTimeout(applyDifficulty, 500));
    } else if (lastBetAmount > getBalance()) {
      // Saldo insuficiente para mesma aposta
      if (window.showToast) showToast('Saldo insuficiente para mesma aposta (' + lastBetAmount + ' coins). Escolha um valor menor.', 'warning');
      showBetOverlay();
    } else {
      // Era demo → replay demo direto
      playFreeDemo();
    }
  }

  // Simula clique no btnrestart (t9) ou btnhome (t10) do C2
  // para forçar o motor a reiniciar do Stage 1 em vez de continuar de onde parou.
  function triggerC2Restart() {
    try {
      var rt = getC2Runtime();
      if (!rt || !rt.running_layout) return false;
      var layout = rt.running_layout;
      if (layout.name === 'Menu') return false;

      var canvas = document.getElementById('c2canvas');
      if (!canvas) return false;
      var rect = canvas.getBoundingClientRect();
      var gameW = layout.width || 720;
      var gameH = layout.height || 1280;

      for (var i = 0; i < layout.layers.length; i++) {
        var layer = layout.layers[i];
        for (var j = 0; j < layer.instances.length; j++) {
          var inst = layer.instances[j];
          var tname = inst.type && inst.type.name ? inst.type.name.toLowerCase() : '';
          if (tname === 't9' || tname === 't10') { // btnrestart ou btnhome
            // Torna visível temporariamente para garantir que o C2 processa o clique
            inst.visible = true;
            var sx = rect.left + (inst.x / gameW) * rect.width;
            var sy = rect.top  + (inst.y / gameH) * rect.height;
            ['mousedown', 'mouseup', 'click'].forEach(function(ev) {
              canvas.dispatchEvent(new MouseEvent(ev, {
                bubbles: true, cancelable: true,
                clientX: sx, clientY: sy, button: 0
              }));
            });
            console.log('[Betting] C2 restart via', tname);
            return true;
          }
        }
      }
    } catch(e) {
      console.warn('[Betting] triggerC2Restart:', e);
    }
    return false;
  }

  function resetGame() {
    betPlaced = false;
    gameActive = false;
    hasCashedOut = false;
    currentBet = 0;
    currentBetId = null;
    lastStep = -1;
    lastLose = 0;
    if (prevModeBeforeDemo !== null) {
      MODE = prevModeBeforeDemo;
      prevModeBeforeDemo = null;
    }
    stopPolling();
    // Dispara o restart do C2 pelo botão nativo — isso garante Stage 1
    triggerC2Restart();
    // Garante variáveis do C2 limpas (fallback se o clique não atingiu o btn)
    try {
      var loseVar = getC2Var('Lose');
      if (loseVar) loseVar.setValue(0);
      var stepVar = getC2Var('Step');
      if (stepVar) stepVar.setValue(0);
      var newVar = getC2Var('New');
      if (newVar) newVar.setValue(-1);
    } catch(e) {}
  }

  // ─── CLEANUP ─────────────────────────────────────────
  function removeMultPopup() {
    if (popupTimer) { clearTimeout(popupTimer); popupTimer = null; }
    var el = document.getElementById('kh-mult-popup');
    if (el) el.remove();
  }

  function removeOverlays() {
    removeMultPopup();
    var ids = ['kh-bet-overlay', 'kh-result-overlay'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) el.remove();
    }
    removeHUD();
  }

  // ─── DEMO GRATUITO ───────────────────────────────────
  function playFreeDemo() {
    if (betPlaced || gameActive) return; // Guard: não sobrescreve sessão ativa
    currentBet = 0;
    currentBetId = null;
    betPlaced = true;
    gameActive = true;
    hasCashedOut = false;
    lastStep = 0;
    lastLose = 0;
    prevModeBeforeDemo = MODE;
    MODE = 'demo';

    var overlay = document.getElementById('kh-bet-overlay');
    if (overlay) overlay.style.display = 'none';

    showGameHUD();
    startPolling();
    difficultyTimers.push(setTimeout(applyDifficulty, 500));
    difficultyTimers.push(setTimeout(applyDifficulty, 1500));
    console.log('[Betting] Demo gratuito iniciado');
  }

  // ─── INIT ────────────────────────────────────────────
  function init() {
    var attempts = 0;
    var initInterval = setInterval(function() {
      attempts++;

      // Aguarda autenticação: window.KH_AUTH setado pelo auth.js após login
      // (até 20s de espera, depois prossegue mesmo sem autenticação)
      if (!window.KH_AUTH && attempts < 200) return;

      // Sincroniza saldo com a conta autenticada (fonte confiável)
      if (window.KH_AUTH && window.KH_AUTH.coins !== undefined) {
        setBalance(window.KH_AUTH.coins);
      } else if (!localStorage.getItem(BALANCE_KEY)) {
        setBalance(parseInt(localStorage.getItem(COINS_KEY)) || 0);
      }

      // Detecta C2 no menu (pronto para jogar)
      var _initLayout = getRunningLayout();
      if (_initLayout && _initLayout.name === 'Menu') {
        clearInterval(initInterval);
        updateBalanceDisplay(); // sincroniza C2 agora que o runtime está pronto
        showBetOverlay();
        startPolling();
        console.log('[Betting] Initialized. Mode:', MODE, 'Balance:', getBalance());
        return;
      }

      if (attempts > 300) { // 30s timeout total
        clearInterval(initInterval);
        updateBalanceDisplay();
        showBetOverlay();
        startPolling();
      }
    }, 100);
  }

  // ─── LATE LOGIN HANDLER ──────────────────────────────
  // Permite que betting.js reaja a login que acontece depois dos 30s do init()
  window.addEventListener('kh:loggedin', function(e) {
    if (window.KH_AUTH && window.KH_AUTH.coins !== undefined) {
      setBalance(window.KH_AUTH.coins);
      updateBalanceDisplay();
    }
  });

  // ─── LOGOUT HANDLER ──────────────────────────────────
  document.addEventListener('kh:logout', function() {
    resetGame();
    removeOverlays();
    updateBalanceDisplay();
  });

  // ─── PUBLIC API ──────────────────────────────────────
  window.KnifeHitBetting = {
    showBetOverlay: showBetOverlay,
    getBalance: getBalance,
    setMode: setMode,
    getMode: function() { return MODE; },
    reset: resetGame,
    getSession: function() { return null; }
  };

  // Aguarda DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
