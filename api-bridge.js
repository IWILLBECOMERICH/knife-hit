/**
 * Knife Hit API Bridge
 * Conecta o jogo Construct 2 (front) ao backend Flask
 * - Auto login guest
 * - Sincroniza coins localStorage ↔ backend
 * - Expõe API de Pix
 */
(function() {
  'use strict';

  var API_URL = (window.KH_CONFIG && window.KH_CONFIG.apiUrl) || 'http://localhost:5001';
  var sessionToken = null;
  var syncInterval = null;
  var COINS_KEY = 'knifehit_coins';  // chave usada pelo jogo no localStorage
  var REF_CODE = '';  // código do influenciador (via ?ref=)

  // ─── CAPTURA REF CODE DA URL ─────────────────────
  (function() {
    var params = new URLSearchParams(window.location.search);
    REF_CODE = params.get('ref') || '';
    if (REF_CODE) {
      console.log('[Bridge] Influencer ref:', REF_CODE);
      localStorage.setItem('knifehit_ref', REF_CODE);
    } else {
      REF_CODE = localStorage.getItem('knifehit_ref') || '';
    }
  })();

  // ─── AUTO LOGIN GUEST ───────────────────────────
  var _guestLoginRetries = 0;
  function guestLogin() {
    var username = 'player_' + Math.random().toString(36).substr(2, 6);
    var url = API_URL + '/api/auth/guest';
    if (REF_CODE) url += '?ref=' + encodeURIComponent(REF_CODE);
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function() { controller.abort(); }, 8000) : null;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username }),
      signal: controller ? controller.signal : undefined
    })
    .then(function(r) {
      if (timeoutId) clearTimeout(timeoutId);
      return r.json();
    })
    .then(function(data) {
      _guestLoginRetries = 0;
      sessionToken = data.token;
      console.log('[Bridge] Logged in as', data.username, '| coins:', data.coins);
      // Usa origSetItem para não disparar o hook de localStorage (backend é autoritativo)
      origSetItem(COINS_KEY, data.coins);
      return data;
    })
    .catch(function(e) {
      if (timeoutId) clearTimeout(timeoutId);
      console.warn('[Bridge] Guest login falhou (tentativa', _guestLoginRetries + 1, '):', e.message);
      if (_guestLoginRetries++ < 3) {
        return new Promise(function(res) {
          setTimeout(function() { res(guestLogin()); }, 2000 * _guestLoginRetries);
        });
      }
      console.warn('[Bridge] Modo offline — sem sessão ativa após 4 tentativas.');
      return null;
    });
  }

  // ─── LOCALSTORAGE HOOK ──────────────────────────
  var origSetItem = localStorage.setItem.bind(localStorage);
  var origGetItem = localStorage.getItem.bind(localStorage);

  localStorage.setItem = function(key, value) {
    origSetItem(key, value);
    // ARQUITETURA: backend é autoritativo para coins.
    // Alterações devem passar por KnifeHitAPI.addCoins / spendCoins.
    // Escrita direta em COINS_KEY (por C2 runtime ou betting.js) pode ser
    // revertida pela sincronização periódica — registramos um aviso.
    if (key === COINS_KEY && sessionToken) {
      console.warn('[Bridge] Escrita direta em COINS_KEY detectada. Use KnifeHitAPI.addCoins/spendCoins. Valor local:', parseInt(value) || 0);
    }
  };

  function reconcileCoinsFromBackend(coins) {
    if (!sessionToken) return;
    var tokenAtCall = sessionToken;  // captura token no momento da chamada
    // O backend é autoritativo — reconcilia o localStorage com o valor do backend
    fetch(API_URL + '/api/user/profile', {
      headers: { 'Authorization': 'Bearer ' + tokenAtCall }
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      // Se o token mudou enquanto o fetch estava em voo (ex: login após hook disparar com
      // token antigo), descarta o resultado para não sobrescrever coins do usuário autenticado
      if (sessionToken !== tokenAtCall) return;
      if (data.coins !== coins) {
        // Backend tem valor diferente — atualiza localStorage
        origSetItem(COINS_KEY, data.coins);
      }
    })
    .catch(function() {});  // silencioso se offline
  }

  // ─── PUBLIC API (exposta globalmente) ───────────
  window.KnifeHitAPI = {
    getToken: function() { return sessionToken; },

    getCoins: function() {
      return fetch(API_URL + '/api/user/profile', {
        headers: { 'Authorization': 'Bearer ' + sessionToken }
      }).then(function(r) { return r.json(); });
    },

    addCoins: function(amount) {
      return fetch(API_URL + '/api/user/coins/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessionToken
        },
        body: JSON.stringify({ amount: amount })
      }).then(function(r) { return r.json(); });
    },

    spendCoins: function(amount) {
      return fetch(API_URL + '/api/user/coins/spend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessionToken
        },
        body: JSON.stringify({ amount: amount })
      }).then(function(r) { return r.json(); });
    },

    createPix: function(amount) {
      return fetch(API_URL + '/api/pix/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessionToken
        },
        body: JSON.stringify({ amount: amount })
      }).then(function(r) { return r.json(); });
    },

    checkPix: function(txid) {
      return fetch(API_URL + '/api/pix/check/' + encodeURIComponent(txid), {
        headers: { 'Authorization': 'Bearer ' + sessionToken }
      }).then(function(r) { return r.json(); });
    },

    saveSession: function(score, coinsEarned, applesHit, stage) {
      return fetch(API_URL + '/api/game/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessionToken
        },
        body: JSON.stringify({
          score: score,
          coins_earned: coinsEarned,
          apples_hit: applesHit,
          stage: stage
        })
      }).then(function(r) { return r.json(); });
    },

    getLeaderboard: function() {
      return fetch(API_URL + '/api/game/leaderboard')
        .then(function(r) { return r.json(); });
    }
  };

  // ─── RUNTIME HOOK — esconde e centraliza botões ──
  // Nomes internos do C2 runtime (mapeados via data.js):
  // t0=btnfb, t1=btngift, t2=btnknife, t3=btnstar, t4=btnplay
  // t5=btnsettings, t6=btnsetting, t7=btnclose, t9=btnrestart
  // t10=btnhome, t12=btninstagift, t49=btnfbgift, t50=btnsound
  var HIDE_TYPES = [
    't0',  // btnfb
    't1',  // btngift (ícone presente)
    't2',  // btnknife (ícone faca com brilho)
    't3',  // btnstar
    't5',  // btnsettings (ícone engrenagem)
    't6',  // btnsetting (engrenagem variante)
    't12', // btninstagift
    't49', // btnfbgift
    't50', // btnsound (ícone som)
  ];
  var CENTER_TYPES = [];

  function getRunningLayout() {
    if (typeof cr_getC2Runtime === 'function') {
      var rt = cr_getC2Runtime();
      return rt && rt.running_layout ? rt.running_layout : null;
    }
    return null;
  }

  function applyLayoutHooks() {
    var layout = getRunningLayout();
    if (!layout) return false;

    var toCenter = [];
    var hidden = 0;

    for (var i = 0; i < layout.layers.length; i++) {
      var layer = layout.layers[i];
      for (var j = 0; j < layer.instances.length; j++) {
        var inst = layer.instances[j];
        var name = inst.type && inst.type.name ? inst.type.name.toLowerCase() : '';

        if (HIDE_TYPES.indexOf(name) !== -1) {
          inst.visible = false;
          hidden++;
        }

        if (CENTER_TYPES.indexOf(name) !== -1) {
          toCenter.push(inst);
        }
      }
    }

    // Centraliza btnknife horizontalmente no Menu
    if (toCenter.length > 0 && layout.name === 'Menu') {
      var canvasW = layout.width || window.innerWidth || 720;
      toCenter[0].x = canvasW / 2;
    }

    return hidden > 0 || toCenter.length > 0;
  }

  function waitAndHide() {
    // Fase 1: 300ms até o runtime estar pronto (máx 20s).
    // Fase 2: 2000ms para reaplicar ao trocar de layout (uso mínimo de CPU).
    var _fastId = null;
    var _slowId = null;
    var _fastAttempts = 0;

    function slowTick() { applyLayoutHooks(); }

    _fastId = setInterval(function() {
      var layout = getRunningLayout();
      _fastAttempts++;
      if (layout) {
        applyLayoutHooks();
        clearInterval(_fastId);
        _slowId = setInterval(slowTick, 2000);
      } else if (_fastAttempts >= 67) {
        // 67 × 300ms = ~20s sem runtime — para de tentar
        clearInterval(_fastId);
        console.warn('[Bridge] waitAndHide: runtime não disponível após 20s');
      }
    }, 300);
  }

  // ─── INIT ────────────────────────────────────────
  // Atualiza token quando auth.js completa login
  window.addEventListener('kh:loggedin', function(e) {
    sessionToken = e.detail.token;
    console.log('[Bridge] Token atualizado via kh:loggedin');
  });

  function startSyncInterval() {
    if (syncInterval) { clearInterval(syncInterval); syncInterval = null; }
    syncInterval = setInterval(function() {
      if (sessionToken) {
        var local = parseInt(origGetItem(COINS_KEY)) || 0;
        reconcileCoinsFromBackend(local);
      }
    }, 30000);
  }

  // Se já existe sessão do auth.js, usa ela sem criar guest paralelo
  var existingToken = localStorage.getItem('kh_token');
  if (existingToken) {
    sessionToken = existingToken;
    console.log('[Bridge] Sessão auth.js detectada, guest login ignorado');
    waitAndHide();
    startSyncInterval();
  } else {
    // Nenhuma sessão ativa — guest login silencioso
    guestLogin().then(function() {
      console.log('[Bridge] Ready (guest) — API at window.KnifeHitAPI');
      waitAndHide();
      startSyncInterval();
    });
  }

})();
