// v1.61.0 测试：十一套配色各有各的景。图是不是都在、是不是真能当图读、有没有混进动画和模糊、浮标里那一点亮的是不是自己那套。
// jsdom 不画图，长什么样要在真浏览器里看。
// Run: npm install --no-save jsdom && node test_scene.js
const fs = require('fs');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const KEY = 'arrebol-d-final-v1040-stable-settings';
const css = fs.readFileSync('style.css', 'utf8');
const source = fs.readFileSync('index.js', 'utf8').replace('    wait();',
    '    window.uiTest = { init, adr048OpenPopupPanel, syncAll };');
let passed = 0;
function check(condition, name) { assert.ok(condition, name); console.log('✓ ' + name); passed++; }

const PALS = ['dusk', 'sunset', 'pearl', 'celadon', 'wine', 'morandi', 'skyrose', 'ink', 'pine', 'scarlet', 'glass'];
const flat = css.replace(/\/\*[\s\S]*?\*\//g, '');
const start = css.indexOf('v1.61.0 十一套配色各有各的景');
const part = css.slice(css.indexOf('*/', start) + 2).replace(/\/\*[\s\S]*?\*\//g, '');
// data-URI 里有分号和大括号的可能，先把图摘出来再拆规则
const images = [];
const bare = part.replace(/url\("(data:image\/svg\+xml,[^"]*)"\)/g, (_, u) => { images.push(decodeURIComponent(u.slice(u.indexOf(',') + 1))); return 'IMG' + (images.length - 1); });
const rules = bare.split('}').map(r => r.split('{')).filter(r => r.length === 2).map(r => [r[0].trim(), r[1].trim()]);
const varsOf = pal => {
    const r = rules.find(x => x[0].endsWith('[data-adr-palette="' + pal + '"]') && /--xq-top/.test(x[1]));
    return r && Object.fromEntries(r[1].split(';').map(s => s.trim()).filter(Boolean).map(s => [s.slice(0, s.indexOf(':')).trim(), s.slice(s.indexOf(':') + 1).trim()]));
};
const img = v => images[+String(v).replace('IMG', '')];

(async () => {
    // —— 一、十一套，每套四样 ——
    check(start > 0 && PALS.every(varsOf), '十一套配色都有自己的一段图案');
    check(PALS.every(p => { const v = varsOf(p); return img(v['--xq-top']) && img(v['--xq-bot']) && img(v['--xq-mark']) && /^rgba\(/.test(v['--xq-paper']); }), '每套四样齐全：顶上一截、底下一截、一枚小图、一层薄纸');
    for (const k of ['--xq-top', '--xq-bot', '--xq-mark'])
        check(new Set(PALS.map(p => img(varsOf(p)[k]))).size === PALS.length, k + '：十一套各画各的，没有两套用同一张');
    check(images.length === 35, '一共 35 张图：十一套三张，隔雾看霞另有两张蒙版（没有重复生成）');

    // —— 二、每张都读得进去，而且是静的 ——
    const dom = new JSDOM('', { url: 'https://example.org/' });
    const bad = images.filter(s => { const x = new dom.window.DOMParser().parseFromString(s, 'image/svg+xml'); return x.querySelector('parsererror') || x.documentElement.localName !== 'svg' || !x.documentElement.getAttribute('viewBox'); });
    check(bad.length === 0, '每一张都是完整的 svg');
    const refs = images.filter(s => { const ids = new Set([...s.matchAll(/\bid=['"]([^'"]+)/g)].map(m => m[1])); return [...s.matchAll(/(?:url\(#|href=['"]#)([^)'"]+)/g)].some(m => !ids.has(m[1])); });
    check(refs.length === 0, '图里引用的渐变和图形都在自己图里，没有落空的');
    check(images.every(s => !/<(?:filter|animate|animateTransform|script|image|foreignObject)\b/.test(s) && !/(?:href|src)=['"]https?:/.test(s)), '图里没有滤镜、动画、脚本，也不去网上取东西');
    check(!/backdrop-filter|@keyframes|animation\s*:|filter:\s*blur/.test(bare), '样式里没有实时毛玻璃、没有新动画');
    check(part.length < 200 * 1024, '整节不到 200 KB（现在 ' + Math.round(part.length / 1024) + ' KB）');
    const v = varsOf('ink');
    const grays = ['--xq-top', '--xq-bot', '--xq-mark'].map(k => img(v[k])).join('');
    const hex = [...grays.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]);
    check(hex.length > 5 && hex.every(h => h.slice(0, 2) === h.slice(2, 4) && h.slice(2, 4) === h.slice(4, 6)), '素笺墨白的图里只有黑白灰');

    // —— 三、铺在哪儿 ——
    const shell = sel => flat.replace(/url\("data:[^"]*"\)/g, 'URL').split('}').filter(r => r.split('{')[0].trim() === sel).map(r => r.split('{')[1]);
    const P = 'html #adr048-popup-panel[data-arb-theme][data-hx-skin="airy"]', S = ' #adr048-popup-shell#adr048-popup-shell';
    const base = shell(P + S + '::before').join('');
    check(/var\(--xq-top, none\) center top/.test(base) && /var\(--xq-bot, none\) center bottom/.test(base) && /z-index: -1/.test(base) && /pointer-events: none/.test(base), '景垫在浮窗内容下面，不接点击');
    check(!/--hx-ring/.test(css), '原来那几圈涟漪撤干净了，没留下没人用的变量');
    const sc = shell(P + '[data-adr-palette="scarlet"]' + S + '::before').join('');
    check(/--xq-top/.test(sc) && /--xq-bot/.test(sc) && /URL/.test(sc), '绯霞星屑：原来的星屑底图还在，景添在它上面');
    const gl = shell(P + '[data-adr-palette="glass"]' + S + '::before').join(''), gv = shell(P + '[data-adr-palette="glass"]' + S + '::after').join('');
    check(/--xq-top/.test(gl) && /linear-gradient/.test(gl) && /rgb\(var\(--gl-acc/.test(gv) && /mask: var\(--xq-veil-top\)/.test(gv), '隔雾看霞：水珠铺上，霞纱用从壁纸上量出来的主题色');
    check(rules.every(r => r[0].split(/,(?![^(]*\))/).every(s => /#adr048-popup-panel|#adr044-drawer|#adrx-editor|#adr048-fab/.test(s))), '每一条规则都圈在小红霞自己的界面里，碰不到酒馆');
    const mark = rules.find(r => /summary::before$/.test(r[0]))[1];
    check(/flex: 1 1 0/.test(mark) && /min-width: 0/.test(mark) && /pointer-events: none/.test(mark) && /-webkit-mask/.test(mark), '分节标题右边那枚：标题先占位，剩多少画多少，不挡点击');
    check(rules.some(r => /adr-lamp-thread/.test(r[0]) && /adr048-section/.test(r[0]) && /--xq-paper/.test(r[1])), '展开的卡、结果卡、对话框底下都垫了薄纸');
    check(rules.some(r => /#adr044-drawer/.test(r[0]) && /inline-drawer-header$/.test(r[0]) && /--xq-mark/.test(r[1])) && rules.some(r => /adrx-editor-head::before$/.test(r[0]) && /--xq-mark/.test(r[1])), '内嵌抽屉和放大编辑框的台头也各有一枚');
    check(rules.some(r => /#adrx-editor\[data-adr-palette="scarlet"\]/.test(r[0]) && /color: #ffffff/.test(r[1])), '绯霞的放大编辑框：标题压在深红上，用白字');

    // —— 四、浮标 ——
    const page = new JSDOM('<!doctype html><html><body><div id="extensions_settings2"></div></body></html>', { url: 'https://example.org/', pretendToBeVisual: true, runScripts: 'outside-only' });
    const w = page.window, d = w.document;
    w.fetch = async () => { throw Error('No network in UI tests'); };
    w.toastr = { success() {}, info() {}, error() {}, warning() {} };
    const settings = { [KEY]: { activeTab: 'emotion', themePalette: 'dusk' } };
    const context = { extensionSettings: settings, chatMetadata: {}, chat: [{ is_user: false, mes: '<content>灯亮了。</content>' }], chatId: 'scene', getCurrentChatId: () => 'scene', saveSettingsDebounced() {}, saveSettings() {}, saveMetadataDebounced() {}, saveMetadata() {},
        extensionPrompts: {}, setExtensionPrompt() {}, extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 }, substituteParams: s => s, eventSource: { on() {} }, event_types: {} };
    w.SillyTavern = { getContext: () => context };
    w.eval(source); w.uiTest.init(); w.uiTest.adr048OpenPopupPanel();
    const fab = d.querySelector('#adr048-fab'), svg = fab.querySelector('svg');
    const arts = [...svg.querySelectorAll('.arb-fab-xq')];
    const own = PALS.filter(p => p !== 'scarlet');
    check(arts.length === own.length && own.every(p => svg.querySelectorAll('.arb-fab-xq-' + p).length === 1) && arts.every(a => a.getAttribute('display') === 'none' && a.childElementCount > 0), '浮标里带着十套小景（绯霞用它原来的星屑），平时都藏着');
    const word = svg.querySelector('.arb-fab-word');
    check(arts.every(a => (a.compareDocumentPosition(word) & 4) && a.getAttribute('clip-path') === 'url(#pkARB-clip)'), '小景画在三个字下面，出不了胶囊的边');
    check(arts.every(a => !a.querySelector('animate, animateTransform, [class]')), '小景是静的，不参加浮标的动画');
    const st = d.createElement('style'); st.textContent = rules.filter(r => /#adr048-fab/.test(r[0])).map(r => r[0] + '{' + r[1] + '}').join('\n') + '.arb-fab-xq{display:none}'; d.head.appendChild(st);
    const seen = [];
    for (let i = 0; i < PALS.length; i++) {
        const pal = fab.dataset.adrPalette, lit = arts.filter(a => w.getComputedStyle(a).display === 'inline').map(a => a.getAttribute('class').split('arb-fab-xq-')[1]);
        seen.push(pal);
        assert.deepEqual(lit, pal === 'scarlet' ? [] : [pal], pal + ' 亮了不该亮的：' + lit);
        d.querySelector('#adr048-theme-toggle').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
    }
    check(new Set(seen).size === PALS.length, '主题按钮转一圈，十一套都走到：每一套只亮自己那一点小景');
    check(fab.querySelector('svg') === svg, '换色不重建浮标');
    console.log('\n✅ ' + passed + ' 项全过');
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
