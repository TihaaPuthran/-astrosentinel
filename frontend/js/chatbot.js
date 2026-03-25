/**
 * AIRA — Adaptive Intelligent Response Assistant for ASTROSENTINEL
 * Powered entirely by Puter.js (zero API keys, user-pays model):
 *   • Text questions  → x-ai/grok-4-1-fast  (fast, free via Puter)
 *   • Image analysis  → x-ai/grok-2-vision-1212 (Grok Vision, free via Puter)
 */

const Chatbot = (function () {
    'use strict';

    // ── Puter.js / Grok Config ────────────────────────────────────────────────
    const GROK_TEXT_MODEL = 'x-ai/grok-4-1-fast';
    const GROK_VISION_MODEL = 'x-ai/grok-2-vision-1212';

    // ── State ─────────────────────────────────────────────────────────────────
    let _history = [];
    let _isOpen = false;
    let _isThinking = false;
    let _unreadCount = 0;
    let _initialized = false;
    let _pendingImageBase64 = null;
    let _pendingImageName = null;
    let _puterReady = false;

    // ── Load Puter.js dynamically ─────────────────────────────────────────────
    function _loadPuter() {
        if (window.puter) { _puterReady = true; return; }
        const s = document.createElement('script');
        s.src = 'https://js.puter.com/v2/';
        s.onload = () => { _puterReady = true; console.log('[AIRA] Puter.js loaded'); };
        s.onerror = () => console.warn('[AIRA] Puter.js failed to load — check internet connection');
        document.head.appendChild(s);
    }

    // ── System prompt (Zenith branded) ────────────────────────────────────────
    function _systemPrompt() {
        const stats = window._dashboardStats || {};
        const days = (typeof App !== 'undefined' && App.currentDays) || 30;
        const live = stats.totalEvents
            ? `LIVE DASHBOARD CONTEXT: ${stats.totalEvents} events detected over the past ${days} days. ` +
            `Overall risk: ${stats.overallRiskStatus || 'UNKNOWN'}. ` +
            `Solar flares: ${(stats.eventsByType || {}).flares || 0}, ` +
            `CMEs: ${(stats.eventsByType || {}).cmes || 0}, ` +
            `Geomagnetic storms: ${(stats.eventsByType || {}).storms || 0}, ` +
            `SEP events: ${(stats.eventsByType || {}).sep || 0}.`
            : '';

        return `You are AIRA (Adaptive Intelligent Response Assistant), the Mission AI for ASTROSENTINEL — a space weather intelligence platform. ` +
            `ASTROSENTINEL monitors real-time NASA DONKI data: solar flares, CMEs, geomagnetic storms, SEP events, radiation belt enhancements, high-speed streams, and interplanetary shocks. ` +
            `It uses ML models to predict solar flare risk and satellite disruption probability. ${live}\n\n` +
            `ALLOWED TOPICS: space weather, solar physics, NASA missions, DONKI API, NOAA SWPC, ` +
            `Kp index, geomagnetic storms, satellite operations, GPS disruption, HF radio blackouts, ` +
            `power grid impacts, aurora, coronal holes, the ASTROSENTINEL dashboard, interpreting its data.\n\n` +
            `STRICT RULE: If asked anything outside these topics, respond only: ` +
            `"I'm AIRA, your ASTROSENTINEL space intelligence assistant. I can only assist with space weather, solar activity, and satellite operations."\n\n` +
            `TONE: Precise, professional, clear — like a senior space weather analyst. ` +
            `Keep responses under 200 words unless asked for detail. Plain text only — no markdown asterisks or hashes.`;
    }

    // ── AIRA SVG Logo ─────────────────────────────────────────────────────────
    function _airaAvatarSVG(size = 30) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <radialGradient id="aira-bg-${size}" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#0f2f6b"/>
                    <stop offset="100%" stop-color="#050c26"/>
                </radialGradient>
                <radialGradient id="aira-eye-${size}" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#00e5ff"/>
                    <stop offset="60%" stop-color="#2879f5"/>
                    <stop offset="100%" stop-color="#0a1a5e"/>
                </radialGradient>
            </defs>
            <circle cx="16" cy="16" r="15" fill="url(#aira-bg-${size})" stroke="#2879f5" stroke-width="1"/>
            <circle cx="16" cy="16" r="10" stroke="#1a5afc" stroke-width="0.8" stroke-dasharray="2 2"/>
            <circle cx="16" cy="16" r="6" fill="url(#aira-eye-${size})" opacity="0.9"/>
            <circle cx="16" cy="16" r="3" fill="#00e5ff" opacity="0.95"/>
            <circle cx="14" cy="14" r="1" fill="white" opacity="0.7"/>
            <circle cx="16" cy="8" r="1" fill="#00e5ff" opacity="0.6"/>
            <circle cx="24" cy="16" r="1" fill="#00e5ff" opacity="0.6"/>
            <circle cx="16" cy="24" r="1" fill="#00e5ff" opacity="0.6"/>
            <circle cx="8" cy="16" r="1" fill="#00e5ff" opacity="0.6"/>
        </svg>`;
    }

    // ── Styles ────────────────────────────────────────────────────────────────
    function _injectStyles() {
        if (document.getElementById('sw-chatbot-css')) return;
        const s = document.createElement('style');
        s.id = 'sw-chatbot-css';
        s.textContent = `
/* ═══ FAB ══════════════════════════════════════════════════════════════════ */
#sw-fab {
    position:fixed; bottom:30px; right:30px; z-index:9500;
    width:62px; height:62px; border-radius:50%; cursor:pointer;
    background:linear-gradient(135deg,#0f2f6b 0%,#1055b8 60%,#2879f5 100%);
    border:1.5px solid rgba(130,190,255,0.35);
    box-shadow:0 8px 32px rgba(20,80,220,0.5);
    display:flex; align-items:center; justify-content:center;
    transition:transform 0.22s cubic-bezier(.34,1.56,.64,1),box-shadow 0.22s;
}
#sw-fab:hover{transform:scale(1.12);box-shadow:0 12px 44px rgba(20,80,220,0.7);}
#sw-fab:active{transform:scale(0.96);}
#sw-fab-badge{
    position:absolute; top:-2px; right:-2px;
    background:#ff3b5c; color:#fff; font-size:10px; font-weight:800;
    width:18px; height:18px; border-radius:50%;
    display:flex; align-items:center; justify-content:center;
    border:2px solid #070f24; display:none;
}
@keyframes aira-pulse{
    0%,100%{box-shadow:0 8px 32px rgba(20,80,220,0.5),0 0 0 0 rgba(40,121,245,0.4);}
    60%{box-shadow:0 8px 32px rgba(20,80,220,0.5),0 0 0 12px rgba(40,121,245,0);}
}
/* ═══ PANEL ═══════════════════════════════════════════════════════════════ */
#sw-chat-panel{
    position:fixed; bottom:106px; right:30px; z-index:9499;
    width:400px; max-height:600px;
    display:flex; flex-direction:column;
    background:rgba(5,12,35,0.98);
    border:1px solid rgba(60,130,255,0.2);
    border-radius:24px;
    box-shadow:0 30px 80px rgba(0,0,0,0.7),0 0 0 1px rgba(255,255,255,0.04) inset,0 1px 0 rgba(100,180,255,0.15) inset;
    overflow:hidden;
    transform-origin:bottom right;
    transition:transform 0.32s cubic-bezier(.34,1.4,.64,1),opacity 0.28s ease;
}
#sw-chat-panel.hidden{transform:scale(0.05) translateY(40px);opacity:0;pointer-events:none;}
#sw-chat-panel.visible{transform:scale(1) translateY(0);opacity:1;}
/* Header */
#sw-chat-header{
    display:flex; align-items:center; gap:12px; padding:14px 16px;
    background:linear-gradient(135deg,rgba(10,28,75,0.97),rgba(15,42,110,0.97));
    border-bottom:1px solid rgba(60,130,255,0.15);
    flex-shrink:0; position:relative;
}
#sw-chat-header::after{
    content:''; position:absolute; bottom:0; left:16px; right:16px; height:1px;
    background:linear-gradient(90deg,transparent,rgba(100,180,255,0.4),transparent);
}
.aira-avatar{
    width:40px; height:40px; border-radius:50%; flex-shrink:0;
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 0 20px rgba(40,121,245,0.5),0 0 0 2px rgba(100,180,255,0.2);
    animation:aira-glow 4s ease-in-out infinite;
}
@keyframes aira-glow{
    0%,100%{box-shadow:0 0 16px rgba(0,229,255,0.3),0 0 0 2px rgba(100,180,255,0.2);}
    50%{box-shadow:0 0 20px rgba(0,229,255,0.5),0 0 0 2px rgba(100,180,255,0.3);}
}
.aira-info{flex:1;min-width:0;}
.aira-name{font-size:14px;font-weight:800;color:#d8eeff;letter-spacing:0.04em;display:block;}
.aira-status{font-size:11px;color:#2ed573;display:flex;align-items:center;gap:5px;}
.aira-dot{width:6px;height:6px;background:#2ed573;border-radius:50%;animation:aira-blink 2s ease-in-out infinite;}
@keyframes aira-blink{0%,100%{opacity:1;}50%{opacity:0.25;}}
.aira-model-tag{
    font-size:9px;font-weight:700;letter-spacing:0.08em;
    background:rgba(40,121,245,0.2);border:1px solid rgba(40,121,245,0.4);
    color:#78b4ff;padding:2px 8px;border-radius:10px;transition:all 0.3s;
}
.aira-model-tag.grok-vision{
    background:rgba(168,85,247,0.2);border-color:rgba(168,85,247,0.4);color:#c084fc;
}
#sw-chat-close{
    background:none;border:none;color:rgba(120,180,255,0.5);
    font-size:20px;cursor:pointer;padding:4px 6px;border-radius:8px;
    transition:color 0.2s,background 0.2s;line-height:1;
}
#sw-chat-close:hover{color:#fff;background:rgba(255,255,255,0.07);}
/* Messages */
#sw-chat-messages{
    flex:1;overflow-y:auto;padding:16px 14px;
    display:flex;flex-direction:column;gap:14px;
    scrollbar-width:thin;scrollbar-color:rgba(60,130,255,0.25) transparent;
}
#sw-chat-messages::-webkit-scrollbar{width:3px;}
#sw-chat-messages::-webkit-scrollbar-thumb{background:rgba(60,130,255,0.3);border-radius:3px;}
.sw-msg-group{display:flex;flex-direction:column;gap:4px;}
.sw-msg-group.user{align-items:flex-end;}
.sw-msg-group.bot{align-items:flex-start;}
.sw-msg-row{display:flex;align-items:flex-end;gap:8px;}
.sw-msg-group.user .sw-msg-row{flex-direction:row-reverse;}
.sw-msg-avi{width:28px;height:28px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
.sw-msg-group.user .sw-msg-avi{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.1);font-size:14px;}
.sw-bubble{
    max-width:80%;padding:10px 14px;
    font-size:13px;line-height:1.6;border-radius:18px;
    animation:sw-pop 0.22s cubic-bezier(.34,1.56,.64,1);
}
@keyframes sw-pop{from{transform:scale(0.85);opacity:0;}to{transform:scale(1);opacity:1;}}
.sw-msg-group.bot .sw-bubble{
    background:rgba(18,45,100,0.65);border:1px solid rgba(60,130,255,0.2);
    color:#c5dcff;border-bottom-left-radius:5px;
}
.sw-msg-group.user .sw-bubble{
    background:linear-gradient(135deg,rgba(20,75,175,0.8),rgba(15,55,145,0.8));
    border:1px solid rgba(80,150,255,0.3);
    color:#e4f0ff;border-bottom-right-radius:5px;
}
.sw-msg-time{font-size:10px;color:rgba(120,160,220,0.4);padding:0 4px;margin-top:2px;}
.sw-msg-group.user .sw-msg-time{text-align:right;}
.sw-img-preview{max-width:200px;max-height:140px;border-radius:12px;border:1px solid rgba(40,121,245,0.4);margin-bottom:6px;object-fit:cover;}
.sw-model-badge{
    font-size:9px;color:#c084fc;background:rgba(168,85,247,0.15);
    border:1px solid rgba(168,85,247,0.3);padding:1px 7px;border-radius:8px;
    display:inline-block;margin-bottom:4px;letter-spacing:0.06em;
}
/* Typing */
#sw-typing-row{display:flex;align-items:flex-end;gap:8px;}
.sw-typing-bubble{
    background:rgba(18,45,100,0.65);border:1px solid rgba(60,130,255,0.2);
    border-radius:18px;border-bottom-left-radius:5px;
    padding:12px 18px;display:flex;gap:5px;align-items:center;
}
.sw-td{width:7px;height:7px;border-radius:50%;background:#78b4ff;}
.sw-td:nth-child(1){animation:sw-bounce 1.3s 0.0s ease-in-out infinite;}
.sw-td:nth-child(2){animation:sw-bounce 1.3s 0.15s ease-in-out infinite;}
.sw-td:nth-child(3){animation:sw-bounce 1.3s 0.3s ease-in-out infinite;}
@keyframes sw-bounce{0%,80%,100%{transform:translateY(0);opacity:.5;}40%{transform:translateY(-7px);opacity:1;}}
/* Quick prompts */
#sw-quick-prompts{padding:0 12px 10px;display:flex;flex-wrap:wrap;gap:6px;flex-shrink:0;}
.sw-chip{
    font-size:11px;color:#78b4ff;background:rgba(15,55,130,0.45);
    border:1px solid rgba(60,130,255,0.22);border-radius:20px;padding:4px 11px;
    cursor:pointer;white-space:nowrap;transition:all 0.18s;
}
.sw-chip:hover{background:rgba(25,80,175,0.65);border-color:rgba(80,160,255,0.45);color:#b8d8ff;transform:translateY(-1px);}
.sw-divider{height:1px;margin:0 12px 10px;background:linear-gradient(90deg,transparent,rgba(60,130,255,0.18),transparent);flex-shrink:0;}
/* Image preview */
#sw-img-preview-bar{
    display:none;align-items:center;gap:8px;padding:8px 12px;
    border-top:1px solid rgba(60,130,255,0.12);flex-shrink:0;
    background:rgba(168,85,247,0.07);
}
#sw-img-preview-bar img{width:40px;height:40px;object-fit:cover;border-radius:8px;border:1px solid rgba(168,85,247,0.4);}
#sw-img-preview-info{flex:1;}
#sw-img-preview-info .img-name{font-size:11px;color:#c5dcff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#sw-img-preview-info .img-model{font-size:10px;color:#c084fc;}
#sw-img-cancel{background:none;border:none;color:rgba(255,100,100,0.7);cursor:pointer;font-size:18px;padding:0 4px;transition:color 0.2s;}
#sw-img-cancel:hover{color:#ff6b6b;}
/* Input area */
#sw-input-area{
    display:flex;gap:8px;padding:10px 12px 12px;
    background:rgba(5,12,35,0.7);border-top:1px solid rgba(60,130,255,0.12);
    flex-shrink:0;align-items:flex-end;
}
#sw-img-btn{
    width:38px;height:38px;border-radius:12px;border:1px solid rgba(60,130,255,0.22);
    background:rgba(15,55,130,0.4);color:#78b4ff;cursor:pointer;flex-shrink:0;
    display:flex;align-items:center;justify-content:center;transition:all 0.2s;
}
#sw-img-btn:hover{background:rgba(168,85,247,0.25);border-color:rgba(168,85,247,0.5);color:#c084fc;}
#sw-img-btn svg{width:16px;height:16px;pointer-events:none;}
#sw-img-input{display:none;}
#sw-input{
    flex:1;background:rgba(12,30,80,0.7);border:1px solid rgba(60,130,255,0.22);
    border-radius:14px;padding:9px 12px;color:#d8eeff;font-size:13px;
    resize:none;outline:none;max-height:100px;line-height:1.5;font-family:inherit;
    transition:border-color 0.2s,box-shadow 0.2s;
}
#sw-input::placeholder{color:rgba(80,140,220,0.45);}
#sw-input:focus{border-color:rgba(60,130,255,0.55);box-shadow:0 0 0 3px rgba(40,121,245,0.08);}
#sw-send{
    width:38px;height:38px;border-radius:12px;border:none;
    background:linear-gradient(135deg,#1055b8,#2879f5);color:#fff;
    cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;
    box-shadow:0 4px 16px rgba(40,121,245,0.4);
    transition:transform 0.15s,opacity 0.15s;
}
#sw-send:hover{transform:scale(1.06);box-shadow:0 6px 22px rgba(40,121,245,0.6);}
#sw-send:active{transform:scale(0.94);}
#sw-send:disabled{opacity:0.35;cursor:default;transform:none;}
#sw-send svg{width:16px;height:16px;}
.aira-offline-note{
    font-size:10px;color:rgba(255,165,0,0.7);text-align:center;
    padding:4px 12px;background:rgba(255,165,0,0.05);
    border-top:1px solid rgba(255,165,0,0.1);flex-shrink:0;
}
@media(max-width:450px){
    #sw-chat-panel{width:calc(100vw - 20px);right:10px;}
    #sw-fab{right:16px;bottom:16px;}
}
`;
        document.head.appendChild(s);
    }

    // ── Build DOM ──────────────────────────────────────────────────────────────
    function _buildDOM() {
        const fab = document.createElement('button');
        fab.id = 'sw-fab';
        fab.title = 'Chat with AIRA — ASTROSENTINEL AI Assistant (Ctrl+Space)';
        fab.innerHTML = `<div id="sw-fab-badge"></div><div>${_airaAvatarSVG(38)}</div>`;
        fab.addEventListener('click', toggle);
        document.body.appendChild(fab);

        const panel = document.createElement('div');
        panel.id = 'sw-chat-panel';
        panel.className = 'hidden';
        panel.innerHTML = `
            <div id="sw-chat-header">
                <div class="aira-avatar">${_airaAvatarSVG(40)}</div>
                <div class="aira-info">
                    <span class="aira-name">AIRA</span>
                    <span class="aira-status"><span class="aira-dot"></span>ASTROSENTINEL Space Intelligence</span>
                </div>
                <span class="aira-model-tag" id="aira-model-label">Grok</span>
                <button id="sw-chat-close" title="Close chat">✕</button>
            </div>
            <div id="sw-chat-messages"></div>
            <div id="sw-quick-prompts">
                <button class="sw-chip" data-q="What is a solar flare?">Solar Flares</button>
                <button class="sw-chip" data-q="Explain the Kp index">Kp Index</button>
                <button class="sw-chip" data-q="What is the current risk status?">Current Risk</button>
                <button class="sw-chip" data-q="How do CMEs affect satellites?">CME Impact</button>
                <button class="sw-chip" data-q="What causes the aurora borealis?">Aurora</button>
            </div>
            <div class="sw-divider"></div>
            <div id="sw-img-preview-bar">
                <img id="sw-img-thumb" src="" alt="preview">
                <div id="sw-img-preview-info">
                    <div class="img-name" id="sw-img-name">image.png</div>
                    <div class="img-model">🟣 Grok Vision will analyze this</div>
                </div>
                <button id="sw-img-cancel" title="Remove image">✕</button>
            </div>
            <div id="sw-input-area">
                <button id="sw-img-btn" title="Attach a space image — AIRA will analyze it with Grok Vision">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                        <circle cx="8.5" cy="8.5" r="1.5"/>
                        <polyline points="21 15 16 10 5 21"/>
                    </svg>
                </button>
                <input type="file" id="sw-img-input" accept="image/*">
                <textarea id="sw-input" rows="1" placeholder="Ask AIRA about space weather… or attach an image"></textarea>
                <button id="sw-send" title="Send">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"/>
                    </svg>
                </button>
            </div>`;
        document.body.appendChild(panel);

        document.getElementById('sw-chat-close').addEventListener('click', close);
        document.getElementById('sw-send').addEventListener('click', _sendFromInput);

        const input = document.getElementById('sw-input');
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _sendFromInput(); }
        });
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 100) + 'px';
        });

        document.querySelectorAll('.sw-chip').forEach(btn => {
            btn.addEventListener('click', () => _send(btn.dataset.q));
        });

        document.getElementById('sw-img-btn').addEventListener('click', () =>
            document.getElementById('sw-img-input').click()
        );
        document.getElementById('sw-img-input').addEventListener('change', _handleImageSelect);
        document.getElementById('sw-img-cancel').addEventListener('click', _clearImage);

        document.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.code === 'Space') { e.preventDefault(); toggle(); }
        });
    }

    // ── Image handling ─────────────────────────────────────────────────────────
    function _handleImageSelect(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            _pendingImageBase64 = ev.target.result;
            _pendingImageName = file.name;
            document.getElementById('sw-img-thumb').src = _pendingImageBase64;
            document.getElementById('sw-img-name').textContent = file.name;
            document.getElementById('sw-img-preview-bar').style.display = 'flex';
            _setModelTag('vision');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    }

    function _clearImage() {
        _pendingImageBase64 = null; _pendingImageName = null;
        document.getElementById('sw-img-preview-bar').style.display = 'none';
        document.getElementById('sw-img-thumb').src = '';
        _setModelTag('text');
    }

    function _setModelTag(mode) {
        const tag = document.getElementById('aira-model-label');
        if (!tag) return;
        if (mode === 'vision') {
            tag.textContent = 'Grok Vision'; tag.classList.add('grok-vision');
        } else {
            tag.textContent = 'Grok'; tag.classList.remove('grok-vision');
        }
    }

    // ── Message helpers ────────────────────────────────────────────────────────
    function _now() {
        return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    function _esc(t) {
        return (t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }

    function _appendBotMsg(text, isVision = false) {
        const container = document.getElementById('sw-chat-messages');
        if (!container) return;
        const group = document.createElement('div');
        group.className = 'sw-msg-group bot';
        group.innerHTML = `
            ${isVision ? '<div class="sw-model-badge">🟣 GROK VISION</div>' : ''}
            <div class="sw-msg-row">
                <div class="sw-msg-avi">${_airaAvatarSVG(28)}</div>
                <div class="sw-bubble">${_esc(text)}</div>
            </div>
            <div class="sw-msg-time">${_now()}</div>`;
        container.appendChild(group);
        container.scrollTop = container.scrollHeight;
    }

    function _appendUserMsg(text, imgDataUrl = null) {
        const container = document.getElementById('sw-chat-messages');
        if (!container) return;
        const group = document.createElement('div');
        group.className = 'sw-msg-group user';
        group.innerHTML = `
            <div class="sw-msg-row">
                <div class="sw-msg-avi">👤</div>
                <div class="sw-bubble">
                    ${imgDataUrl ? `<img class="sw-img-preview" src="${imgDataUrl}" alt="attached">` : ''}
                    ${text ? _esc(text) : ''}
                </div>
            </div>
            <div class="sw-msg-time">${_now()}</div>`;
        container.appendChild(group);
        container.scrollTop = container.scrollHeight;
    }

    function _showTyping(isVision = false) {
        const container = document.getElementById('sw-chat-messages');
        if (!container) return;
        const row = document.createElement('div');
        row.id = 'sw-typing-row';
        row.className = 'sw-msg-group bot';
        row.innerHTML = `
            ${isVision ? '<div class="sw-model-badge">🟣 GROK VISION</div>' : ''}
            <div class="sw-msg-row">
                <div class="sw-msg-avi">${_airaAvatarSVG(28)}</div>
                <div class="sw-typing-bubble">
                    <div class="sw-td"></div><div class="sw-td"></div><div class="sw-td"></div>
                </div>
            </div>`;
        container.appendChild(row);
        container.scrollTop = container.scrollHeight;
    }
    function _removeTyping() { document.getElementById('sw-typing-row')?.remove(); }

    // ── Send dispatcher ────────────────────────────────────────────────────────
    function _sendFromInput() {
        const input = document.getElementById('sw-input');
        if (!input) return;
        const text = input.value.trim();
        if ((!text && !_pendingImageBase64) || _isThinking) return;
        input.value = '';
        input.style.height = 'auto';

        // Hide quick prompts after first use
        document.getElementById('sw-quick-prompts')?.style.setProperty('display', 'none');
        document.querySelector('.sw-divider')?.style.setProperty('display', 'none');

        if (_pendingImageBase64) {
            const imgData = _pendingImageBase64;
            _clearImage();
            _sendWithImage(text || 'Please analyze this space image and explain what you see.', imgData);
        } else {
            _send(text);
        }
    }

    // ── Text query via Grok (Puter.js) ────────────────────────────────────────
    async function _send(userText) {
        if (_isThinking || !userText.trim()) return;
        _isThinking = true;
        const sendBtn = document.getElementById('sw-send');
        if (sendBtn) sendBtn.disabled = true;

        _appendUserMsg(userText);
        _showTyping(false);

        // Build conversation for Grok (OpenAI-compatible format via Puter)
        const messages = [
            { role: 'system', content: _systemPrompt() },
            ..._history.slice(-10),
            { role: 'user', content: userText }
        ];

        try {
            if (!window.puter) throw new Error('PUTER_NOT_LOADED');
            const response = await window.puter.ai.chat(messages, { model: GROK_TEXT_MODEL });
            const reply = response?.message?.content || "I couldn't generate a response. Please try again.";
            _removeTyping();
            _appendBotMsg(reply, false);
            _history.push({ role: 'user', content: userText });
            _history.push({ role: 'assistant', content: reply });
        } catch (err) {
            _removeTyping();
            const msg = err.message || String(err);
            if (msg === 'PUTER_NOT_LOADED') {
                _appendBotMsg('AIRA is loading… please wait a moment and try again.', false);
            } else {
                _appendBotMsg('Unable to connect to AIRA right now. Please check your internet connection and try again.', false);
            }
            if (_history.length > 0 && _history[_history.length - 1]?.role === 'user') _history.pop();
        } finally {
            _isThinking = false;
            if (sendBtn) sendBtn.disabled = false;
            document.getElementById('sw-input')?.focus();
        }
    }

    // ── Image analysis via Grok Vision (Puter.js) ─────────────────────────────
    async function _sendWithImage(userText, imgDataUrl) {
        if (_isThinking) return;
        _isThinking = true;
        const sendBtn = document.getElementById('sw-send');
        if (sendBtn) sendBtn.disabled = true;

        _appendUserMsg(userText, imgDataUrl);
        _showTyping(true);
        _setModelTag('vision');

        const imagePrompt = `You are AIRA, the ASTROSENTINEL space weather intelligence assistant.
Analyze the uploaded image carefully as an expert in space physics and astrophysics.
Explain: what phenomenon is shown, what causes it, its impact on satellites/communications/Earth, and its relevance to space weather monitoring.
Then answer: "${userText}"
Keep your response under 300 words, professional and accessible.`;

        try {
            if (!window.puter) throw new Error('PUTER_NOT_LOADED');
            const response = await window.puter.ai.chat(imagePrompt, imgDataUrl, { model: GROK_VISION_MODEL });
            const reply = response?.message?.content || "Grok Vision couldn't analyze this image. Please try again.";
            _removeTyping();
            _appendBotMsg(reply, true);
            _history.push({ role: 'user', content: `[Image uploaded] ${userText}` });
            _history.push({ role: 'assistant', content: reply });
        } catch (err) {
            _removeTyping();
            const msg = err.message || String(err);
            if (msg === 'PUTER_NOT_LOADED') {
                _appendBotMsg('Puter.js is still loading. Please wait a few seconds and try again.', true);
            } else {
                _appendBotMsg('Unable to analyze the image right now. Please check your connection and try again.\n\nError: ' + msg, true);
            }
        } finally {
            _isThinking = false;
            if (sendBtn) sendBtn.disabled = false;
            _setModelTag('text');
            document.getElementById('sw-input')?.focus();
        }
    }

    // ── Open / Close / Toggle ──────────────────────────────────────────────────
    function open() {
        _isOpen = true; _unreadCount = 0;
        document.getElementById('sw-fab-badge')?.style.setProperty('display', 'none');
        document.getElementById('sw-chat-panel')?.classList.replace('hidden', 'visible');
        setTimeout(() => document.getElementById('sw-input')?.focus(), 350);
    }
    function close() {
        _isOpen = false;
        document.getElementById('sw-chat-panel')?.classList.replace('visible', 'hidden');
    }
    function toggle() { _isOpen ? close() : open(); }

    // ── Init ───────────────────────────────────────────────────────────────────
    function init() {
        if (_initialized) return;
        _initialized = true;
        _loadPuter();
        _injectStyles();
        _buildDOM();
        setTimeout(() => {
            _appendBotMsg(
                'Hello, I\'m AIRA — ASTROSENTINEL\'s space weather intelligence assistant, powered by Grok AI. ' +
                'I can help you understand solar activity, interpret dashboard data, and assess risks to satellites and communications. ' +
                'Tip: attach an image of a space event and I\'ll analyze it with Grok Vision! What would you like to know?'
            );
        }, 600);
    }

    return { init, open, close, toggle };
})();

document.addEventListener('DOMContentLoaded', () => {
    try { Chatbot.init(); } catch (e) { console.error('[AIRA Chatbot]', e); }
});
