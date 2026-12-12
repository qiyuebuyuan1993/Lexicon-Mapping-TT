// Lexicon Mapping TT · Veridis. See README.md for credit, terms and upstream links.
import { extension_settings } from '../../../extensions.js';
import * as host from '../../../../script.js';

const version = '3.6.4';
const digest = '047682a43cfe0ddefc48968248cab69fedfcecabdfa3d05437af1f61115e3b5d';
const moduleUrl = import.meta.url;
const utf8 = new TextEncoder();
const icon = paths => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
const eye = icon('<path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>');
const closed = icon('<path d="M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q5 8 13 7M10 10a3 3 0 0 0 4 4"/>');
const lock = icon('<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>');

// This key grants access. Keep it in synced extension settings only, never in
// presets, logs, diagnostics, URLs or the distributable. Never store the password.
const setting = 'lexiconMappingAccessV1';
const bytes = value => Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
async function remember(value) {
    const previous = extension_settings[setting];
    if (value) extension_settings[setting] = value;
    else delete extension_settings[setting];
    try {
        if (typeof host.saveSettings === 'function') {
            if (await host.saveSettings() === false) throw Error('save');
        } else host.saveSettingsDebounced();
    } catch (error) {
        if (previous === undefined) delete extension_settings[setting];
        else extension_settings[setting] = previous;
        throw error;
    }
}

async function deriveAccess(password) {
    const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
        name: 'PBKDF2', hash: 'SHA-256', salt: bytes('swIPdh1wvbq4Q3dGTedVXg=='), iterations: 600000,
    }, material, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

function addDeviceControl(remembered) {
    const section = document.getElementById('blai-tools-version-section');
    if (!section) return;
    const control = document.createElement('button');
    control.className = 'blai-tools-forget-device';
    control.type = 'button';
    control.disabled = !remembered;
    control.textContent = remembered ? '取消自动解锁' : '设置未保存，下次打开需输入密码';
    control.onclick = async () => {
        if (!confirm('从酒馆设置中移除自动解锁凭据？下次打开需重新输入密码。同步设置后，其他设备也会受影响。')) return;
        control.disabled = true;
        try {
            await remember(null);
            control.textContent = '已取消，下次打开需输入密码';
        } catch {
            control.disabled = false;
            control.textContent = '取消失败，点击重试';
        }
    };
    section.append(control);
}

async function decrypt(access) {
    if (!globalThis.crypto?.subtle) throw Error('crypto');
    const response = await fetch(new URL('./payload.json?v=' + digest, moduleUrl), {cache:'no-store'});
    if (!response.ok) throw Error('package');
    const packet = await response.arrayBuffer();
    const hash = await crypto.subtle.digest('SHA-256', packet);
    if (Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('') !== digest) throw Error('package');
    const data = JSON.parse(new TextDecoder().decode(packet));
    const material = await crypto.subtle.importKey('raw', bytes(access), 'HKDF', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({
        name:'HKDF', hash:'SHA-256', salt:bytes(data.salt), info:utf8.encode('Lexicon-Mapping-TT'),
    }, material, {name:'AES-GCM',length:256}, false, ['decrypt']);
    const algorithm = {name:'AES-GCM', iv:bytes(data.iv), additionalData:utf8.encode('Lexicon-Mapping-TT/' + version)};
    let plain;
    try { plain = await crypto.subtle.decrypt(algorithm, key, bytes(data.ciphertext)); }
    catch { throw Error('password'); }
    try { return JSON.parse(new TextDecoder().decode(plain)); }
    finally { new Uint8Array(plain).fill(0); }
}

async function launch(bundle) {
    const makeModule = text => URL.createObjectURL(new Blob([text], {type:'text/javascript'}));
    const worker = makeModule(bundle.worker);
    const assets = {url:moduleUrl, worker, html:bundle.html, logo:bundle.logo, wasm:bundle.wasm};
    const code = bundle.code.replace(/"lmhost:([.\/\w-]+)"/g, (_, path) => JSON.stringify(new URL(path, moduleUrl).href));
    const url = makeModule('const __lmAssets=' + JSON.stringify(assets) + ';\n' + code);
    const css = document.createElement('style');
    css.textContent = bundle.css;
    document.head.append(css);
    try {
        await import(url);
        window.addEventListener('pagehide', e => { if (!e.persisted) URL.revokeObjectURL(worker); });
    } catch {
        URL.revokeObjectURL(worker);
        css.remove();
        throw Error('start');
    } finally { URL.revokeObjectURL(url); }
}

async function mount() {
    if (document.getElementById('lm-private-entry')) return;
    const box = document.createElement('div');
    box.id = 'lm-private-entry';
    const root = box.attachShadow({mode:'open'});
    root.innerHTML = `<style>:host{all:initial;color-scheme:light;font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;color:#403831}
*{box-sizing:border-box}
button,input{font:inherit;color:inherit}
button{border:0;background:transparent;cursor:pointer;min-height:44px;padding:0 14px;border-radius:8px;font-weight:600}
button:hover{background:#62564f0e}
button:disabled{opacity:.65;cursor:wait}
button:focus-visible{outline:2px solid #62564f;outline-offset:2px}
svg{width:19px;height:19px;vertical-align:middle}
#open{display:flex;align-items:center;gap:8px;color:#50443c;background:#fbfaf7;border:1px solid #d9cec4;width:100%;margin:6px 0}
dialog{position:fixed;inset:0;margin:auto;width:min(368px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);overflow:auto;padding:26px;color:#403831;background:#fbfaf7;border:1px solid #d9cec4;border-radius:15px;box-shadow:0 16px 48px #28190f33;font:inherit}
dialog::backdrop{background:rgba(42,35,30,.42);backdrop-filter:blur(4px)}
.heading,.seal,#eye,footer{display:flex;align-items:center}
.heading{gap:11px}
.seal{justify-content:center;width:36px;height:36px;background:#efe9e2;border-radius:11px;color:#62564f}
h2{margin:0;font-size:19px;line-height:1.35;font-weight:700;letter-spacing:.02em}
p{font-size:13px;color:#6e6259;margin:12px 0 21px}
label{display:block;font-size:13px;font-weight:650;margin-bottom:7px}
.field{position:relative}
input{width:100%;height:48px;padding:0 48px 0 12px;border:1px solid #c8b9ae;border-radius:8px;background:white;font-size:16px}
input:focus{outline:0;border-color:#62564f;box-shadow:0 0 0 3px #62564f26}
input[aria-invalid=true]{border-color:#ad4537;background:#fff9f7}
#eye{position:absolute;top:2px;right:2px;width:44px;justify-content:center;padding:0;color:#6e6259}
#status{min-height:32px;padding-top:6px;color:#a13c2f;font-size:13px}
footer{justify-content:flex-end;gap:10px;margin-top:6px}
#later{color:#6e6259}
#unlock{background:#62564f;color:white;min-width:108px}
#unlock:hover{background:#4f453f}
@media(max-width:380px){dialog{padding:21px 16px}footer{justify-content:space-between}}

</style>
      <button type="button" id="open">${lock} 词汇映射 · 输入密码</button>
      <dialog aria-labelledby="title" aria-describedby="hint">
        <form novalidate>
          <div class="heading"><span class="seal">${lock}</span><h2 id="title">解锁词汇映射</h2></div>
          <p id="hint">首次输入后自动记住。同步酒馆设置后，其他设备也能直接使用。</p>
          <label for="password">使用密码</label>
          <div class="field">
            <input type="password" id="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" aria-describedby="status" required maxlength="256">
            <button type="button" id="eye" aria-label="显示密码">${eye}</button>
          </div>
          <div id="status" role="status" aria-live="polite"></div>
          <footer><button type="button" id="later">暂不使用</button><button id="unlock" type="submit">解锁</button></footer>
        </form>
      </dialog>`;
    const get = sel => root.querySelector(sel);
    const dialog = get('dialog'), input = get('input'), reveal = get('#eye'), submit = get('#unlock');
    const status = get('#status'), later = get('#later'), opener = get('#open');
    let busy = false, failedStart = false;
    const hide = () => {
        input.type = 'password';
        reveal.innerHTML = eye;
        reveal.setAttribute('aria-label','显示密码');
    };
    function show() {
        if (dialog.open) return;
        dialog.showModal();
        if (!failedStart) input.focus();
    }
    const clear = () => { status.textContent = ''; input.removeAttribute('aria-invalid'); };
    const report = (message, invalid = false) => {
        status.textContent = message;
        if (invalid) { input.setAttribute('aria-invalid','true'); input.focus(); input.select(); }
    };
    opener.onclick = show;
    later.onclick = () => dialog.close();
    dialog.oncancel = e => { if (busy) e.preventDefault(); };
    dialog.onclose = () => { input.value = ''; hide(); if (!failedStart) clear(); };
    input.oninput = clear;
    reveal.onclick = () => {
        if (input.type === 'password') {
            input.type = 'text';
            reveal.innerHTML = closed;
            reveal.setAttribute('aria-label','隐藏密码');
        } else hide();
        input.focus();
    };
    async function attempt(saved) {
        if (busy || failedStart) return;
        if (!saved && !input.value) return report('请输入使用密码。', true);
        busy = true;
        clear();
        hide();
        submit.textContent = '验证中…';
        submit.disabled = later.disabled = reveal.disabled = input.disabled = true;
        let error;
        try {
            if (!globalThis.crypto?.subtle) throw Error('crypto');
            const material = saved || await deriveAccess(input.value);
            const payload = await decrypt(material);
            input.value = '';
            await launch(payload);
            let remembered = Boolean(saved);
            if (!saved) {
                try { await remember(material); remembered = true; } catch { /* one session only */ }
            }
            addDeviceControl(remembered);
            dialog.close();
            observer.disconnect();
            entry.remove();
            box.remove();
            return;
        } catch (e) { error = e.message; }
        busy = false;
        failedStart = error === 'start';
        later.disabled = false;
        submit.disabled = reveal.disabled = input.disabled = failedStart;
        submit.textContent = '解锁';
        if (saved) show();
        if (failedStart) report('启动未完成，请刷新酒馆后重试。');
        else if (error === 'password') report(saved ? '已记住的密码不适用，请重新输入。' : '密码不正确，请重新输入。', true);
        else if (error === 'crypto') report('当前环境不支持解密，请使用安全连接或本机地址。');
        else report('无法校验安装包，请检查更新或重新安装。');
    }
    get('form').onsubmit = event => { event.preventDefault(); return attempt(null); };
    // A top-layer dialog stays usable even while the extensions drawer is hidden.
    document.body.append(box);
    const entry = document.createElement('div');
    const anchor = entry.attachShadow({mode:'open'});
    anchor.append(get('style').cloneNode(true), opener);
    const observer = new MutationObserver(place);
    function place() {
        const panel = document.getElementById('extensions_settings');
        if (panel) {
            panel.append(entry);
            observer.disconnect();
        } else if (!entry.isConnected) {
            document.body.append(entry);
            observer.observe(document.body, {childList:true,subtree:true});
        }
    }
    const stored = extension_settings[setting];
    const saved = typeof stored === 'string' && /^[A-Za-z0-9+/]{43}=$/.test(stored) ? stored : null;
    place();
    if (saved) await attempt(saved);
    else show();
}
if (document.body) mount();
else document.addEventListener('DOMContentLoaded', mount, {once:true});
