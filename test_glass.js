// v1.58.0 测试：第十一套配色「隔雾看霞」。没有自己的底色：透出酒馆的壁纸，上面一层雾，深浅跟着壁纸走，浮标一起。
// jsdom 没有画布也不读图，这里给一张只会涂纯色的假画布，验流程和取色；真的长什么样要在真浏览器里看。
// Run: npm install --no-save jsdom && node test_glass.js
const fs = require('fs');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const KEY = 'arrebol-d-final-v1040-stable-settings';
const css = fs.readFileSync('style.css', 'utf8');
const source = fs.readFileSync('index.js', 'utf8').replace('    wait();',
    '    window.uiTest = { init, adr048OpenPopupPanel, adr048ClosePopupPanel, adr048ApplyPanelTheme, adr048ApplyFabTheme, syncAll };');
const delay = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
function check(condition, name) { assert.ok(condition, name); console.log('✓ ' + name); passed++; }

// 图的颜色写在文件名里：r-g-b.png
const colorOf = url => (String(url).match(/(\d+)-(\d+)-(\d+)\.png/) || [0, 0, 0, 0]).slice(1, 4).map(Number);
function build(saved, opts = {}) {
    const dom = new JSDOM('<!doctype html><html><head><style>#bg1{background-size:cover;background-repeat:no-repeat;background-position:50% 50%}</style></head><body style="color:rgb(220,220,210);background-color:rgb(23,23,23)"><div id="bg1"></div><div id="extensions_settings2"></div></body></html>',
        { url: 'https://example.org/', pretendToBeVisual: true, runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    const count = { images: 0, reads: 0 };
    w.HTMLCanvasElement.prototype.getContext = function () {
        const cv = this; let buf = null;
        const ensure = () => { if (!buf || buf.length !== cv.width * cv.height * 4) buf = new Uint8ClampedArray(cv.width * cv.height * 4); return buf; };
        const flood = c => { const b = ensure(); for (let i = 0; i < b.length; i += 4) { b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = 255; } };
        return { canvas: cv, save() {}, restore() {}, scale() {}, beginPath() {}, rect() {}, clip() {}, fillStyle: '',
            fillRect() { flood(this.fillStyle.match(/\d+/g).map(Number)); }, drawImage(img) { flood(colorOf(img.src)); cv.__foreign = /foreign/.test(img.src); },
            createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4) }), putImageData(p) { ensure().set(p.data); },
            getImageData() { count.reads++; if (cv.__foreign) throw new Error('SecurityError'); return { data: ensure().slice() }; } };
    };
    w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AAAA';
    w.Image = class { set src(v) { this._src = v; count.images++; setTimeout(() => { if (/missing/.test(v)) this.onerror && this.onerror(); else { this.naturalWidth = 800; this.naturalHeight = 600; this.onload && this.onload(); } }, 5); } get src() { return this._src; } };
    w.HTMLElement.prototype.getBoundingClientRect = function () {
        if (this.id === 'bg1') return { left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768 };
        return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    };
    const extensionSettings = { [KEY]: Object.assign({ activeTab: 'emotion' }, saved) };
    const chatMetadata = {}, chat = [{ is_user: false, mes: '<content>灯亮了。</content>' }];
    w.fetch = async () => { throw Error('No network in UI tests'); };
    w.toastr = { success() {}, info() {}, error() {}, warning() {} };
    const context = { extensionSettings, chatMetadata, chat, chatId: 'glass', getCurrentChatId: () => 'glass', saveSettingsDebounced() {}, saveSettings() {}, saveMetadataDebounced() {}, saveMetadata() {},
        extensionPrompts: {}, setExtensionPrompt() {}, extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 }, substituteParams: s => s, eventSource: { on() {} }, event_types: {} };
    w.SillyTavern = { getContext: () => context };
    const wall = c => { d.querySelector('#bg1').style.backgroundImage = c ? 'url("backgrounds/' + c + '.png")' : 'none'; };
    if (opts.wall) wall(opts.wall);
    w.eval(source); w.uiTest.init();
    return { w, d, S: () => extensionSettings[KEY], G: w.__adrGlassTest, count, wall, panel: () => d.querySelector('#adr048-popup-panel'), fab: () => d.querySelector('#adr048-fab'), drawer: () => d.querySelector('#adr044-drawer'),
        layer: () => d.querySelector('#adr048-glass-wall'), v: (el, n) => el.style.getPropertyValue('--gl-' + n), close: () => dom.window.close() };
}

(async () => {
    // —— 一、取色和摆位的算法 ——
    const e = build({ themePalette: 'glass' }, { wall: '20-24-60' });
    try {
        const G = e.G;
        check(JSON.stringify(G.split('linear-gradient(red, blue), url("a,b(c).png"), none')) === JSON.stringify(['linear-gradient(red, blue)', 'url("a,b(c).png")', 'none']), '多层背景按最外层逗号拆，括号和引号里的逗号不算');
        check(JSON.stringify(G.rgba('rgba(1, 2, 3, 0.5)')) === '[1,2,3,0.5]' && JSON.stringify(G.rgba('color(srgb 1 0 0.2 / 50%)')) === '[255,0,51,0.5]' && G.rgba('transparent')[3] === 0 && G.rgba('') === null, '认得 rgb / rgba / color(srgb) / transparent，认不出返回空');
        const A = { x: 0, y: 0, w: 400, h: 800 }, at = (size, pos, iw, ih) => { const q = G.place({ area: A, size, pos }, iw, ih); return [q.x, q.y, q.w, q.h].map(Math.round).join(','); };
        check(at('cover', '50% 50%', 1600, 800) === '-600,0,1600,800', '铺满：按高撑满，左右居中裁掉');
        check(at('contain', '50% 50%', 1600, 800) === '0,300,400,200', '完整显示：上下留空居中');
        check(at('100% 100%', '0% 0%', 1600, 800) === '0,0,400,800' && at('auto', '50% 50%', 200, 100) === '100,350,200,100' && at('200px', '10px 20px', 100, 50) === '10,20,200,100', '拉伸、原尺寸居中、写死像素三种都对');
        const flat = new Uint8ClampedArray(40 * 30 * 4).fill(120), out = G.blur(flat, 40, 30, 4);
        check(out.every((x, i) => i % 4 === 3 ? x === 255 : x === 120), '纯色糊完还是那个颜色，边上不发黑也不发虚');
        const half = new Uint8ClampedArray(40 * 30 * 4); for (let i = 0; i < half.length; i++) half[i] = (i % 160) >= 80 ? 200 : 0;
        const soft = G.blur(half, 40, 30, 4), row = x => soft[(15 * 40 + x) * 4];
        check(row(1) < 6 && row(38) > 194 && Math.abs(row(19) + row(20) - 200) < 12 && row(16) < row(20) && row(20) < row(24), '一半黑一半亮：中间糊成一段过渡，两头不受影响');
        // 不管壁纸是什么颜色，雾的下限都保证字看得清
        let worst = 99, worstSmall = 99, n = 0;
        for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) {
            const under = [r, g, b], tint = [(r + g * 2 + b) % 360, 0.8, 0.5];
            for (const dark of [true, false]) {
                const k = G.inks(tint, dark), a = G.need(k, under), c = under.map((x, i) => k.fog[i] * a + x * (1 - a));
                worst = Math.min(worst, G.contrast(k.ink, c)); worstSmall = Math.min(worstSmall, G.contrast(k.muted, c)); n++;
            }
        }
        check(worst >= 5.5 && worstSmall >= 4.5, n + ' 种底色 × 深浅：正字对比最低 ' + worst.toFixed(2) + '，小字最低 ' + worstSmall.toFixed(2));
        check(G.pickDark([240, .5, .2], [10, 10, 30], [40, 40, 80]) === true && G.pickDark([40, .5, .9], [220, 215, 200], [255, 255, 250]) === false, '暗壁纸选深雾浅字，亮壁纸选浅雾深字');

        // —— 二、装起来以后的样子 ——
        await delay(500);
        e.w.uiTest.adr048OpenPopupPanel(); await delay(150);
        check(G.state().state === 'ready' && e.count.images === 1, '壁纸读了一次，而且只读一次');
        check(e.panel().dataset.arbTheme === 'dusk' && e.panel().dataset.glTone === 'dark' && e.drawer().dataset.glTone && e.fab().dataset.glTone, '暗壁纸：浮窗走深色，抽屉和浮标也各自定了深浅');
        check(e.d.querySelectorAll('#adr048-glass-wall').length === 1 && e.layer().parentNode.id === 'adr048-popup-shell' && /^url\("?data:image\/jpeg/.test(e.layer().firstChild.style.backgroundImage), '浮窗底下垫了一层壁纸，用的是糊好的小图');
        check(['fog', 'a', 'ink', 'muted', 'acc', 'wall-img'].every(k => e.v(e.panel(), k)) && ['fab-fog', 'fab-a', 'fab-ink'].every(k => e.v(e.fab(), k)) && e.v(e.drawer(), 'ink'), '雾色、字色、主题色挂在浮窗、浮标、抽屉上');
        const shell = e.d.querySelector('#adr048-popup-shell');
        check(shell.style.getPropertyValue('background') === 'var(--arb-surface)', '壳体自己的底是实的：壁纸那层万一没画出来，也不会变成一块看不见的东西');

        // —— 三、雾有多厚 ——
        const sliders = () => [...e.d.querySelectorAll('#adr044-glass-fog')];
        check(sliders().length === 2 && sliders().every(x => x.value === '35') && sliders().every(x => x.closest('[data-drawer-id="shared-main"]')), '浮窗和抽屉的共享设置里各一条滑杆，默认 35');
        const slide = async v => { const x = e.d.querySelector('#adr048-popup-body #adr044-glass-fog'); x.value = String(v); x.dispatchEvent(new e.w.Event('input', { bubbles: true })); await delay(60); x.dispatchEvent(new e.w.Event('change', { bubbles: true })); await delay(20); };
        const a35 = Number(e.v(e.panel(), 'a'));
        await slide(90);
        check(Number(e.v(e.panel(), 'a')) > a35 && e.S().glassFog === 90 && sliders().every(x => x.value === '90') && [...e.d.querySelectorAll('.adr-glass-val')].every(x => x.textContent === '90'), '往右拉：雾变厚，写进设置，两边一起动');
        await slide(0);
        check(Number(e.v(e.panel(), 'a')) < a35 && e.S().glassFog === 0 && /20-24-60\.png/.test(e.layer().firstChild.style.backgroundImage), '拉到 0：雾最薄，直接用原图、不糊');
        e.w.uiTest.syncAll();
        check(e.S().glassFog === 0, '关窗前统一收表单：0 不会被当成没填');
        e.w.uiTest.adr048ClosePopupPanel(); e.w.uiTest.adr048OpenPopupPanel(); await delay(120);
        check(e.layer() && e.d.querySelector('#adr048-popup-body #adr044-glass-fog').value === '0', '重开浮窗：雾的厚薄记得，壁纸层重新垫上');
        check([null, '', undefined, 'abc'].every(x => { e.S().glassFog = x; return G.fog() === 35; }) && G.fog(250) === 100 && G.fog(-3) === 0, '老存档没有这一项、或者存坏了：按 35；越界收回来');
        e.S().glassFog = 35;

        // —— 四、壁纸换了自己跟 ——
        const reads = e.count.reads, form = e.count.images;
        for (let i = 0; i < 20; i++) e.w.uiTest.adr048ApplyFabTheme();
        check(e.count.reads === reads && e.count.images === form, '表单每动一下都会走的那条路：不重读壁纸，不重画');
        e.wall('245-240-235'); await delay(700);
        check(e.count.images === 2 && G.state().tone === 'light' && e.panel().dataset.arbTheme === 'dawn' && e.panel().dataset.glTone === 'light', '换成亮壁纸：自己翻成浅雾深字');
        e.wall('10-12-20'); await delay(700);
        check(G.state().tone === 'dark' && e.panel().dataset.arbTheme === 'dusk', '再换回暗的：翻回来');
        e.wall('foreign-90-20-40'); await delay(700);
        check(G.state().state === 'foreign' && /blur\(/.test(e.layer().firstChild.style.filter) && Number(e.v(e.panel(), 'a')) >= 0.66, '读不了像素的外站图：照样铺，雾给厚，字不冒险');
        e.wall('missing-1-1-1'); await delay(700);
        check(G.state().state === 'ready' && e.layer().firstChild.style.backgroundImage.indexOf('missing') < 0, '图读不出来：不铺，按页面自己的底色来');
        e.wall(''); await delay(700);
        check(G.state().state === 'ready' && G.find() === null && e.panel().dataset.glTone === 'dark', '没有壁纸：同上，深浅听酒馆的');

        // —— 五、放大编辑 ——
        e.d.querySelector('#adr048-popup-body .adrx-expand').click(); await delay(60);
        const ed = e.d.querySelector('#adrx-editor');
        check(ed && ed.dataset.adrPalette === 'glass' && e.v(ed, 'ink') && e.v(ed, 'a') === '1.000', '放大编辑跟着换色，底是实的');
        ed.querySelector('.adrx-editor-cancel').click();

        // —— 六、换到别的配色收干净 ——
        const n0 = e.count.images;
        e.S().themePalette = 'pine'; e.w.uiTest.adr048ApplyPanelTheme();
        check(!e.layer() && !e.v(e.panel(), 'fog') && !e.v(e.panel(), 'wall-img') && !e.panel().dataset.glTone, '换到松烟：壁纸层拿掉，浮窗上的变量清掉');
        check(!e.v(e.fab(), 'fab-fog') && !e.fab().dataset.glTone && !e.v(e.drawer(), 'ink') && !e.v(e.drawer(), 'veil') && !e.drawer().dataset.glTone, '浮标和抽屉上的也清掉');
        e.wall('200-10-10'); e.w.dispatchEvent(new e.w.Event('resize')); await delay(700);
        check(e.count.images === n0 && !G.state().mo && !G.state().timer && !G.state().sharp, '之后换壁纸、转屏都不再去读：监听撤了，图也放掉了');
    } finally { e.close(); }

    // —— 七、没选这一套的人 ——
    const o = build({ themePalette: 'scarlet' }, { wall: '20-24-60' });
    try {
        await delay(500); o.w.uiTest.adr048OpenPopupPanel(); await delay(150);
        check(o.count.images === 0 && o.count.reads === 0 && !o.layer() && !o.G.state().on, '用别的配色：一张图都不读，一层都不加');
    } finally { o.close(); }

    // —— 八、样式表 ——
    const part = css.slice(css.indexOf('v1.58.0 第十一套配色'), css.indexOf('v1.61.0 十一套配色各有各的景')).replace(/\/\*[\s\S]*?\*\//g, '');
    check(part.length > 2000 && !/backdrop-filter/.test(part) && !/animation\s*:|@keyframes/.test(part) && !/filter:\s*blur/.test(part), '这一段样式：没有实时毛玻璃，没有新动画，没有实时模糊');
    check(/\.adr-glass-row \{ display: none; \}/.test(part), '「雾有多厚」平时藏着，只在这一套配色下露出来');
    check(part.split('}').filter(r => /\{/.test(r)).every(r => /glass/.test(r.split('{')[0])), '这一段每一条规则都只管「隔雾看霞」，碰不到另外十套');
    // —— 九、v1.58.1：酒馆自己画的黑勾、抽屉台头的箭头 ——
    const flat = css.replace(/\/\*[\s\S]*?\*\//g, '');
    check(/html #adr048-popup-panel #adr048-popup-shell input\[type="checkbox"\]::before,\s*html #adr044-drawer input\[type="checkbox"\]::before \{ visibility: hidden !important; \}/.test(flat), '酒馆给勾选框画的黑勾：浮窗和抽屉里都藏起来，位置还占着');
    check(/html #adr044-drawer \.inline-drawer-icon \{ font-family: "Font Awesome 6 Free"[^}]*!important;/.test(flat), '抽屉台头的箭头用回图标字体');
    const boxOf = (name, pal) => flat.split('}').filter(r => r.indexOf('stroke=') > 0 && /\.adrx-drawer \.adr04[48]-check input\[type="checkbox"\]:checked/.test(r.split('{')[0]) && (pal ? r.indexOf('data-adr-palette="' + pal + '"') > 0 : r.indexOf('data-adr-palette') < 0) && r.indexOf(name) > 0).pop() || '';
    check(/%233a2c5a/.test(boxOf('html #adr048-popup-panel')) && /%233a2c5a/.test(boxOf('html #adr044-drawer')) && ['morandi', 'skyrose'].every(k => boxOf('html', k) && !/%23ffffff/.test(boxOf('html', k))), '浅底几套的小方框：自己的勾是深色的，不靠酒馆那一枚');
    check(part.split('}').some(r => /\.adrx-drawer:not\(/.test(r) && /:checked::before/.test(r) && /mask:/.test(r) && /--gl-acc-ink/.test(r)), '「隔雾看霞」的小方框：勾用量出来的颜色画');
    console.log('\n✅ ' + passed + ' 项全过');
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
