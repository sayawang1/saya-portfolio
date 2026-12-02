/* ============================================================
 * Saya Harbor · LLM 接入模块（OpenAI 兼容格式）
 * - 配置存 localStorage，纯浏览器直连，无后端
 * - 支持 DeepSeek / 通义兼容模式 / Kimi / GLM / 自定义地址
 * - 未配置 Key 时由页面自行降级为规则模拟
 * 用法：
 *   HarborLLM.isReady()                 是否已配置 Key
 *   HarborLLM.chat({messages, system})  发起对话，返回文本
 *   HarborLLM.openPanel(cb)            打开设置面板，cb 为保存后回调
 * ============================================================ */
(function () {
  var LS_KEY = 'harbor_llm_config_v1';

  var PRESETS = [
    { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { name: '通义千问（兼容模式）', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    { name: 'Kimi (Moonshot)', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    { name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    { name: '自定义（OpenAI 兼容）', baseUrl: '', model: '' }
  ];

  function load() {
    try {
      var c = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      return {
        baseUrl: c.baseUrl || 'https://api.deepseek.com/v1',
        apiKey: c.apiKey || '',
        model: c.model || 'deepseek-chat',
        temperature: (c.temperature === 0 || c.temperature) ? c.temperature : 0.7,
        maxTokens: c.maxTokens || 800
      };
    } catch (e) {
      return { baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', temperature: 0.7, maxTokens: 800 };
    }
  }

  function save(cfg) {
    localStorage.setItem(LS_KEY, JSON.stringify(cfg));
  }

  function isReady() { return !!load().apiKey; }

  /* ---- 对话调用：OpenAI 兼容 /chat/completions ---- */
  function chat(opts) {
    var cfg = load();
    if (!cfg.apiKey) return Promise.reject(new Error('未配置 API Key'));
    var messages = [];
    if (opts.system) messages.push({ role: 'system', content: opts.system });
    (opts.messages || []).forEach(function (m) { messages.push(m); });
    return fetch(cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.apiKey
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: messages,
        temperature: (opts.temperature === 0 || opts.temperature) ? opts.temperature : cfg.temperature,
        max_tokens: opts.maxTokens || cfg.maxTokens
      })
    }).then(function (r) {
      if (r.status === 401 || r.status === 403) throw new Error('鉴权失败：API Key 无效或无权限');
      if (r.status === 404) throw new Error('接口 404：请检查 API 地址是否到 /v1 一级、模型名是否正确');
      if (r.status === 429) throw new Error('限流：请求过于频繁或额度不足');
      if (!r.ok) throw new Error('接口错误 HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      var txt = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
      if (!txt) throw new Error('返回格式异常：未取到回复内容');
      return txt.trim();
    }).catch(function (err) {
      if (err instanceof TypeError) {
        throw new Error('网络/跨域失败：浏览器直连被拦截。请换支持 CORS 的服务商（DeepSeek/通义兼容/Kimi 均可），或确认网络可达。');
      }
      throw err;
    });
  }

  /* ---- 设置面板 ---- */
  function injectStyle() {
    if (document.getElementById('harbor-llm-style')) return;
    var st = document.createElement('style');
    st.id = 'harbor-llm-style';
    st.textContent =
      '.hl-mask{position:fixed;inset:0;background:rgba(20,40,35,.45);z-index:999;display:flex;align-items:center;justify-content:center;}' +
      '.hl-panel{background:#fff;border:1.5px solid #DFE8E2;border-radius:16px;width:min(560px,92vw);max-height:88vh;overflow:auto;padding:26px 28px;font-family:inherit;box-shadow:0 18px 50px rgba(20,60,45,.18);}' +
      '.hl-title{font-size:17px;font-weight:800;color:#111;margin:0 0 4px;}' +
      '.hl-sub{font-size:12.5px;color:#667;margin:0 0 18px;}' +
      '.hl-field{margin-bottom:14px;}' +
      '.hl-field label{display:block;font-size:13px;font-weight:700;color:#222;margin-bottom:6px;}' +
      '.hl-field input,.hl-field select,.hl-field textarea{width:100%;box-sizing:border-box;border:1.5px solid #D7E0DA;border-radius:10px;padding:9px 12px;font-size:13.5px;font-family:inherit;background:#FBFDFC;color:#111;}' +
      '.hl-field textarea{min-height:120px;resize:vertical;line-height:1.6;}' +
      '.hl-field input:focus,.hl-field select:focus,.hl-field textarea:focus{outline:none;border-color:#7FB8A3;}' +
      '.hl-hint{font-size:12px;color:#889;margin-top:4px;line-height:1.5;}' +
      '.hl-row{display:flex;gap:10px;}' +
      '.hl-row .hl-field{flex:1;}' +
      '.hl-foot{display:flex;gap:10px;justify-content:flex-end;margin-top:18px;}' +
      '.hl-btn{border:1.5px solid #C9D8D0;background:#fff;color:#222;border-radius:10px;padding:9px 18px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;}' +
      '.hl-btn.primary{background:#2E7D62;border-color:#2E7D62;color:#fff;}' +
      '.hl-btn:hover{opacity:.9;}' +
      '.hl-badge{display:inline-block;font-size:11px;background:#EAF4EF;color:#2E7D62;border-radius:20px;padding:2px 10px;font-weight:700;margin-left:8px;vertical-align:2px;}';
    document.head.appendChild(st);
  }

  function openPanel(onSaved, extra) {
    injectStyle();
    var cfg = load();
    var mask = document.createElement('div');
    mask.className = 'hl-mask';
    var presetOpts = PRESETS.map(function (p) {
      var sel = (p.baseUrl && p.baseUrl === cfg.baseUrl) ? ' selected' : '';
      return '<option value="' + p.name + '"' + sel + '>' + p.name + '</option>';
    }).join('');
    var curPreset = PRESETS.filter(function (p) { return p.baseUrl === cfg.baseUrl; })[0];
    mask.innerHTML =
      '<div class="hl-panel">' +
      '<h3 class="hl-title">🔌 接入真实大模型<span class="hl-badge">OpenAI 兼容</span></h3>' +
      '<p class="hl-sub">填入 API Key 后，演示将调用真实大模型；Key 仅保存在你本机浏览器（localStorage），不上传任何服务器。留空则运行内置规则模拟。</p>' +
      '<div class="hl-field"><label>服务商预设</label><select id="hl-preset">' + presetOpts + '</select></div>' +
      '<div class="hl-field"><label>API 地址（base_url）</label><input id="hl-url" placeholder="https://api.deepseek.com/v1" value="' + (cfg.baseUrl || '') + '"><div class="hl-hint">到版本号一级即可，如 https://api.deepseek.com/v1</div></div>' +
      '<div class="hl-row">' +
      '<div class="hl-field"><label>API Key</label><input id="hl-key" type="password" placeholder="sk-..." value="' + (cfg.apiKey || '') + '"></div>' +
      '<div class="hl-field"><label>模型名</label><input id="hl-model" placeholder="deepseek-chat" value="' + (cfg.model || '') + '"></div>' +
      '</div>' +
      '<div class="hl-row">' +
      '<div class="hl-field"><label>温度 temperature</label><input id="hl-temp" type="number" step="0.1" min="0" max="2" value="' + cfg.temperature + '"></div>' +
      '<div class="hl-field"><label>最大回复 tokens</label><input id="hl-max" type="number" step="50" min="100" max="4000" value="' + cfg.maxTokens + '"></div>' +
      '</div>' +
      (extra && extra.promptField ?
        '<div class="hl-field"><label>系统提示词（System Prompt，可自由调节）</label><textarea id="hl-prompt">' + (extra.prompt || '') + '</textarea><div class="hl-hint">' + (extra.promptHint || '') + '</div></div>' : '') +
      '<div class="hl-hint" style="margin-bottom:6px;">⚠️ 浏览器直连要求服务商支持 CORS：DeepSeek、通义兼容模式、Kimi、GLM 均可；OpenAI 官方域名不支持浏览器直连。</div>' +
      '<div class="hl-foot"><button class="hl-btn" id="hl-cancel">取消</button><button class="hl-btn primary" id="hl-save">保存并接入</button></div>' +
      '</div>';
    document.body.appendChild(mask);

    var sel = mask.querySelector('#hl-preset');
    sel.addEventListener('change', function () {
      var p = PRESETS.filter(function (x) { return x.name === sel.value; })[0];
      if (p && p.baseUrl) {
        mask.querySelector('#hl-url').value = p.baseUrl;
        mask.querySelector('#hl-model').value = p.model;
      }
    });
    mask.querySelector('#hl-cancel').onclick = function () { document.body.removeChild(mask); };
    mask.querySelector('#hl-save').onclick = function () {
      var nc = {
        baseUrl: mask.querySelector('#hl-url').value.trim(),
        apiKey: mask.querySelector('#hl-key').value.trim(),
        model: mask.querySelector('#hl-model').value.trim(),
        temperature: parseFloat(mask.querySelector('#hl-temp').value) || 0.7,
        maxTokens: parseInt(mask.querySelector('#hl-max').value, 10) || 800
      };
      if (nc.apiKey && (!nc.baseUrl || !nc.model)) {
        alert('已填 Key：API 地址与模型名不能为空');
        return;
      }
      save(nc);
      if (extra && extra.promptField) {
        try { localStorage.setItem(extra.promptStore || 'harbor_llm_prompt', mask.querySelector('#hl-prompt').value); } catch (e) {}
      }
      document.body.removeChild(mask);
      if (onSaved) onSaved(nc);
    };
  }

  function loadPrompt(store) {
    try { return localStorage.getItem(store || 'harbor_llm_prompt') || ''; } catch (e) { return ''; }
  }

  window.HarborLLM = { load: load, save: save, isReady: isReady, chat: chat, openPanel: openPanel, loadPrompt: loadPrompt, PRESETS: PRESETS };
})();
