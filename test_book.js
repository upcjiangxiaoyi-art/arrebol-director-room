// v1.62.0 / v1.63.0 测试：账本。统筹改成记账的——每隔几楼看一遍，记大事；平时主模型耳边一个字都没有；
// 又要走老路了（10 楼开过运动会，200 楼又要开）才递一两句话；顺手对世界书里的总结，明摆着写错了才弹窗。
// 跑法同其余：npm install jsdom && node test_book.js
const fs = require("fs");
const { JSDOM } = require("jsdom");

const SRC = fs.readFileSync("index.js", "utf8");
const SET_KEY = "arrebol-d-final-v1040-stable-settings";
const EP = "ARREBOL_D_BOOK";

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra !== undefined ? "  → " + String(extra).slice(0, 400) : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));
// 等到条件成立为止，不按固定毫秒数等
async function until(f, ms) { const t = Date.now(); while (Date.now() - t < (ms || 15000)) { try { if (f()) return true; } catch (x) {} await tick(15); } return false; }

const NONE = "【记账】无\n【老路】无";

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const chat = [], extensionSettings = {}, handlers = {};
    let chatMetadata = opts.meta || {};
    let chatId = "book-test";
    extensionSettings[SET_KEY] = Object.assign({
        activeTab: "plot", bookEnabled: true, streamEnabled: false,
        bookYears: false,   // 前面这些只测记账；年月和年纪（默认开着）在最后几节单独测，用 years()
        emotionApiEndpoint: "https://emo.example/v1", emotionApiKey: "k-emo", emotionModel: "emo-model",
        plotApiEndpoint: "https://plot.example/v1", plotApiKey: "k-plot", plotModel: "plot-model"
    }, opts.settings || {});

    // 第 i 楼：偶数用户、奇数正文
    const body = opts.body || (i => "第" + i + "段正文，灯影晃了一下，许念没有说话。");
    const pushRound = (text, user, extra) => {
        chat.push({ is_user: true, name: "江", mes: user || "继续" });
        chat.push(Object.assign({ is_user: false, name: "陆星河", mes: text }, extra || {}));
        return chat.length - 1;
    };
    for (let k = 0; k < (opts.rounds || 0); k++) pushRound(body(chat.length + 1), null, opts.extra && opts.extra(chat.length + 1));

    const calls = [], toasts = [];
    let script = () => NONE, status = 200;
    let hang = null, lastHang = null;
    const eps = {}, epLog = [];
    const books = opts.books || {};
    win.SillyTavern = { getContext: () => context };
    win.toastr = { info(t) { toasts.push(t); }, success(t) { toasts.push(t); }, warning() {}, error() {} };
    win.fetch = async (url, init) => {
        const b = JSON.parse(init.body);
        if (url === "/api/worldinfo/get") return { ok: true, status: 200, text: async () => JSON.stringify(disk[b.name] || { entries: {} }) };
        calls.push({ url: String(url), body: b, sys: b.messages[0].content, user: (b.messages[1] || {}).content || "", headers: init.headers });
        if (hang) await new Promise((res, rej) => {
            hang.resolve = res;
            if (init.signal) init.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); });
        });
        const answer = script(calls.length, b.messages[0].content, (b.messages[1] || {}).content || "");
        if (answer === 500) return { ok: false, status: 500, text: async () => "boom" };
        return { ok: true, status, text: async () => JSON.stringify({ choices: [{ message: { content: answer } }] }) };
    };
    win.console = { log() {}, warn() {}, error() {}, info() {}, debug() {} };

    const context = {
        extensionSettings, chat,
        get chatMetadata() { return chatMetadata; },
        get chatId() { return chatId; }, getCurrentChatId: () => chatId,
        characters: [Object.assign({ name: "陆星河", description: "陆星河，三班的。", data: { extensions: { world: opts.world === undefined ? "星河的世界书" : opts.world }, character_book: opts.ownBook } })],
        characterId: 0, this_chid: 0, name1: "江", name2: "陆星河",
        saveSettingsDebounced() {}, saveSettings() {}, saveMetadataDebounced() {}, saveMetadata() {},
        saveChat() { return Promise.resolve(); }, updateMessageBlock() {},
        setExtensionPrompt(key, text, pos, depth, scan, role) { eps[key] = { value: String(text || ""), pos, depth, role }; if (key === EP) epLog.push(String(text || "")); },
        extensionPrompts: eps, extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 },
        substituteParams: s => s, reloadCurrentChat() {},
        eventSource: { on(t, f) { (handlers[t] = handlers[t] || []).push(f); }, emit() {} },
        event_types: { APP_READY: "app_ready", MESSAGE_RECEIVED: "message_received", MESSAGE_SENT: "message_sent", CHAT_CHANGED: "chat_changed", MESSAGE_UPDATED: "message_updated" }
    };
    if (!opts.noWorldApi) context.loadWorldInfo = async name => books[name] ? { entries: books[name] } : null;
    // 能写的世界书：跟酒馆一样，读出来的是复印件，存的时候先换内存再存盘，存没存进去它不吭声
    const disk = {}, saves = [], world = { drop: false, editor: [] };
    if (opts.writable) {
        const cache = {}, copy = x => JSON.parse(JSON.stringify(x));
        Object.keys(books).forEach(n => { const es = {}; books[n].forEach((x, i) => { es[i] = Object.assign({ uid: i, disable: false }, x); }); cache[n] = { entries: es }; if (opts.originalData) cache[n].originalData = { entries: copy(Object.values(es)) }; disk[n] = copy(cache[n]); });
        context.loadWorldInfo = async n => cache[n] ? copy(cache[n]) : null;
        context.saveWorldInfo = async (n, data, now) => { saves.push({ n, now }); cache[n] = data; if (!world.drop) disk[n] = copy(data); };
        context.reloadWorldInfoEditor = n => { world.editor.push(n); };
        context.getRequestHeaders = () => ({ "X-CSRF-Token": "t" });
        world.text = (n, u) => cache[n].entries[u].content;
        world.set = (n, u, text) => { cache[n].entries[u].content = text; disk[n] = copy(cache[n]); };
    }
    win.eval(SRC);
    return {
        win, doc: win.document, chat, calls, toasts, context, handlers, eps, epLog, books, disk, saves, world,
        st: () => extensionSettings[SET_KEY], meta: () => chatMetadata,
        book: () => win.__adrBookTest.state(),
        ear: () => (eps[EP] ? eps[EP].value : ""),
        setScript(f) { script = f; },
        hangNext() { hang = {}; lastHang = hang; return hang; }, unhang() { hang = null; },
        release() { hang = null; if (lastHang && lastHang.resolve) lastHang.resolve(); },
        T: win.__adrBookTest,
        fire() { (handlers["message_received"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        switchChat(id, meta, newChat) { chatId = id; chatMetadata = meta || {}; if (newChat) { chat.length = 0; newChat.forEach(m => chat.push(m)); } (handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        round: pushRound, body,
        text: id => { const el = win.document.querySelector("#adr048-popup-body #" + id); return el ? el.textContent : null; }
    };
}
const click = (W, el) => el.dispatchEvent(new W.Event("click", { bubbles: true, cancelable: true }));
const change = (W, el) => el.dispatchEvent(new W.Event("change", { bubbles: true }));
const boot = async e => {
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(300);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(300);
    try { e.win.__adrDGenTest.setQuietMs(30); } catch (x) {}
    click(e.win, e.doc.querySelector("#adr048-fab"));
    await new Promise(r => e.win.setTimeout(r, 40));   // 点一下浮标会排两次开窗（都是 20ms 后），排在它们后面，等两次都建完
    await until(() => e.doc.querySelector("#adr048-popup-body #adr044-book-list"));
};
// 开个头：不点浮标，只装模块
const quick = opts => { const e = build(opts); try { e.win.__adrDGenTest.setQuietMs(0); } catch (x) {} return e; };
const row = (n, a, b, d, t, h, o) => ({ n, a, b, d, t, h, o: o ? 1 : 0, by: "her" });
// 已经记到倒数第二层正文楼、账上有这些笔
function seed(e, rows, extra) {
    const pens = e.chat.map((m, i) => i).filter(i => !e.chat[i].is_user);
    const last = pens[pens.length - 1];
    e.T.saveState(Object.assign({ rows, lastIdx: last, marks: [{ i: last, s: sigOf(e, last) }], sum: { seen: {}, to: last, init: true } }, extra || {}));
    return last;
}
// 模块自己算的指纹：让它跑一遍空的来拿
function sigOf(e, i) {
    const t = String(e.chat[i].mes).replace(/\s+/g, "").slice(0, 80); let h = 5381;   // 模块同款算法
    for (let k = 0; k < t.length; k++) h = ((h * 33) ^ t.charCodeAt(k)) >>> 0;
    return t.length + "." + h.toString(36);
}

(async () => {
    section("解析：一行一笔");
    {
        const T = quick().T;
        const p = T.parse("【记账】\n#10-#14 | 2月28日 | 班级运动会，许念跑了第一 | 被嘲笑 → 顶上 → 全班改观 | 完了\n#15 ｜ 没写 ｜ 陆星河答应陪她去见妈妈 ｜ 随口答应 ｜ 没完\n续账3 | #11-#12 | 3月 | 搬家 | 吵架 → 搬走 | 完了\n了账2\n【老路】无", 9, 15, { log: true, road: true });
        ok(p.rows.length === 4, "四行都认得", JSON.stringify(p.rows));
        const [a, b, c, d] = p.rows;
        ok(a.kind === "new" && a.a === 10 && a.b === 14 && a.d === "2月28日" && a.t === "班级运动会，许念跑了第一" && a.h === "被嘲笑 → 顶上 → 全班改观" && a.o === 0, "楼层、日期、什么事、怎么走的、完没完各归各位", JSON.stringify(a));
        ok(b.a === 15 && b.b === 15 && b.d === "" && b.o === 1, "全角竖线也认；「没写」存成空的；「没完」记下", JSON.stringify(b));
        ok(c.kind === "more" && c.ref === 3 && d.kind === "close" && d.ref === 2, "「续账3」「了账2」认得出是哪一笔");
        ok(T.parseRow("#3-#99 | 1日 | 吵了一架 | 一言不合 | 完了", 9, 15).b === 15 && T.parseRow("#3-#99 | 1日 | 吵了一架 | 一言不合 | 完了", 9, 15).a === 9, "她写的楼层出了这一趟读的范围，按范围收");
        ok(T.parseRow("许念离家出走", 9, 15).t === "许念离家出走" && T.parseRow("许念离家出走", 9, 15).a === 9, "没写楼层就按这一趟的范围记");
        ok(T.parseRow("无", 1, 2) === null && T.parse(NONE, 1, 2, { log: true, road: true }).rows.length === 0, "「无」就是没有");
        let threw = ""; try { T.parse("今天天气不错", 1, 2, { log: true }); } catch (x) { threw = x.message; }
        ok(/没认出/.test(threw), "没按格式来的不收", threw);
        const r = T.parse("【记账】无\n【老路】账12 | 已经开了 | 换个人赢\n【对总结】账3 | 「2月28日开音乐会」 | 写成音乐会了", 1, 2, { log: true, road: true, sum: true });
        ok(r.road.n === 12 && r.road.k === "now" && r.road.t === "换个人赢", "老路：指哪一笔、到哪一步、给主笔的话", JSON.stringify(r.road));
        ok(r.claims.length === 1 && r.claims[0].n === 3 && r.claims[0].q === "2月28日开音乐会", "对总结：指哪一笔、总结里的原话", JSON.stringify(r.claims));
    }

    section("到点才看，最新一楼不记");
    {
        const e = quick({ rounds: 5 });   // 正文楼 1 3 5 7 9
        await e.T.now("t");
        ok(e.calls.length === 0, "写定的才 4 楼（最新一楼不算），不看");
        e.round(e.body(11));
        e.setScript(() => "【记账】\n#3-#5 | 9月1日 | 许念转学进三班 | 抢座位 → 并排坐 | 完了\n【老路】无");
        ok(await e.T.now("t") === true && e.calls.length === 1, "写定 5 楼（默认间隔）就看第一眼");
        const u = e.calls[0].user;
        ok(e.calls[0].url.indexOf("plot.example") >= 0 && e.calls[0].body.model === "plot-model" && /k-plot/.test(JSON.stringify(e.calls[0].headers)), "用的是统筹的 API");
        ok(u.indexOf("第1段正文") >= 0 && u.indexOf("第9段正文") >= 0, "交给她的是 #0–#9 这 5 楼");
        const tail = u.slice(u.indexOf("【最新一楼"));
        ok(tail.indexOf("第11段正文") >= 0 && u.slice(0, u.indexOf("【最新一楼")).indexOf("第11段正文") < 0, "最新一楼单独放，标明先不记账，只看它往哪儿走");
        ok(u.indexOf("还是空的") >= 0 && /没有对总结|【对总结】/.test(e.calls[0].sys) === false || e.calls[0].sys.indexOf("【对总结】没有就写") < 0, "没有总结要对的时候，不要她写那一栏");
        const st = e.book();
        ok(st.lastIdx === 9 && st.rows.length === 1 && st.rows[0].t === "许念转学进三班" && st.rows[0].a === 3 && st.rows[0].b === 5, "记到 #9，账上一笔", JSON.stringify(st));
        ok(e.meta().arrebol_d_book && e.meta().arrebol_d_book.rows.length === 1, "账存在聊天文件里");
        ok(!Object.keys(e.win.localStorage).some(k => /book/.test(k)), "不在浏览器里另存一份");
        ok(e.ear() === "" && e.epLog.every(x => x === ""), "没有老路：主模型耳边一个字都没有");
        ok(Object.keys(e.eps).every(k => e.eps[k].value.indexOf("许念转学") < 0), "账上的字没进任何一格提示");
        await e.T.now("t");
        ok(e.calls.length === 1, "同一楼不看第二遍");
        for (let i = 0; i < 4; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.calls.length === 1, "再写 4 楼还不到点");
        e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.calls.length === 2 && e.calls[1].user.indexOf("账1 | #3–5 | 9月1日 | 许念转学进三班 | 抢座位 → 并排坐 | 完了") >= 0, "满 5 楼看第二眼，账本带在前面", e.calls[1] && e.calls[1].user.slice(0, 200));
        ok(e.calls[1].user.indexOf("第9段正文") < 0 && e.calls[1].user.indexOf("第11段正文") >= 0, "只给新写的，看过的不再给");
        e.st().bookEvery = 2; e.round(e.body(e.chat.length + 1)); e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.calls.length === 3, "间隔调成 2 就 2 楼看一眼");
        e.st().bookEnabled = false; for (let i = 0; i < 6; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.calls.length === 3, "账本关了就不看");
        e.st().bookEnabled = true; e.st().masterEnabled = false;
        await e.T.now("t");
        ok(e.calls.length === 3, "总开关关了也不看");
        ok(await e.T.now("manual", true) === true && e.calls.length === 4, "手点的照样看");
    }

    section("日期从状态栏和摘要里来，藏起来的楼也算");
    {
        const e = quick({ rounds: 5, settings: { lampSummaryTags: "report" }, body: i => "<content>第" + i + "段正文。</content>\n<report>楼尾摘要" + i + "</report>\n<status>日期：2月" + i + "日</status>", extra: i => i < 7 ? { is_system: true } : null });
        e.chat.splice(2, 0, { is_user: false, is_system: true, name: "System", mes: "欢迎使用酒馆", extra: { type: "welcome" } });
        e.round("<content>最新</content>");
        await e.T.now("t");
        ok(e.calls.length === 1, "被总结插件藏掉的老楼照样算进间隔");
        const u = e.calls[0].user;
        ok(u.indexOf("第1段正文") >= 0 && u.indexOf("楼尾摘要1") >= 0 && u.indexOf("日期：2月1日") >= 0, "正文、楼尾摘要、状态栏都给她看");
        ok(u.indexOf("欢迎使用酒馆") < 0, "酒馆自己插的提示楼不给");
    }

    section("10 楼开过运动会，200 楼又要开");
    {
        const e = quick({ rounds: 100 });
        const sport = row(1, 9, 11, "2020年9月28日", "校运动会，许念替人跑接力拿了第一", "被嘲笑 → 临时顶上 → 全班改观");
        const ask = row(2, 41, 43, "", "陆星河答应陪她去见妈妈", "随口答应 → 没去成", 1);
        seed(e, [sport, ask]);
        for (let i = 0; i < 6; i++) e.round("第" + (e.chat.length + 1) + "段。体育委员说下周要开运动会。");
        const at = e.chat.length - 1;
        e.setScript(() => "【记账】无\n【老路】账1 | 同一件事 | 苗头 | 依据：体育委员说下周要开运动会 | 别再开运动会了，让她去赴那趟一直没去成的约。");
        await e.T.now("t");
        ok(e.calls[0].user.indexOf("账1 | #9–11 | 2020年9月28日") >= 0, "两百楼以前的那一笔就在账上，她看得见");
        const ear = e.ear();
        ok(ear.indexOf("2020年9月28日，第 9–11 楼写过：校运动会，许念替人跑接力拿了第一。") >= 0 && ear.indexOf("临时顶上") < 0, "哪年哪天、第几楼、写过什么，程序照账抄给主模型；上次怎么走的不念给它听", ear);
        ok(ear.indexOf("让她去赴那趟一直没去成的约") >= 0 && ear.indexOf(e.T.frame) >= 0, "后面是换成什么，和固定的那一句");
        ok(ear.length < 150 && ear.indexOf("陪她去见妈妈") < 0, "就这么几句，账上别的事一个字不带", ear.length);
        ok(e.eps[EP].pos === 1 && e.eps[EP].role === 0, "贴在聊天里、系统口吻");
        ok(e.toasts.some(t => /走过了/.test(t)), "递话的时候顺手告诉用户一声");
        // 挂 5 楼自动撤
        e.setScript(() => NONE);
        for (let i = 0; i < 4; i++) { e.round(e.body(e.chat.length + 1)); e.T.restore(); }
        ok(e.ear() !== "", "写到第 4 楼还挂着");
        e.round(e.body(e.chat.length + 1)); e.T.onMessage();
        ok(e.ear() === "", "满 5 楼自己撤下，又不占地方了");
        ok(e.book().ear && e.book().ear.f === at, "记录还在");
        // 同一件事不反复念
        e.setScript(() => "【记账】无\n【老路】账1 | 同一件事 | 苗头 | 依据：灯影晃了一下 | 又说一遍。");
        for (let i = 0; i < 2; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        ok(e.ear() === "" && e.calls[e.calls.length - 1].user.indexOf("让她去赴那趟一直没去成的约") >= 0, "刚提醒过的同一件事不念第二遍；她也看得见自己说过什么");
        e.setScript(() => "【记账】无\n【老路】账1 | 同一件事 | 已经开了 | 依据：灯影晃了一下 | 这次让她当裁判，输的是三班。");
        e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        ok(e.ear().indexOf("这次让她当裁判") >= 0, "从苗头变成真开了，再说一次");
        e.T.button("adr044-book-hush");
        ok(e.ear() === "" && !e.book().ear, "手动撤下");
    }

    section("不该递的不递");
    {
        const e = quick({ rounds: 40 });
        seed(e, [row(1, 9, 11, "9月", "校运动会", "一二三"), row(2, 77, 79, "10月", "搬家", "吵架 → 搬走", 1)]);
        for (let i = 0; i < 6; i++) e.round(e.body(e.chat.length + 1));
        e.setScript(() => "【记账】无\n【老路】账9 | 苗头 | 换一个。");
        await e.T.now("t", true);
        ok(e.ear() === "" && /账上没有/.test(e.T.run.status.text), "指不出账上哪一笔，不递", e.T.run.status.text);
        e.setScript(() => "【记账】续账2 | #81-#89 | 10月 | 搬家搬到一半 | 吵架 → 搬走 → 没带钥匙 | 没完\n【老路】账2 | 已经开了 | 别搬了。");
        for (let i = 0; i < 1; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        const r2 = e.book().rows.find(r => r.n === 2);
        ok(e.ear() === "" && e.book().told.length === 0, "正在演的同一件事不算老路");
        ok(e.book().rows.length === 2 && r2.a === 77 && r2.b >= 81 && r2.t === "搬家搬到一半", "接着演的接着那一笔往下续，不另开一笔", JSON.stringify(r2));
        e.setScript(() => "【记账】\n#93 | 没写 | 吃瓜 | 看热闹 | 完了\n了账2\n【老路】无");
        for (let i = 0; i < 2; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        ok(e.book().rows.find(r => r.n === 2).o === 0, "没完的事了结了，标成完了");
        e.setScript(() => "【记账】无\n【老路】账3 | 苗头 | 又吃瓜。");
        e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        ok(e.ear() === "" && /太近/.test(e.T.run.status.text), "刚过去几楼的事，不算老路", e.T.run.status.text);
        e.setScript(() => "【记账】无\n【老路】账1 | 同一件事 | 读者要的 | 依据：我要再开一次运动会 | 这回写观众席。");
        e.round(e.body(e.chat.length + 1), "我要再开一次运动会");
        await e.T.now("t", true);
        ok(e.ear().indexOf("这回写观众席") >= 0 && e.book().ear.k === "asked", "用户自己点的：不拦，只提醒别照抄");
        e.st().bookEnabled = false; e.T.restore();
        ok(e.ear() === "", "账本一关，耳边立刻空");
    }

    section("删楼、重写、换聊天");
    {
        const e = quick({ rounds: 6 });
        e.setScript(() => "【记账】\n#1-#3 | 1日 | 头一件 | 甲 | 完了\n#7-#9 | 2日 | 第二件 | 乙 | 完了\n【老路】无");
        await e.T.now("t");
        ok(e.book().lastIdx === 9 && e.book().rows.length === 2, "先记到 #9");
        // 再记一眼到 19
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        e.setScript(() => "【记账】\n#13-#15 | 3日 | 第三件 | 丙 | 完了\n【老路】无");
        await e.T.now("t");
        ok(e.book().lastIdx === 19 && e.book().rows.length === 3, "再记到 #19");
        // 删回 #12，从那儿重写
        e.chat.length = 12;
        for (let i = 0; i < 5; i++) e.round("改了主意，第" + (e.chat.length + 1) + "段另起一条路。");
        e.setScript(() => "【记账】\n#13-#15 | 3日 | 换了一件 | 丁 | 完了\n【老路】无");
        await e.T.now("t");
        const st = e.book();
        ok(st.rows.map(r => r.t).join("|") === "头一件|第二件|换了一件", "删掉重写的那几楼，旧账跟着作废，照新的记", st.rows.map(r => r.t).join("|"));
        ok(e.calls[2].user.indexOf("第三件") < 0 && e.calls[2].user.indexOf("改了主意，第13段") >= 0 && e.calls[2].user.indexOf("第11段正文") >= 0, "从还对得上的那一眼之后重新读");
        // 楼尾后来添了东西（生图、剧场）不算这楼变了
        const n0 = e.calls.length;
        e.chat[st.lastIdx].mes += "\n\n<image>一张图</image>";
        e.round(e.body(e.chat.length + 1)); await e.T.now("t");
        ok(e.book().lastIdx === st.lastIdx && e.calls.length === n0, "楼尾添了张图，不当成重写");
        // 换聊天时手上这一趟作废
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        e.setScript(() => "【记账】\n#1 | 1日 | 不该写进别的聊天 | 戊 | 完了\n【老路】账1 | 苗头 | 串门了");
        e.hangNext();
        const p = e.T.now("t");
        await until(() => e.calls.length === n0 + 1);
        e.switchChat("other", {}, [{ is_user: false, name: "别人", mes: "另一把" }]);
        e.release(); await p;
        ok(!e.meta().arrebol_d_book || !e.meta().arrebol_d_book.rows.length, "请求回来时已经换了聊天：不写进新聊天的账");
        ok(e.ear() === "", "也不往新聊天的主模型耳边递");
    }

    section("读着读着那几楼变了 / 请求失败");
    {
        const e = quick({ rounds: 6 });
        e.setScript(() => 500);
        ok(await e.T.now("t") === false && e.book().lastIdx === -1 && /没做成/.test(e.T.run.status.text), "接口报错：账不动，写明没做成", e.T.run.status.text);
        e.setScript(() => "【记账】\n#1 | 1日 | 记上了 | 甲 | 完了\n【老路】无");
        ok(await e.T.now("t") === true && e.book().rows.length === 1, "下一次照常补上");
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        e.hangNext(); const p = e.T.now("t");
        await until(() => e.calls.length === 3);
        e.chat[e.chat.length - 3].mes = "这一楼刚被改写了。";
        e.release(); await p;
        ok(e.book().rows.length === 1 && /作废/.test(e.T.run.status.text), "读的时候那几楼变了，这一眼作废", e.T.run.status.text);
        e.hangNext(); const p2 = e.T.now("t");
        await until(() => e.calls.length === 4);
        e.T.abort(); await p2; e.unhang();
        ok(/打断/.test(e.T.run.status.text) && !e.T.run.busy, "能打断");
    }

    section("老聊天：先记最近几楼，前面的从头补");
    {
        const e = quick({ rounds: 100, settings: { lampSummaryTags: "report" }, body: i => i <= 121 ? "正文" + i + "很长很长。\n<report>摘" + i + "</report>" : "正文" + i + "。" });
        await e.T.now("t");
        const u = e.calls[0].user;
        ok(e.calls.length === 1 && u.indexOf("正文189。") >= 0 && u.indexOf("正文187。") < 0, "头一眼只读最近 5 楼，不一口气读两百楼");
        ok(JSON.stringify(e.book().holes) === "[[0,188]]", "前面没记过的留成一段空", JSON.stringify(e.book().holes));
        const plan = e.T.fillPlan(e.book(), e.chat);
        ok(plan.floors === 94 && plan.calls === 4, "先算好要分几次读", JSON.stringify(plan));
        e.T.fillTap();
        ok(e.calls.length === 1 && /94 楼没记。要分 4 次/.test(e.T.run.status.text), "点第一下只告诉你要花多少，不开始", e.T.run.status.text);
        let k = 0;
        e.setScript((n, sys, usr) => { k++; if (k === 3 || k === 4) return 500; const m = /只把 #(\d+)–#(\d+)/.exec(usr); return "【记账】\n#" + m[1] + "-#" + (Number(m[1]) + 2) + " | 第" + k + "天 | 旧事" + m[1] + " | 走法 | 完了"; });
        e.T.fillTap();
        await until(() => !e.T.run.busy && k >= 4);
        ok(k === 4 && e.book().rows.length === 2 && e.book().holes[0][0] > 60, "中间断了：再试一次还不行就停，前面补的都留着", JSON.stringify([k, e.book().rows.length, e.book().holes]));
        const mid = e.book().holes[0][0], c0 = e.calls[1];
        ok(c0.user.indexOf("楼尾摘要] 摘1") >= 0 && c0.user.indexOf("正文1很长") < 0, "有楼尾摘要的读摘要，省钱");
        ok(c0.sys.indexOf("【老路】没有就写") < 0 && c0.sys.indexOf("【对总结】没有就写") < 0, "补账只要记账那一栏");
        e.T.fillTap(); e.T.fillTap();
        await until(() => !e.T.run.busy && e.book().holes.length === 0);
        const rows = e.book().rows;
        ok(e.calls[5].user.indexOf("只把 #" + mid + "–") >= 0, "接着从断的地方补");
        ok(rows.length === 4 && rows.every((r, i) => !i || rows[i - 1].a <= r.a) && !e.book().holes.length, "补完了，按楼层排好", JSON.stringify(rows.map(r => r.a)));
        ok(e.calls[e.calls.length - 1].user.indexOf("正文") >= 0, "没有摘要的楼读正文");
        ok(e.book().lastIdx === 197, "补旧账不影响往后记到哪儿", e.book().lastIdx);
    }

    section("对总结：三道关");
    {
        const entries = { 0: { comment: "大总结", content: "2月27日，许念感冒了。\n2月28日，学校举办音乐会，三班拿了第二。" }, 1: { comment: "人物设定", content: "2月28日是许念的生日。" }, 2: { comment: "旧总结（停用）", content: "停用的。", disable: true } };
        const e = quick({ rounds: 6, books: { "星河的世界书": entries }, body: i => i === 3 ? "二月二十八，操场上彩旗猎猎，广播里喊着各班检录。运动会开始了。" : "第" + i + "段正文。" });
        const LOOK = "【记账】\n#3 | 2月28日 | 学校开运动会，三班拿了第二 | 检录 → 比赛 → 第二 | 完了\n【老路】无\n【对总结】账1 | 2月28日，学校举办音乐会，三班拿了第二 | 运动会写成了音乐会";
        let judge = "第1处 | 总结错 | 操场上彩旗猎猎，广播里喊着各班检录 | 总结写的是音乐会，原文是运动会";
        e.setScript((n, sys) => sys.indexOf("核对三样东西") >= 0 ? judge : LOOK);
        await e.T.now("t");
        ok(e.calls[0].user.indexOf("举办音乐会") >= 0 && e.calls[0].user.indexOf("许念的生日") < 0 && e.calls[0].user.indexOf("停用的") < 0, "只把名字带「总结」、没停用的条目交给她对");
        ok(e.calls.length === 2 && e.calls[1].user.indexOf("操场上彩旗猎猎") >= 0 && e.calls[1].user.indexOf("举办音乐会") >= 0, "对不上：先翻回那一楼原文再判一次");
        const c = e.book().clash[0];
        ok(c && c.s === "open" && c.e === "大总结" && c.a === 3, "判了总结错、抄得出原文：记下来", JSON.stringify(c));
        const box = () => e.doc.querySelector("#adr044-auto-trigger-popup");
        ok(box() && box().getAttribute("data-kind") === "book" && box().textContent.indexOf("举办音乐会") >= 0 && box().textContent.indexOf("彩旗猎猎") >= 0, "弹窗：总结写的和原文写的摆在一起", box() && box().textContent);
        ok(entries[0].content.indexOf("音乐会") >= 0, "没有你的话，她不碰世界书");
        ok(e.T.button("adr044-book-ack") && !box() && e.book().clash[0].s === "seen", "点「知道了」才走");
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.calls.length === 3 && !box(), "同一处只弹一次");
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        e.setScript(() => NONE + "\n【对总结】无");
        await e.T.now("t");
        ok(e.calls[3].user.indexOf("举办音乐会") < 0, "对过的、没再动的总结不再交给她，不白花钱");
        entries[0].content = "2月27日，许念感冒了。\n2月28日，学校开运动会，三班拿了第二。";
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.book().clash[0].s === "done" && e.calls[4].user.indexOf("学校开运动会，三班拿了第二。") >= 0, "用户改好了：自己消掉，改过的那句重新对一遍");
    }
    {
        const mk = (claim, judge, by) => {
            const e = quick({ rounds: 6, books: { "星河的世界书": [{ comment: "剧情总结", content: "2月28日，学校举办音乐会。" }] }, body: i => i === 3 ? "操场上彩旗猎猎，运动会开始了，陆星河扔铅球。" : "第" + i + "段正文。" });
            seed(e, [Object.assign(row(1, 3, 3, "2月28日", "学校开了一场拔河赛", "热闹"), { by: by || "her" })], { sum: { seen: {}, to: -1, init: true } });
            e.setScript((n, sys) => sys.indexOf("核对三样东西") >= 0 ? judge : NONE + "\n【对总结】" + claim);
            return e;
        };
        let e = mk("账1 | 2月28日，学校开了烟火大会 | 编的", "第1处 | 总结错 | 彩旗猎猎 | x");
        await e.T.now("t", true);
        ok(e.calls.length === 1 && !e.book().clash.length, "总结里根本没有那句话：不问第二遍，不弹");
        e = mk("账1 | 2月28日，学校举办音乐会 | 不一样", "第1处 | 总结错 | 台上的钢琴响了起来 | 原文没有这句");
        await e.T.now("t", true);
        ok(e.calls.length === 2 && !e.doc.querySelector("#adr044-auto-trigger-popup") && e.book().clash[0].s === "done", "抄不出原文作证：不弹");
        e = mk("账1 | 2月28日，学校举办音乐会 | 不一样", "第1处 | 没矛盾");
        await e.T.now("t", true);
        ok(!e.doc.querySelector("#adr044-auto-trigger-popup"), "判了没矛盾：不弹");
        e = mk("账1 | 2月28日，学校举办音乐会 | 不一样", "第1处 | 账本错 | 运动会开始了，陆星河扔铅球 | 没写 | 学校开运动会，陆星河扔铅球");
        await e.T.now("t", true);
        ok(e.book().rows[0].t === "学校开运动会，陆星河扔铅球" && e.book().rows[0].d === "" && !e.doc.querySelector("#adr044-auto-trigger-popup"), "是账记错了：自己改过来，不打扰用户", JSON.stringify(e.book().rows[0]));
        e = mk("账1 | 2月28日，学校举办音乐会 | 不一样", "第1处 | 账本错 | 运动会开始了，陆星河扔铅球 | 没写 | 学校开运动会，陆星河扔铅球", "hand");
        await e.T.now("t", true);
        ok(e.book().rows[0].t === "学校开了一场拔河赛", "用户亲手改过的那一笔，她不动");
        e = mk("账1 | 2月28日，学校举办音乐会 | 不一样", "x"); e.st().bookSumCheck = false;
        await e.T.now("t", true);
        ok(e.calls[0].user.indexOf("举办音乐会") < 0 && e.calls.length === 1, "「对总结」关掉就不读世界书");
    }
    {
        const e = quick({ rounds: 3, noWorldApi: true, ownBook: { name: "自带书", entries: [{ comment: "总结", content: "自带的总结。", enabled: true }] } });
        const s = await e.T.summary();
        ok(s.entries.length === 1 && s.books[0] === "自带书", "老酒馆读不到世界书文件：退回角色卡自带的那份");
        const f = quick({ rounds: 3, books: { "星河的世界书": [{ comment: "剧情层", content: "甲" }, { comment: "人物", content: "乙" }] } });
        await f.T.summary();
        ok(/没有名字带/.test(f.T.run.sumNote) && f.T.run.sumNote.indexOf("剧情层、人物") >= 0, "认不到就把条目名字列出来，好照着填", f.T.run.sumNote);
        f.st().bookSumNames = "剧情层";
        ok((await f.T.summary()).entries.length === 1, "填上名字就认得");
        const g = quick({ rounds: 3, world: "", meta: { world_info: "这把聊天的书" }, books: { "这把聊天的书": [{ comment: "小总结", content: "丙" }] } });
        ok((await g.T.summary()).entries.length === 1, "绑在聊天上的世界书也认");
    }
    {
        // 老聊天第一眼：前面都没记过，老总结先放着；补完账整份对
        const e = quick({ rounds: 40, books: { "星河的世界书": [{ comment: "总结", content: "9月28日，学校开游园会。" }] }, body: i => i === 9 ? "九月二十八，校运动会，许念跑接力。" : "第" + i + "段。" });
        await e.T.now("t");
        ok(e.calls[0].user.indexOf("游园会") < 0, "前面没记过的时候，老总结先不交给她");
        for (let i = 0; i < 5; i++) e.round("第" + (e.chat.length + 1) + "段。");
        await e.T.now("t");
        ok(e.calls[1].user.indexOf("游园会") < 0, "往后也不反复带着它");
        e.setScript((n, sys, usr) => sys.indexOf("核对三样东西") >= 0 ? "第1处 | 总结错 | 校运动会，许念跑接力 | 写成了游园会"
            : (usr.indexOf("这一趟是补旧账") >= 0 ? (usr.indexOf("#0–") >= 0 ? "【记账】\n#9 | 9月28日 | 校运动会，许念跑接力 | 上场 → 赢 | 完了" : "【记账】无") : "【对总结】账" + e.book().rows[0].n + " | 9月28日，学校开游园会 | 运动会写成游园会"));
        e.T.fillTap(); e.T.fillTap();
        await until(() => !e.T.run.busy && e.book().clash.length);
        ok(e.book().clash[0].s === "open" && !!e.doc.querySelector("#adr044-auto-trigger-popup"), "补完账，整份总结对一遍，错的照样弹");
    }

    section("让霞改总结（v1.64.0）");
    {
        const BOOK = "星河的世界书";
        const SUM = "# 前情\n- 2026年9月，满星订婚。而满阳之妹星星将嫁入陆家（星河）后子嗣姓陆；满阳点头。\n- 2月28日，学校举办音乐会，三班拿了第二。许念很高兴。";
        const clash = (k, n, q2, src, why, s) => ({ k, n, a: 3, b: 3, e: "大总结", q: q2, src, why, s: s || "open" });
        const C1 = () => clash("1:a", 1, "而满阳之妹星星将嫁入陆家（星河）后子嗣姓陆", "贺令妹今日新婚之喜", "总结写将嫁入，原文已经办完婚礼");
        const C2 = () => clash("2:b", 2, "学校举办音乐会", "操场上彩旗猎猎", "总结写的是音乐会，原文是运动会");
        const mk = (list, opts) => {
            const e = quick(Object.assign({ rounds: 6, writable: true, books: { [BOOK]: [{ comment: "人物设定", content: "满星是满阳的妹妹。" }, { comment: "大总结", content: SUM }] } }, opts || {}));
            seed(e, [row(1, 3, 3, "10月6日", "满星和陆星河大婚", "接亲 → 礼成"), row(2, 5, 5, "2月28日", "学校开运动会，三班第二", "检录 → 第二")], { clash: list });
            e.box = () => e.doc.querySelector("#adr044-auto-trigger-popup");
            e.b = id => e.doc.querySelector("#adr044-auto-trigger-popup #" + id);
            e.sum = () => e.world.text(BOOK, 1);
            e.press = async id => { e.T.button(id); await until(() => !e.T.run.fix.keys.length); };
            e.T.popup();
            return e;
        };
        let e = mk([C1(), C2()]);
        ok(e.b("adr044-book-pfix").textContent === "让霞改" && e.b("adr044-book-ack").textContent === "我自己改（还有 1 处）", "弹窗两枚：让霞改、我自己改", e.box().textContent);
        ok(e.calls.length === 0 && e.saves.length === 0, "没点之前她不碰世界书");
        e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆");
        const h = e.hangNext();
        e.T.button("adr044-book-pfix"); await until(() => h.resolve);
        ok(e.b("adr044-book-pfix").disabled && e.b("adr044-book-pfix").textContent === "在改…", "点了：按钮变成「在改…」，不能连点");
        e.T.button("adr044-book-pfix"); e.release(); await until(() => !e.T.run.fix.keys.length);
        ok(e.calls.length === 1, "只调用一次", String(e.calls.length));
        ok(e.sum() === SUM.replace("将嫁入陆家", "已嫁入陆家"), "只换了那一句，别的一个字没动", e.sum());
        ok(e.disk[BOOK].entries[1].content === e.sum() && e.saves.length === 1 && e.saves[0].now === true && e.world.editor[0] === BOOK, "马上存进世界书，世界书编辑页跟着刷新");
        ok(e.disk[BOOK].entries[0].content === "满星是满阳的妹妹。", "别的条目没碰");
        const u0 = e.calls[0].user;
        ok(u0.indexOf("要改的这句：而满阳之妹星星将嫁入陆家（星河）后子嗣姓陆；") >= 0 && u0.indexOf("贺令妹今日新婚之喜") >= 0 && u0.indexOf("10月6日 | 满星和陆星河大婚") >= 0 && u0.length < 900, "交给她的只有那一句、前后文、原文作证、账上那笔，很短", u0.length + " " + u0);
        ok(e.box().textContent.indexOf("改好了") >= 0 && e.box().textContent.indexOf("将嫁入") >= 0 && e.box().textContent.indexOf("已嫁入") >= 0 && !!e.b("adr044-book-pundo"), "弹窗里摆出原来和现在，能改回去", e.box().textContent);
        await e.press("adr044-book-pundo");
        ok(e.sum() === SUM && e.disk[BOOK].entries[1].content === SUM && e.calls.length === 1, "改回去：和原来一字不差，不花钱");
        ok(e.book().clash[0].s === "seen" && e.box().textContent.indexOf("举办音乐会") >= 0, "改回去的留在账本页里，弹窗轮到下一处", JSON.stringify(e.book().clash));
        e.setScript(() => "第1处：2月28日，学校开运动会，三班拿了第二");
        await e.press("adr044-book-pfix");
        ok(e.sum().indexOf("- 2月28日，学校开运动会，三班拿了第二。许念很高兴。") > 0, "行首的「- 」和句号她抄丢了也不会丢", e.sum());
        e.T.button("adr044-book-ack");
        ok(!e.box() && e.book().clash[1].s === "done", "点「好」收起来");

        // 一起改
        e = mk([C1(), C2()]);
        e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；\n第2处 | 2月28日，学校开运动会，三班拿了第二。");
        await e.press("adr044-book-fix-all");
        ok(e.calls.length === 1 && e.saves.length === 1 && e.sum() === SUM.replace("将嫁入陆家", "已嫁入陆家").replace("举办音乐会", "开运动会"), "两处一起改：一次调用，存一次", e.sum());
        ok(e.book().clash.every(c => c.s === "fixed") && !e.box(), "都改好了，弹窗收起");
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        e.setScript(() => NONE + "\n【对总结】无");
        await e.T.now("t");
        ok(e.book().clash.every(c => c.s === "fixed"), "再看一眼，改好的还留着能改回去");
        e.world.set(BOOK, 1, SUM.replace("举办音乐会", "开了运动会"));   // 总结插件拿自己那份盖了回去；第二处是用户又动过
        for (let i = 0; i < 5; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t");
        ok(e.book().clash[0].s === "open" && e.book().clash[1].s === "done", "写错的那句又被盖回来：再弹一次；自己又改过的：收起", JSON.stringify(e.book().clash));

        // 她交回来的不能用
        const bad = async (said, name) => {
            const x = mk([C1()]); x.setScript(() => said);
            await x.press("adr044-book-pfix");
            ok(x.sum() === SUM && x.saves.length === 0 && x.book().clash[0].s === "open" && x.box().textContent.indexOf("总结没动") >= 0, name, x.box().textContent);
            return x;
        };
        e = await bad("第1处 | 不改", "她说不改：不动，弹窗里说一声");
        e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；");
        await e.press("adr044-book-pfix");
        ok(e.sum().indexOf("已嫁入") > 0, "再点一次，改成了");
        await bad("好的，我来帮你改。", "没按格式写：不动");
        await bad("第1处 | " + "满星嫁进了陆家，婚礼办得热闹。".repeat(12), "一句话改出一大段：不收");
        await bad("第1处 | 而满阳之妹星星将嫁入陆家（星河）后子嗣姓陆。", "写错的字原封不动：不收");

        // 酒馆没存进去
        e = mk([C1()]); e.world.drop = true;
        e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；");
        await e.press("adr044-book-pfix");
        ok(e.sum() === SUM && e.book().clash[0].s === "open" && /没存进去/.test(e.box().textContent), "酒馆没存进去也不吭声：自己读盘发现了，内存退回原样，如实说", e.box().textContent);
        // API 坏了
        e = mk([C1()]); e.setScript(() => 500);
        await e.press("adr044-book-pfix");
        ok(e.sum() === SUM && e.saves.length === 0 && /没做成/.test(e.box().textContent) && !e.b("adr044-book-pfix").disabled, "调用失败：世界书没动，还能再点", e.box().textContent);
        // 改的时候总结被别人动了
        e = mk([C1()]); e.setScript(() => { e.world.set(BOOK, 1, "整份重写过了。"); return "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；"; });
        await e.press("adr044-book-pfix");
        ok(e.sum() === "整份重写过了。" && e.saves.length === 0, "她在改的工夫总结被重写了：不拿旧的盖上去");
        // 换了聊天
        e = mk([C1()]); e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；");
        const hh = e.hangNext(); e.T.button("adr044-book-pfix"); await until(() => hh.resolve);
        e.switchChat("别的聊天", {}); e.release(); await until(() => !e.T.run.fix.keys.length);
        ok(e.sum() === SUM && e.book().clash.length === 0 && !e.box(), "改到一半换了聊天：作废，不写进别的聊天");
        // 从角色卡导进来的书带着底稿
        e = mk([C1()], { originalData: true }); e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；");
        await e.press("adr044-book-pfix");
        ok(e.disk[BOOK].originalData.entries[1].content === e.sum() && e.sum().indexOf("已嫁入") > 0, "带底稿的书，底稿一起改");
        // 酒馆太老、不给写
        e = quick({ rounds: 6, books: { [BOOK]: [{ comment: "大总结", content: SUM }] } });
        seed(e, [row(1, 3, 3, "", "大婚", "")], { clash: [C1()] }); e.T.popup();
        ok(e.doc.querySelector("#adr044-book-ack").textContent === "知道了" && !e.doc.querySelector("#adr044-book-pfix"), "酒馆不给写世界书：没有「让霞改」，照旧自己改");

        // v1.64.2 一条总结里有两句一模一样的
        const tw = (text, list) => {
            const x = quick({ rounds: 6, writable: true, books: { [BOOK]: [{ comment: "人物设定", content: "x" }, { comment: "大总结", content: text }] } });
            seed(x, [row(1, 3, 3, "10月6日", "满星和陆星河大婚", ""), row(2, 5, 5, "2月28日", "学校开运动会", "")], { clash: list });
            x.sum = () => x.world.text(BOOK, 1); x.note = () => x.T.run.status.text;
            x.box = () => x.doc.querySelector("#adr044-auto-trigger-popup");
            x.press = async id => { x.T.button(id); await until(() => !x.T.run.fix.keys.length); };
            x.look = async () => { for (let i = 0; i < 5; i++) x.round(x.body(x.chat.length + 1)); x.setScript(() => NONE + "\n【对总结】无"); await x.T.now("t"); };
            x.setScript(() => "第1处 | 满星已嫁入陆家。");
            return x;
        };
        const W1 = (k, s) => clash(k || "1:a", 1, "满星将嫁入陆家", "贺令妹今日新婚之喜", "已经办完婚礼", s);
        const TWIN = "- 十月，满星已嫁入陆家。满星已嫁入陆家。后来办了回门宴。\n- 到了冬天。满星将嫁入陆家。两家又摆酒。";
        e = tw(TWIN, [W1()]);
        await e.press("adr044-book-fix-1_a");
        ok(e.sum() === TWIN.replace("将嫁入", "已嫁入"), "前面本来就有一句一样的：改的是写错的那句", e.sum());
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === TWIN && e.disk[BOOK].entries[1].content === TWIN, "改回去：退的是她改过的那句，不是前面本来就对的那句", e.sum());

        e = tw(TWIN, [W1()]);
        await e.press("adr044-book-fix-1_a");
        e.world.set(BOOK, 1, e.sum() + "\n- 开春。满星已嫁入陆家。满星回门。");   // 总结插件往后面添
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === TWIN + "\n- 开春。满星已嫁入陆家。满星回门。", "改完以后总结往后又添了几句：照样退得准", e.sum());

        e = tw("冬天。满星将嫁入陆家。摆酒。", [W1()]);
        await e.press("adr044-book-fix-1_a");
        e.world.set(BOOK, 1, "【第二卷】\n入冬了。满星已嫁入陆家。两家摆酒。");
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === "【第二卷】\n入冬了。满星将嫁入陆家。两家摆酒。", "前后都改过，但从头到尾只有这一句：能退", e.sum());

        e = tw(TWIN, [W1()]);
        await e.press("adr044-book-fix-1_a");
        const gone = "- 十月，满星已嫁入陆家。满星已嫁入陆家。后来办了回门宴。\n- 到了冬天，两家人吃了顿饭。";
        e.world.set(BOOK, 1, gone);
        const s0 = e.saves.length;
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === gone && e.saves.length === s0 && /没做成/.test(e.note()) && e.book().clash[0].s === "fixed", "她改过的那句已经被重写了，只剩本来就对的：不动，不说成功", e.note() + e.sum());

        const PARA = "那一年两家来往得很勤，年节都在一处过，长辈们也都看在眼里，谁也没有多说什么，只等着日子往下走，孩子们自己拿主意，不必旁人替他们着急。";
        const SAME = PARA + "满星已嫁入陆家。" + PARA;
        e = tw(SAME + "\n" + PARA + "满星将嫁入陆家。" + PARA, [W1()]);
        await e.press("adr044-book-fix-1_a");
        const both = SAME + "\n" + SAME;
        ok(e.sum() === both, "（两段一模一样）");
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === SAME + "\n" + PARA + "满星将嫁入陆家。" + PARA, "前后文也一样，但总结没再动过：按记下的位置退，退得准");
        e.T.button("adr044-book-fix-1_a"); await until(() => !e.T.run.fix.keys.length);
        e.world.set(BOOK, 1, "新开头。\n" + both);
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === "新开头。\n" + SAME + "\n" + PARA + "满星将嫁入陆家。" + PARA, "只在头上添了字：原来那份原封不动还在，退得准", e.sum().slice(0, 40));
        e.T.button("adr044-book-fix-1_a"); await until(() => !e.T.run.fix.keys.length);
        const mid = e.sum().replace("那一年", "那几年"), s1 = e.saves.length;
        e.world.set(BOOK, 1, mid);
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === mid && e.saves.length === s1 && e.book().clash[0].s === "fixed" && /没做成/.test(e.note()) && /一模一样/.test(e.note()), "有几句一样的、中间又动过，说不准是哪句：不猜，不动，如实说", e.note());

        // 写错的那句出现了两回
        const TWICE = "秋天。满星将嫁入陆家。下聘。\n冬天。满星将嫁入陆家。备宴。";
        e = tw(TWICE, [W1()]);
        await e.press("adr044-book-pfix");
        ok(e.sum() === "秋天。满星已嫁入陆家。下聘。\n冬天。满星将嫁入陆家。备宴。" && e.book().clash.length === 2 && e.book().clash[1].s === "open", "同一句错写了两回：改了一句，另一句不会被当成没事，接着告诉你", JSON.stringify(e.book().clash.map(c => [c.k, c.s])));
        e.T.button("adr044-book-ack");
        await e.press("adr044-book-pfix");
        ok(e.sum() === TWICE.replace(/将嫁入/g, "已嫁入") && e.book().clash.filter(c => c.s === "fixed").length === 1, "第二句也改好了", e.sum());
        e = tw(TWICE, [W1()]);
        await e.press("adr044-book-pfix"); await e.press("adr044-book-fix-all");
        const ks = e.book().clash.map(c => c.k.replace(/[^\w]/g, "_"));
        ok(e.book().clash.every(c => c.s === "fixed") && e.book().clash.length === 2, "两句都改了，各记各的");
        await e.press("adr044-book-undo-" + ks[1]);
        ok(e.sum() === "秋天。满星已嫁入陆家。下聘。\n冬天。满星将嫁入陆家。备宴。" && e.book().clash[0].s === "fixed" && e.book().clash[1].s === "seen", "退第二句：只退第二句，第一句还记着是改好的", e.sum());
        await e.press("adr044-book-undo-" + ks[0]);
        ok(e.sum() === TWICE, "再退第一句：回到原样");

        // 一条里先后改了两处不同的，倒着退、顺着退都准
        for (const order of [["1_a", "2_b"], ["2_b", "1_a"]]) {
            e = tw(SUM, [C1(), C2()]);
            e.setScript(() => "第1处 | 2月28日，学校开了一整天的春季运动会，三班拿了第二。"); await e.press("adr044-book-fix-2_b");
            e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；"); await e.press("adr044-book-fix-1_a");
            for (const k of order) await e.press("adr044-book-undo-" + k);
            ok(e.sum() === SUM, "先后改两处，按 " + order.join("、") + " 的顺序退：一字不差", e.sum());
        }

        // 1.64.0 / 1.64.1 改的，没记位置
        const old = t => Object.assign(W1("1:a", "fixed"), { w: BOOK, u: "1", o: "满星将嫁入陆家。", z: "满星已嫁入陆家。" });
        e = tw(TWIN.replace("将嫁入", "已嫁入"), [old()]);
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === TWIN.replace("将嫁入", "已嫁入") && /一模一样/.test(e.note()), "旧版本改的、又有两句一样的：不猜", e.note());
        e = tw("冬天。满星已嫁入陆家。摆酒。", [old()]);
        await e.press("adr044-book-undo-1_a");
        ok(e.sum() === "冬天。满星将嫁入陆家。摆酒。", "旧版本改的、只有一句：照样能退");

        // 总结插件把错的盖了回来，前面那句一样的还在
        e = tw(TWIN, [W1()]);
        await e.press("adr044-book-fix-1_a"); await e.look();
        ok(e.book().clash[0].s === "fixed", "再看一眼：改好的还记着");
        e.world.set(BOOK, 1, TWIN); await e.look();
        ok(e.book().clash[0].s === "open", "错的又被盖回来：不会因为前面有句一样的就漏掉", JSON.stringify(e.book().clash));

        // 整句怎么凑
        const cut = (raw, q2) => { const p = e.T.find(raw, q2), z = p && e.T.sentence(raw, p[0], p[1]); return z && raw.slice(z[0], z[1]); };
        ok(cut("甲。他说：「二月二十八，音乐会。」乙。", "二月二十八音乐会") === "他说：「二月二十八，音乐会。」", "标点对不上也找得到；收尾的引号带上", cut("甲。他说：「二月二十八，音乐会。」乙。", "二月二十八音乐会"));
        const long = "一二三四，".repeat(80) + "学校开音乐会，" + "五六七八，".repeat(80);
        ok(cut(long, "学校开音乐会") === "学校开音乐会", "一大段没有句号：在逗号那儿停，不整段交出去", cut(long, "学校开音乐会"));
        ok(cut("没有这句。", "学校开音乐会") == null, "找不到就是找不到");

        // 面板里真的点一遍
        e = build({ rounds: 6, writable: true, books: { [BOOK]: [{ comment: "大总结", content: SUM }] } });
        seed(e, [row(1, 3, 3, "10月6日", "大婚", ""), row(2, 5, 5, "2月28日", "运动会", "")], { clash: [Object.assign(C1(), { s: "seen" }), Object.assign(C2(), { s: "seen" })] });
        await boot(e);
        const P = s => e.doc.querySelector("#adr048-popup-body " + s);
        ok(P("#adr044-book-fix-1_a") && P("#adr044-book-drop-1_a") && P("#adr044-book-fix-all").textContent === "2 处一起改（1 次调用）", "面板里每处都有「让霞改」「不用管这处」，两处以上能一起改");
        ok(e.text("adr044-book-ear") === "现在没有老路要提醒主模型。", "「没在跟主模型说话」换了说法，不和「一直带着」打架");
        e.setScript(() => "第1处 | 而满阳之妹星星已嫁入陆家（星河）后子嗣姓陆；");
        click(e.win, P("#adr044-book-fix-1_a"));
        await until(() => P("#adr044-book-undo-1_a"));
        ok(e.world.text(BOOK, 0).indexOf("已嫁入") > 0 && P("#adr044-book-clash").textContent.indexOf("总结改好了 1 处") >= 0 && P("#adr044-book-clash").textContent.indexOf("总结写错了 1 处") >= 0, "点「让霞改」：改好的挪到下面，原来和现在都摆着", P("#adr044-book-clash").textContent);
        ok(!e.doc.querySelector("#adr044-auto-trigger-popup"), "在面板里改的不另外弹窗");
        click(e.win, P("#adr044-book-undo-1_a"));
        await until(() => P("#adr044-book-fix-1_a"));
        ok(e.world.text(BOOK, 0) === SUM, "面板里也能改回去");
    }

    section("招数：用过几回，程序从账上数（v1.65.0）");
    {
        const M = "手里攥着铁证 → 最后关头亮出翻盘", M2 = "押上自己的东西 → 换来喘息的时间";
        const mv = (n, a, b, t, h, m, o) => Object.assign(row(n, a, b, "", t, h, o), m ? { m } : {});
        const Q = "灯影晃了一下";
        const next = (e, k) => { for (let i = 0; i < (k || 5); i++) e.round(e.body(e.chat.length + 1)); };
        const see = async (e, log, road, more) => { e.setScript(() => "【记账】" + (log ? "\n" + log : "无") + "\n【老路】" + (road || "无") + (more ? "\n" + more : "")); await e.T.now("t", true); return e.ear(); };
        const uses = (e, m) => e.T.uses(e.book(), e.T.moveKey(m || M)).length;
        const by = (e, n) => e.book().rows.find(r => r.n === n) || {};
        const said = e => e.T.run.status.text;

        // 认招：三桩难处不同的事，同一招
        let e = quick({ rounds: 30 });
        seed(e, [mv(1, 3, 5, "满阳被诬陷泄密", "被诬陷 → 放出监控 → 洗清", M)]);
        next(e);
        await see(e, "#61-#63 | 没写 | 公司被恶意收购 | 股权告急 → 掏出早签好的合同 → 收购作废 | 招数：同账1 | 完了 | 外事");
        ok(by(e, 2).m === M && by(e, 2).h === "股权告急 → 掏出早签好的合同 → 收购作废" && uses(e) === 2, "难处不一样、招是一招：写「同账1」就归到一起，用过 2 回", JSON.stringify(by(e, 2)));
        ok(e.calls[0].user.indexOf("放出监控 → 洗清 | 招数：" + M + " | 完了") > 0, "账上带着招数给她看");
        next(e); await see(e, "");
        next(e);
        await see(e, "#81-#83 | 没写 | 沈家争遗产 | 被赶出门 → 亮出另一份遗嘱 → 拿回老宅 | 招数：「手里攥着铁证->最后关头亮出翻盘」 | 完了 | 外事");
        ok(uses(e) === 3 && e.T.moves(e.book()).length === 1, "箭头、引号写法不同，还是同一招");
        next(e);
        await see(e, "");
        ok(e.calls[e.calls.length - 1].user.indexOf("「" + M + "」3 回：账1、账2、账3，最近一回 #81") > 0, "次数由程序数好了给她看");
        next(e);
        await see(e, ["#101-#102 | 没写 | 两家谈判 | 僵持 → 谈成 | 招数：谈判成功 | 完了 | 外事", "#103-#104 | 没写 | 许念救人 | 落水 → 救起 | 招数：反击 | 完了 | 外事", "#105-#106 | 没写 | 满阳换了新办公室 | 搬过去 | 招数：同账99 | 完了 | 外事",
            "#107-#108 | 没写 | 两人和解 | 冷着 → 说开 | 招数：先吃醋闹翻 → 再主动和好 | 完了 | 外事"].join("\n"));
        ok([4, 5, 6, 7].every(n => by(e, n).t && !by(e, n).m) && e.T.moves(e.book()).length === 1, "太粗的（反击、谈判成功）、指错编号的、碰了感情的，都不收，空着", JSON.stringify(e.book().rows.map(r => r.m)));

        // 感情的账没有这一格
        e = quick({ rounds: 60 });
        seed(e, [Object.assign(mv(1, 3, 5, "他又去见了那个人", "瞒着 → 被撞见", M), { e: 1 }), mv(2, 21, 23, "两人分手", "吵架 → 分手", M), mv(3, 41, 43, "公司被收购", "告急 → 掏合同", M)]);
        ok(uses(e) === 1 && e.T.ledger(e.book().rows).split(M).length === 2, "感情的账就算硬塞了招数也不数、不给她看");
        e.T.button("adr044-book-row-love-3");
        ok(uses(e) === 0, "你把一笔改判成感情，次数跟着少");
        e.T.button("adr044-book-row-love-3");
        ok(uses(e) === 1, "改回来，次数也回来");

        // 同一场事只数一回
        e = quick({ rounds: 40 });
        seed(e, [mv(1, 3, 5, "满阳被诬陷", "被诬陷 → 放监控", M), mv(2, 71, 73, "公司被收购", "股权告急 → 四处找证据", "", 1)]);
        for (let i = 0; i < 4; i++) { next(e); const at = e.chat.length - 6; await see(e, "续账2 | #" + (at - 2) + "-#" + at + " | 没写 | 公司被收购 | 股权告急 → 掏出早签好的合同 → 对方退了" + i + "步 | 招数：同账1 | 没完 | 外事"); }
        ok(e.book().rows.length === 2 && uses(e) === 2, "一场事续了四次账，只数一回", uses(e));
        e.T.saveState(Object.assign(e.book(), { rows: e.book().rows.concat([mv(9, by(e, 2).b + 4, by(e, 2).b + 6, "收购案开庭", "对质 → 亮合同", M)]) }));
        ok(uses(e) === 2, "她手滑另开了一笔，挨着的也只数一回");

        // 猜的不算用过
        e = quick({ rounds: 60 });
        seed(e, [mv(1, 3, 5, "满阳被诬陷", "被诬陷 → 放监控", M), mv(2, 41, 43, "公司被收购", "告急 → 掏合同", M)]);
        next(e);
        let ear = await see(e, "#121-#127 | 没写 | 公示会上又被质疑造假 | 当众被质疑 | 招数：同账1 | 没完 | 外事", "账1 | 同一招 | 苗头 | 依据：" + Q + " | 名单已公示，看看谁握有转让权。");
        ok(ear.indexOf("「" + M + "」这一手前面用过 2 回，最近是第 41 楼。\n名单已公示，看看谁握有转让权。") >= 0, "用过两回的招，难处一冒头就能提醒", ear);
        ok(!by(e, 3).m && uses(e) === 2, "她一边说只是苗头、一边把这招记上：那是猜的，拿掉，还是 2 回", JSON.stringify(by(e, 3)));
        ok(ear.length < 110 && ear.indexOf("放监控") < 0 && ear.indexOf("诬陷") < 0, "主模型看见的就这么几句，上次怎么走的一个字没有", ear.length);
        next(e);
        await see(e, "续账3 | #131-#137 | 没写 | 公示会上被质疑造假，满阳让出名额换来联合评审 | 当众被质疑 → 满阳让出一半名额 → 评审重来 | 招数：" + M2 + " | 完了 | 外事");
        ok(uses(e) === 2 && uses(e, M2) === 1, "提醒以后主模型换了走法：老招还是 2 回，新招记 1 回");
        ok(e.calls[e.calls.length - 1].user.indexOf("只是提醒过，不等于发生过") > 0, "给她看递过的话时也写明了");
        e.T.saveState(Object.assign(e.book(), { rows: e.book().rows.concat([mv(8, 139, 141, "码头扣货", "被扣 → 等证据", M, 1)]) }));
        next(e);
        await see(e, "续账8 | #143-#147 | 没写 | 码头扣货 | 被扣 → 交罚款放行 | 招数：没用成 | 完了 | 外事");
        ok(!by(e, 8).m && uses(e) === 2, "记早了的，后来没用成，也减回来", JSON.stringify(by(e, 8)));

        // 次数只降低门槛
        const pair = async (rows, road) => { e = quick({ rounds: 60 }); seed(e, rows); next(e); return see(e, "", road); };
        const A = mv(1, 3, 5, "满阳被诬陷", "被诬陷 → 放监控", M), B = mv(2, 41, 43, "公司被收购", "告急 → 掏合同", M);
        ok(await pair([A], "账1 | 同一招 | 苗头 | 依据：" + Q + " | 换一步。") === "" && /才用过一回/.test(said(e)), "只用过一回：苗头先不说", said(e));
        ok((await pair([A], "账1 | 同一招 | 已经开了 | 依据：" + Q + " | 换一步。")).indexOf("「" + M + "」这一手第 3 楼用过。") >= 0, "只用过一回，但那一手真露头了：说", e.ear());
        ok(await pair([A, B], "账1 | 同一招 | 苗头 | 换一步。") === "" && /抄不出/.test(said(e)), "用过再多回，没有原话作证也不说", said(e));
        ok(await pair([A, B], "账1 | 同一招 | 苗头 | 依据：满阳当众掏出了遗嘱 | 换一步。") === "" && /抄不出/.test(said(e)), "原话是编的，不说", said(e));
        ok(await pair([A, B], "账1 | 同一招 | 苗头 | 依据：「灯影晃了一下……没有说话」 | 换一步。") !== "", "标点、省略号有出入照样认");
        ok(await pair([A, mv(2, 107, 111, "公示会被质疑", "被质疑", M, 1)], "账1 | 同一招 | 苗头 | 依据：" + Q + " | 换一步。") === "" && /才用过一回/.test(said(e)), "正在演的这场不算进「前面用过几回」", said(e));
        ok((await pair([A, B], "账1 | 同一招 | 已经开了 | 依据：" + Q + " | 让她原谅他。")).indexOf(e.T.plainSay.move) > 0, "她的话碰了感情，换成只说破局的固定说法");

        // 冷却按招认，不按编号认
        e = quick({ rounds: 60 });
        seed(e, [A, B, mv(3, 61, 63, "音乐厅断了资金", "断粮 → 押股权", M2), mv(4, 81, 83, "剧团撤场", "撤场 → 押房子", M2)]);
        next(e);
        await see(e, "", "账1 | 同一招 | 苗头 | 依据：" + Q + " | 看看谁握有转让权。");
        await see(e, "", "账2 | 同一招 | 苗头 | 依据：" + Q + " | 又说一遍。");
        ok(e.book().told.length === 1 && /刚提醒过/.test(said(e)), "同一招换一笔旧账来说，也算念过了", said(e));
        await see(e, "", "账3 | 同一招 | 苗头 | 依据：" + Q + " | 换个人出面。");
        ok(e.book().told.length === 1 && /还挂着/.test(said(e)), "上一句还挂着，不插第二句", said(e));
        ok((await see(e, "", "账2 | 同一招 | 已经开了 | 依据：" + Q + " | 证据先落到别人手里。")).indexOf("证据先落到别人手里") > 0, "从苗头变成真开了，可以再说一次");

        // 撤下：这一招 300 楼
        const at = e.chat.length - 1;
        e.T.button("adr044-book-hush");
        ok(e.ear() === "" && said(e).indexOf("这一招到 #" + (at + 300) + " 之前不再提，别的照常看着") > 0, "撤下的时候说清楚管多久", said(e));
        ok((await see(e, "", "账3 | 同一招 | 苗头 | 依据：" + Q + " | 换个人出面。")).indexOf("换个人出面") > 0, "别的招马上就能提，不受影响", said(e));
        ok(e.calls[e.calls.length - 1].user.indexOf("【读者撤下过的 · 这几样先别报】\n· 「" + M + "」") > 0, "也告诉她哪一招先别报，免得占了名额");
        next(e, 70); await see(e, "");
        await see(e, "", "账1 | 同一招 | 已经开了 | 依据：" + Q + " | 换一步。");
        ok(e.ear() === "" && /你撤下过，#/.test(said(e)), "过了 140 楼，换个编号、真开了，都不提", said(e));
        next(e, 85); await see(e, "");
        ok((await see(e, "", "账1 | 同一招 | 已经开了 | 依据：" + Q + " | 换一步。")).indexOf("换一步") > 0, "满 300 楼又会提：不当成你永远爱看", said(e));
        const keep = JSON.parse(JSON.stringify(e.meta())); e.T.button("adr044-book-hush");
        e.switchChat("other", {}, []); ok(e.book().mute.length === 0, "换一把聊天，互不相干");

        // 续账不把起因和转机盖没了
        const J = e.T.howJoin, W = "资格遭质疑 → 请公证处开封标书 → 质疑者离席";
        ok(J(W, "质疑者离席") === W, "只抄了旧句的最后一步：不动");
        ok(J(W, "双方签字") === W + " → 双方签字", "只写了后来的事：接在后面", J(W, "双方签字"));
        ok(J(W, "质疑者离席 → 双方签字") === W + " → 双方签字", "从最后一步往下写：对上了再接，不重复", J(W, "质疑者离席 → 双方签字"));
        ok(J(W, "投标资格被质疑 → 公证处当场开封标书 → 双方签约") === "投标资格被质疑 → 公证处当场开封标书 → 双方签约", "整句重写过的：照新的");
        ok(J(W, "资格遭质疑 → 双方签字") === W + " → 双方签字", "重写时漏了转机：补回来", J(W, "资格遭质疑 → 双方签字"));
        ok(J(W + " → 双方签约", "双方签字盖章").indexOf("双方签字盖章") > 0, "相近不等于一样：新进展不丢");
        ok(J("", "甲 → 乙") === "甲 → 乙" && J(W, "") === W, "旧账没写走法、这次没写走法，都不出错");
        let long = W; for (const x of ["工地停水三天闹到街道办", "老周摔断了腿进了医院", "仓库夜里起火烧掉一半货", "银行抽贷逼着卖了车", "记者堵门拍到了账本", "监理临时换成外地人", "暴雨冲垮了东侧围挡", "供货商集体上门讨债", "图纸在快递里弄丢", "消防验收拖到月底", "邻居联名写信反对", "最后总算挂牌开张"]) long = J(long, x);
        ok(long.length <= 160 && long.indexOf("资格遭质疑 → 请公证处开封标书") === 0 && /最后总算挂牌开张/.test(long), "接得再长，起因和转机都在", long);
        e = quick({ rounds: 40 });
        seed(e, [Object.assign(mv(1, 3, 5, "公示会", W, M, 1), { by: "hand" })]);
        next(e); await see(e, "续账1 | #81-#83 | 没写 | 她改写的 | 她改写的 | 完了 | 外事");
        ok(by(e, 1).t === "公示会" && by(e, 1).h === W && by(e, 1).o === 0 && by(e, 1).m === M, "你改过的那笔，字还是你的，只关掉「没完」");

        // 删楼：账上不留被删掉的剧情
        e = quick({ rounds: 40 });
        seed(e, [mv(1, 71, 75, "公示会上被质疑", "资格遭质疑", "", 1), A]);
        e.T.saveState(Object.assign(e.book(), { rows: [mv(1, 71, 75, "公示会上被质疑", "资格遭质疑", "", 1), mv(2, 3, 5, "满阳被诬陷", "被诬陷 → 放监控", M)] }));
        const before = JSON.stringify(by(e, 1)), len0 = e.chat.length;
        next(e); await see(e, "续账1 | #81-#83 | 3月2日 | 公示会签约 | 资格遭质疑 → 亮出公证书 → 签约 | 招数：同账2 | 没完 | 外事");
        next(e); await see(e, "了账1");
        ok(by(e, 1).o === 0 && by(e, 1).t === "公示会签约" && uses(e) === 2, "（往下写了两眼）");
        e.chat.splice(len0 + 10); await see(e, "");
        ok(by(e, 1).o === 1 && by(e, 1).t === "公示会签约" && uses(e) === 2, "删掉了结的那几楼：又变回没完", JSON.stringify(by(e, 1)));
        e.chat.splice(len0); e.round("重写的一楼，灯影晃了一下。"); await see(e, "");
        const back = by(e, 1);
        ok(back.t === "公示会上被质疑" && back.h === "资格遭质疑" && back.o === 1 && !back.m && back.b === 75 && !back.d && uses(e) === 1, "再往前删：标题、走法、日期、招数、次数都退回那时候", before + JSON.stringify(back));
        // 你改过的字，删楼不动
        next(e); await see(e, "续账1 | #83-#85 | 没写 | 公示会签约 | 资格遭质疑 → 亮出公证书 | 招数：同账2 | 完了 | 外事");
        e.T.saveState(Object.assign(e.book(), { rows: e.book().rows.map(r => r.n === 1 ? Object.assign(r, { t: "我改的", by: "hand", m: "我定的那一招", q: 2 }) : r) }));
        e.chat.splice(len0); e.round("又重写，灯影晃了一下。"); await see(e, "");
        ok(by(e, 1).t === "我改的" && by(e, 1).m === "我定的那一招" && by(e, 1).o === 1, "删楼时你改过的字留着，「完了」照样退", JSON.stringify(by(e, 1)));
        // 旧版不越攒越多
        e = quick({ rounds: 20 }); seed(e, [mv(1, 3, 5, "长线", "起头 → 转了", "", 1)]);
        for (let i = 0; i < 14; i++) { next(e); const k = e.chat.length - 6; await see(e, "续账1 | #" + (k - 1) + "-#" + k + " | 没写 | 长线 | 起头 → 转了 → 到了" + i + " | 没完 | 外事"); }
        ok(by(e, 1).p.length <= 10, "留着退楼用的旧样子最多十份", by(e, 1).p.length);
        for (let i = 0; i < 12; i++) { next(e); await see(e, ""); }
        ok(!by(e, 1).p, "用不上了就清掉，不占聊天文件");

        // 旧账补认：不多花调用
        e = quick({ rounds: 100 });
        const olds = []; for (let i = 0; i < 40; i++) olds.push(mv(i + 1, 1 + i * 4, 2 + i * 4, "第" + i + "件旧事", "难处" + i + " → 转机 → 后果"));
        olds[5].t = "两人分手"; olds[6].h = "";
        seed(e, olds); next(e);
        await see(e, "", "", "【补招】\n账1 | 同账2\n账2 | " + M + "\n账3 | 空着\n账30 | " + M + "\n账4 | 说不准");
        const u0 = e.calls[0].user;
        ok(e.calls.length === 1 && u0.indexOf("【还没认招的旧账】\n账1、账2、账3、账4、账5、账8") > 0 && u0.indexOf("、账17") > 0 && u0.indexOf("、账18") < 0, "一次顺手认 15 笔，同一次调用；感情的、没写走法的不问");
        ok(by(e, 1).m === M && by(e, 2).m === M && !by(e, 3).m && !by(e, 30).m && /认了 2 个招，还剩 34 笔/.test(said(e)), "认得出的写上，互相指着的也对得上；没问的不收", said(e));
        next(e); await see(e, "", "", "【补招】\n账18 | 空着");
        ok(e.calls[1].user.indexOf("【还没认招的旧账】\n账18、") > 0 && !by(e, 3).m, "接着往后认；说不准的空着，不再追着问");
        next(e); await see(e, ""); next(e); await see(e, "");
        const ask = i => /【还没认招的旧账】\n([^\n]*)/.exec(e.calls[i].user)[1];
        ok(ask(2).indexOf("账33、") === 0 && ask(3) === ask(2) && ask(2).indexOf("账5、") > 0 && !/账3、|账18、/.test(ask(2)), "整段忘了答，下回再问；只漏了几笔的排到后面再问一回；答过「空着」的不问", ask(2));
        for (let i = 0; i < 4; i++) { next(e); await see(e, "", "", "【补招】无"); }
        ok(!e.T.nameTodo(e.book()).length && (next(e), await see(e, ""), e.calls[e.calls.length - 1].user.indexOf("还没认招") < 0 && e.calls[e.calls.length - 1].sys.indexOf("【补招】") < 0), "全认完了，这一段自己消失");

        // 从头补账也带招数
        e = quick({ rounds: 40, settings: { bookEvery: 5 } });
        await see(e, "");
        e.T.saveState(Object.assign(e.book(), { rows: [mv(1, 0, 0, "开场被诬陷", "被诬陷 → 放监控", M)] }));
        e.setScript((n, sys, user) => /补旧账/.test(user) && user.indexOf("[#21 ") > 0 ? "【记账】\n#21-#23 | 没写 | 公司被收购 | 告急 → 掏合同 | 招数：同账1 | 完了 | 外事" : NONE);
        await e.T.fill();
        ok(uses(e) === 2 && e.calls.some(c => /补旧账/.test(c.user) && c.user.indexOf("【账上已经有的招 · 又是同一招就写「同账几」】\n账1「" + M + "」") > 0), "补账时也认招，和已有的对得上", JSON.stringify(e.book().rows.map(r => r.m)));

        // 你自己定招
        e = build({ rounds: 60 }); await boot(e);
        seed(e, [Object.assign(A, {}), B]); e.T.button("adr044-book-row-back-1");
        const P = () => e.doc.querySelector('#adr048-popup-body .adr-book-row[data-n="1"]');
        ok(P().textContent.indexOf("招数：「" + M + "」，一共用过 2 回（#3、#41）") > 0, "点开一笔，看得见靠哪一招、用过几回", P().textContent);
        e.T.button("adr044-book-row-edit-1");
        const f = P().querySelector('[data-f="m"]'); f.value = "";
        e.T.button("adr044-book-row-save-1", P().querySelector("#adr044-book-row-save-1"));
        ok(!by(e, 1).m && by(e, 1).q === 2 && uses(e) === 1, "归错了，清空就行", JSON.stringify(by(e, 1)));
        next(e); await see(e, "续账1 | #121 | 没写 | 满阳被诬陷 | 被诬陷 → 放监控 | 招数：同账2 | 完了 | 外事", "", "【补招】账1 | 同账2");
        ok(!by(e, 1).m && uses(e) === 1, "你定过的，她不会再填回去");

        // 老存档
        e = quick({ rounds: 60 });
        const oldMeta = { v: 1, rows: [{ n: 1, a: 3, b: 5, d: "3月", t: "运动会", h: "被嘲笑 → 顶上", o: 0, e: 0, by: "her" }], told: [{ n: 1, k: "soon", f: 9, t: "旧的一句" }], ear: null, lastIdx: 5, next: 2 };
        const n0 = e.T.normState(oldMeta);
        ok(n0.rows.length === 1 && n0.rows[0].h === "被嘲笑 → 顶上" && !("m" in n0.rows[0]) && !("p" in n0.rows[0]) && n0.mute.length === 0 && n0.told.length === 1, "1.64 的账原样读得出，没多塞东西", JSON.stringify(n0.rows));
        ok(e.T.ledger([row(1, 3, 5, "3月", "运动会", "被嘲笑 → 顶上")]) === "账1 | #3–5 | 3月 | 运动会 | 被嘲笑 → 顶上 | 完了", "没认招的账，给她看的那一行和以前一字不差");
        ok(e.T.ledger(n0.rows, true) === e.T.ledger(n0.rows) && e.T.ledger([A], true).indexOf("招数") < 0, "拿去对总结的那份不带招数");
        e.st().bookPreset = "我自己写的提示词"; seed(e, [A, B]); next(e); await see(e, "");
        ok(/招数：同账3/.test(e.calls[0].sys) && /同一件事 或 同一招/.test(e.calls[0].sys) && e.calls[0].sys.indexOf("我自己写的提示词") === 0, "你自己改过提示词的，新格式也跟得上");
    }

    section("面板");
    {
        const rows = []; for (let i = 0; i < 45; i++) rows.push(row(i + 1, 2 * i + 1, 2 * i + 1, i % 2 ? "" : i + "日", "第" + i + "件事", "起 → 落" + i, i === 44));
        const e = build({ rounds: 48 });
        seed(e, rows, { lastIdx: 91, marks: [{ i: 91, s: sigOf(e, 91) }] });
        await boot(e);
        const W = e.win, P = s => e.doc.querySelector("#adr048-popup-body " + s), PA = s => [...e.doc.querySelectorAll("#adr048-popup-body " + s)];
        ok(P("#adr048-page-plot").firstElementChild.getAttribute("data-drawer-id") === "book-main", "账本是统筹页最上面的一格");
        ok(P("#adr044-book-every").type === "range" && P("#adr044-book-every").value === "5" && e.text("adr044-book-every-val") === "5", "每几楼看一次：拉杆，默认 5");
        ok(PA(".adr-book-row").length === 30 && PA(".adr-book-row")[0].textContent.indexOf("第44件事") >= 0 && PA(".adr-book-row")[0].textContent.indexOf("#89") >= 0, "账一行一笔，新的在上，先摆 30 笔");
        ok(PA(".adr-book-row")[0].querySelector("em") && !PA(".adr-book-row")[1].querySelector("em"), "没完的标出来");
        click(W, P("#adr044-book-older")); await until(() => PA(".adr-book-row").length === 45);
        ok(PA(".adr-book-row").length === 45 && !P("#adr044-book-older"), "再往前看，翻得到最早那笔");
        const counter = e.doc.querySelector("#adr048-popup-body #adr044-auto-counter-plot").textContent;
        ok(/1\s*\/5/.test(counter) && /再写 4 楼看下一眼/.test(counter) && /账上 45 笔/.test(counter), "顶上：几楼了、还差几楼、账上几笔", counter);
        // 点开一笔
        const r0 = PA(".adr-book-row")[0]; r0.open = true;
        await until(() => r0.querySelector(".adr-book-how"));
        ok(r0.querySelector(".adr-book-how").textContent === "起 → 落44" && !r0.querySelector("input"), "点开看得到怎么走的，先不出框");
        (e.handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(1100);
        ok(PA(".adr-book-row")[0].open && !!P("#adr044-book-row-edit-45"), "还是同一把聊天，酒馆又报一次「换了聊天」：点开的那笔不会自己合上");
        await tick(520); click(W, P("#adr044-book-row-edit-45")); await until(() => P(".adr-book-f"));
        const f = PA(".adr-book-f"); f[0].value = "8月8日"; f[1].value = "我改过的事";
        await tick(60); e.T.refresh();
        ok(PA(".adr-book-f")[1] && PA(".adr-book-f")[1].value === "我改过的事", "正在改的那一笔，面板刷新不会把打好的字冲掉", PA(".adr-book-f")[1] && PA(".adr-book-f")[1].value);
        await tick(520); click(W, P("#adr044-book-row-save-45")); await until(() => e.book().rows[44].by === "hand");
        ok(e.book().rows[44].t === "我改过的事" && e.book().rows[44].d === "8月8日" && !P(".adr-book-f") && PA(".adr-book-row")[0].textContent.indexOf("我改过的事") >= 0, "改一改、存下", JSON.stringify([e.book().rows[44], !P(".adr-book-f"), PA(".adr-book-row")[0].textContent]));
        await tick(520); click(W, P("#adr044-book-row-flip-45")); await until(() => e.book().rows[44].o === 0);
        ok(e.book().rows[44].o === 0, "标成完了");
        await tick(520); click(W, P("#adr044-book-row-del-45")); await tick(60);
        ok(e.book().rows.length === 45, "删掉要点两次");
        await tick(520); click(W, P("#adr044-book-row-del-45")); await until(() => e.book().rows.length === 44);
        ok(e.book().rows.length === 44, "第二次才真删");
        // 拉杆
        const sl = P("#adr044-book-every"); sl.value = "12"; sl.dispatchEvent(new W.Event("input", { bubbles: true })); change(W, sl);
        ok(e.st().bookEvery === 12 && e.text("adr044-book-every-val") === "12", "拉杆一拉就变");
        // 开关
        const cb = P("#adr044-book-enabled"); cb.checked = false; change(W, cb); await tick(30);
        ok(e.st().bookEnabled === false && /账本没开/.test(e.doc.querySelector("#adr048-popup-body #adr044-auto-counter-plot").textContent), "关掉账本，顶上写着没开");
        ok(e.book().rows.length === 44, "关掉不丢账");
        // 口癖和 API 还在，老统筹的东西没了
        ok(P("#adr044-tic-enabled") && P("#adr044-plot-endpoint") && P("#adr044-plot-load-models"), "口癖、统筹的 API 配置都还在");
        ok(["#adr044-plot-generate", "#adr044-plot-preset", "#adr044-plot-preview", "#adr044-plot-graze", "#adr044-auto-trigger-plot", "#adr044-plot-calibrate-auto", "#adr044-auto-inject-plot", "#adr044-float-keep-both"].every(s => !e.doc.querySelector(s)), "老统筹的分析、预设、结果、放养、对表、两位都贴，都撤了");
        ok(P("#adr044-emotion-generate") && P("#adr044-auto-trigger-emotion") && P("#adr044-emotion-calibrate-auto"), "情感导演那一套一样没少");
        ok(e.doc.querySelectorAll("#adr044-drawer #adr044-book-list .adr-book-row").length === 44 && e.doc.querySelector("#adr044-drawer #adr044-book-every").value === "12", "扩展页里的抽屉是同一本账");
        // 清空
        await tick(520); click(W, P("#adr044-book-reset")); await tick(520); click(W, P("#adr044-book-reset")); await until(() => !e.book().rows.length);
        ok(e.book().rows.length === 0 && P("#adr044-book-list").textContent.indexOf("还是空的") >= 0, "点两次清空整本");
        // 换聊天
        e.switchChat("b2", { arrebol_d_book: { rows: [row(1, 1, 1, "", "另一把的事", "")], lastIdx: 1 } });
        await until(() => P("#adr044-book-list").textContent.indexOf("另一把的事") >= 0);
        ok(P("#adr044-book-list").textContent.indexOf("另一把的事") >= 0, "换了聊天，账换成那把的");
    }

    section("新楼落地自己就看；从老版本升上来");
    {
        const old = { arrebol_d: { v: 1, auto: {}, log: {}, float: { t: 2, type: "plot", text: "【统筹】旧稿" }, floats: { emotion: { t: 1, type: "emotion", r: 1, text: "情感的稿", long: "" }, plot: { t: 2, type: "plot", r: 1, text: "旧稿", long: "【收线】那把伞还没还" } } } };
        const e = build({ rounds: 5, meta: old, settings: { bookEnabled: undefined, autoTriggerPlot: true, autoTriggerPlotRange: "30", floatInjectEnabled: true } });
        await boot(e);
        ok(e.st().bookEnabled === true, "原来让统筹自动来的，账本默认开着");
        const fl = e.eps["ARREBOL_D_DIRECTOR_FLOAT"] ? e.eps["ARREBOL_D_DIRECTOR_FLOAT"].value : Object.keys(e.eps).filter(k => k !== EP).map(k => e.eps[k].value).join("");
        ok(await until(() => Object.keys(e.eps).some(k => e.eps[k].value.indexOf("情感的稿") >= 0), 6000), "情感导演的稿照旧贴着");
        ok(Object.keys(e.eps).every(k => e.eps[k].value.indexOf("那把伞还没还") < 0 && e.eps[k].value.indexOf("旧稿") < 0), "老统筹那份「没收的线」不再留在主模型耳边", fl);
        e.setScript(() => "【记账】\n#1 | 1日 | 自己来记的 | 甲 | 完了\n【老路】无");
        e.round(e.body(e.chat.length + 1)); e.fire();
        ok(await until(() => e.book().rows.length === 1), "新楼落地，到点自己来看");
        ok(!e.calls.some(c => c.user.indexOf("统筹调度") >= 0), "老统筹不再出稿");
        const off = quick({ settings: { bookEnabled: undefined, autoTriggerPlot: false } });
        off.T.counter();
        ok(off.st().bookEnabled === false, "原来没开的，账本默认关着");
        const again = quick({ settings: { bookEnabled: false, autoTriggerPlot: true, bookMoved: true } });
        again.T.counter();
        ok(again.st().bookEnabled === false, "搬过一次就不再搬：用户关掉的不会自己又开");
    }

    // ==== v1.63.0 年月和年纪 ====
    const YEP = "ARREBOL_D_YEARS";
    const CARD = "满阳，年龄：32，建筑师，生日3月5日。蓝，25岁，花店老板。故事从2020年9月1日开始。";
    // 年月开着的一把聊天；她被问到「理清年月」时答 ask，平时看账答 look
    const years = opts => {
        const e = quick(Object.assign({}, opts, { settings: Object.assign({ bookYears: true }, opts.settings || {}) }));
        e.context.characters[0].description = opts.card === undefined ? CARD : opts.card;
        e.ask = opts.ask || "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n蓝 | 25 | 没写 | 蓝，25岁\n【现在】2020年9月8日 | 7天 | 2020年9月8日";
        e.look = opts.look || (NONE + "\n【年月】没变");
        e.setScript((n, sys) => sys.indexOf("理清年月和年纪") >= 0 ? e.ask : e.look);
        e.yep = () => (e.eps[YEP] ? e.eps[YEP].value : "");
        e.yr = () => e.book().yr;
        e.asked = () => e.calls.filter(c => c.sys.indexOf("理清年月和年纪") >= 0);
        e.write = async (text, look) => { for (let i = 0; i < 4; i++) e.round(e.body(e.chat.length + 1)); e.round(text); e.round(e.body(e.chat.length + 1)); if (look) e.look = NONE + "\n【年月】" + look; await e.T.now("t"); };
        return e;
    };
    const dayBody = i => "2020年9月8日。第" + i + "段正文，灯影晃了一下。";

    section("年月：日期和「过了多久」程序看得懂");
    {
        const T = quick().T, D = T.date, M = T.months;
        const j = s => { const d = D(s); return d ? [d.era, d.y, d.m, d.d].join("/") : null; };
        ok(j("2030年9月28日 周六 晚上") === "/2030/9/28" && j("2030-09-28 21:30") === "/2030/9/28" && j("二〇三〇年九月初八") === "/2030/9/8", "公历：几种写法都认", [j("2030年9月28日 周六 晚上"), j("2030-09-28 21:30"), j("二〇三〇年九月初八")].join(" "));
        ok(j("永安三年腊月廿三") === "永安/3/12/23" && j("永安元年正月") === "永安/1/1/" && j("民国二十五年") === "民国/25//", "年号、元年、正月、腊月", [j("永安三年腊月廿三"), j("永安元年正月"), j("民国二十五年")].join(" "));
        ok(D("三年后") === null && D("十多年前") === null && D("那年夏天") === null && D("一年级") === null, "「三年后」「一年级」不是年份");
        ok(j("9月28日") === "//9/28", "只写月日的，年份空着");
        const diff = (a, b) => T.dateDiff(D(a), D(b));
        ok(diff("2020年9月1日", "2030年9月28日") === 120 && diff("2020年9月10日", "2021年9月9日") === 11 && diff("2020年", "2030年") === 120, "两头一减就是几个月；差一天没满就不算满");
        ok(diff("永安三年", "永宁元年") === null && diff("2020年", "9月1日") === null && diff("2020年", "20年") === null, "换了年号、少写年份、写法不一样，减不出来就不硬减");
        ok(M("10年2个月") === 122 && M("一年半") === 18 && M("半年") === 6 && M("三个月") === 3 && M("7天") === 0 && M("45天") === 1 && M("比开场早10年") === -120 && M("刚开场") === 0 && M("说不清") === null, "过了多久",
            ["10年2个月", "一年半", "半年", "三个月", "7天", "45天", "比开场早10年", "刚开场", "说不清"].map(M).join(" "));
    }

    section("年月：满阳 32 开局，写到第 800 楼过了十年");
    {
        const e = years({ rounds: 400, body: i => (i > 700 ? "2030年10月2日。" : "") + "第" + i + "段正文。", ask: "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n蓝 | 25 | 没写 | 蓝，25岁\n路人 | 40 | 没写 | 路人今年四十\n【现在】2030年10月2日 | 10年 | 2030年10月2日" });
        await e.T.now("t");
        ok(e.calls.length === 2 && e.asked().length === 1, "头一眼记完账，顺手认一遍年月，多一次调用");
        const u = e.asked()[0].user;
        ok(u.indexOf("年龄：32") >= 0 && u.indexOf("【开场那几楼】") >= 0 && u.indexOf("第1段正文") >= 0 && u.indexOf("2030年10月2日") >= 0, "交给她：角色卡、开场几楼、最近几楼", u.slice(0, 200));
        ok(u.length < 20000, "不把八百楼全塞给她", u.length);
        const t = e.yep();
        ok(t === "【事实核对】开场2020年，现在2030年，过了10年。满阳42岁（开场32），蓝35岁（开场25）。以现在的为准，仅供核对，不要在正文里刻意提起或强调年龄。", "主模型一直带着：几几年他 32，现在已经 42", t);
        ok(t.length < 80, "就一小句", t.length);
        ok(e.yr().ppl.length === 2 && !/路人/.test(t), "抄不出原话的年龄不收");
        ok(e.toasts.some(x => /10 年/.test(x) && /满阳 42 啦/.test(x)), "也跟你说一声", e.toasts.join("｜"));
        ok(e.eps[YEP].pos === 1 && e.eps[YEP].role === 0 && e.ear() === "", "自己一格，不占老路那格");
        const before = e.calls.length;
        await e.write("2030年10月9日。许念把伞收了。", "2030年10月9日 | 10年1个月 | 2030年10月9日");
        ok(e.yep() === t, "日子往前走、年纪没变：这一句一个字都不动", e.yep());
        ok(e.calls.length === before + 1, "往后跟着平时那一眼走，不多花调用");
        ok(e.calls[e.calls.length - 1].user.indexOf("【年月 · 上次记的】\n开场：2020年9月1日\n现在：2030年10月2日，离开场 10 年 1 个月") >= 0, "平时那一眼只多带两行", (e.calls[e.calls.length - 1].user.match(/【年月[\s\S]{0,80}/) || [""])[0]);
        for (let i = 0; i < 30; i++) e.round(e.body(e.chat.length + 1));
        e.T.restore("t");
        ok(e.yep() === t, "过再多楼也不撤，长期带着");
    }

    section("年月：满一年才带，变了就改这一条");
    {
        const e = years({ rounds: 6, body: dayBody });
        await e.T.now("t");
        ok(e.yr().init && e.yr().ppl.length === 2 && e.yep() === "", "刚开场：认好了，但一个字都不占");
        await e.write("2021年3月2日。雪化了。", "2021年3月2日 | 6个月 | 2021年3月2日");
        ok(e.yr().hist.length === 2 && e.yep() === "", "过了半年：记着，还不带", JSON.stringify(e.yr().hist));
        await e.write("2021年9月5日。又是一年。", "2021年9月5日 | 1年 | 2021年9月5日");
        ok(/现在2021年，过了1年。满阳33岁（开场32），蓝26岁（开场25）/.test(e.yep()), "满一年：满阳 33 啦，蓝 26 啦", e.yep());
        ok(e.toasts.some(x => /离开场 1 年：满阳 33 啦，蓝 26 啦/.test(x)), "提示也是这句", e.toasts.join("｜"));
        await e.write("2023年9月5日。", "2023年9月5日 | 3年 | 2023年9月5日");
        ok(/过了3年。满阳35岁（开场32），蓝28岁（开场25）/.test(e.yep()) && !/33|26/.test(e.yep()), "再变就改这一条，不是另加一条", e.yep());
        ok(e.asked().length === 1, "自始至终只专门认过一次");
        await e.write("那天他想起2005年的夏天。", "2005年 | 比开场早15年 | 他想起了2005年夏天那次");
        ok(/过了3年/.test(e.yep()) && /抄不出原文/.test(e.text ? (e.win.__adrBookTest.run.status || {}).text || "" : ""), "时间要往回走、又抄不出原文：不改，状态行说一声", (e.win.__adrBookTest.run.status || {}).text);
        await e.write("许念翻过一页。", "2033年 | 13年 | 十年过去了");
        ok(/过了3年/.test(e.yep()), "跨了年却抄不出原文：不改");
        await e.write("一睁眼，2015年6月1日，他重生了。", "2015年6月1日 | 比开场早5年 | 一睁眼，2015年6月1日");
        ok(/比开场早5年/.test(e.yep()) && /满阳27岁（开场32）/.test(e.yep()), "真重生、真倒流：原文有就认", e.yep());
    }

    section("年月：状态栏只写月日、没写日期、没写年份");
    {
        const e = years({ rounds: 6, body: dayBody });
        await e.T.now("t");
        await e.write("12月30日。跨年前夜。", "12月30日 | 3个月 | 12月30日");
        ok(e.yr().hist.slice(-1)[0].d === "2020年12月30日", "只写月日：年份接着用原来的", JSON.stringify(e.yr().hist));
        await e.write("1月3日。新年。", "1月3日 | 4个月 | 1月3日");
        ok(e.yr().hist.slice(-1)[0].d === "2021年1月3日" && e.yep() === "", "12 月翻到 1 月：是翻了年，没满一年还不带", JSON.stringify(e.yr().hist.slice(-1)));
        await e.write("三年后，她回到这座城。", "没写 | 3年4个月 | 三年后，她回到这座城");
        ok(/^2024年1月/.test(e.yr().hist.slice(-1)[0].d) && /满阳35岁/.test(e.yep()), "只写「三年后」：日期由程序往后推", JSON.stringify(e.yr().hist.slice(-1)) + e.yep());

        const n = years({ rounds: 6, ask: "【开场】没写\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】没写 | 没写 | 没写" });
        await n.T.now("t");
        ok(n.yr().init && n.yep() === "", "通篇没有年份：先只记住各人几岁");
        await n.write("五年后，满阳推开那扇门。", "没写 | 5年 | 五年后，满阳推开那扇门");
        ok(n.yep() === "【事实核对】离开场已经5年。满阳37岁（开场32）。以现在的为准，仅供核对，不要在正文里刻意提起或强调年龄。", "没有年份就只说过了几年", n.yep());

        const b = years({ rounds: 6, ask: "【开场】2020年1月10日\n【人】\n满阳 | 32 | 3月5日 | 满阳，年龄：32\n蓝 | 25 | 没写 | 蓝，25岁\n【现在】2020年1月12日 | 2天 | 2020年1月12日", body: () => "2020年1月12日。雪。" });
        await b.T.now("t");
        ok(b.yep() === "", "生日还没到");
        await b.write("2020年4月1日。", "2020年4月1日 | 2个月 | 2020年4月1日");
        ok(b.yep() === "【事实核对】现在2020年。满阳33岁（开场32），蓝25岁。以现在的为准，仅供核对，不要在正文里刻意提起或强调年龄。", "写了生日的，过了生日就长一岁，不等满一年", b.yep());
        const g = years({ rounds: 6, ask: "【开场】永安三年春\n【人】\n蓝 | 25 | 没写 | 蓝，25岁\n【现在】永安十三年 | 10年 | 永安十三年", body: () => "永安十三年，春。", card: "蓝，25岁。永安三年春，她进了宫。" });
        await g.T.now("t");
        ok(/开场永安三年，现在永安十三年，过了10年。蓝35岁/.test(g.yep()), "古代年号也一样算", g.yep());
    }

    section("年月：删楼、换聊天、清账、认砸了");
    {
        const e = years({ rounds: 6, body: dayBody });
        await e.T.now("t");
        const base = e.chat.length;
        await e.write("2022年9月5日。", "2022年9月5日 | 2年 | 2022年9月5日");
        ok(/满阳34岁/.test(e.yep()), "两年后 34");
        e.chat.length = base; e.round("改走另一条线。");
        await e.T.now("t");
        ok(e.yep() === "" && e.yr().init && e.yr().hist.length === 1, "把那几楼删了：年纪跟着退回去", e.yep() + JSON.stringify(e.yr()));
        const f = years({ rounds: 30, body: i => "2030年10月2日。第" + i + "段。", ask: "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】2030年10月2日 | 10年 | 2030年10月2日" });
        await f.T.now("t");
        const keep = f.yep();
        f.chat.length -= 6; f.round("重写。");
        await f.T.now("t");
        ok(keep && f.yep() === keep && f.asked().length === 1, "认年月那一楼被删了，但只退一小截：照旧带着，不多花一次", f.yep());
        f.chat.length = 12; f.round("从很早的地方另开一条线。");
        await f.T.now("t");
        ok(f.yep() === "" && !f.yr().init, "退回很早以前：先撤下，不拿十年后的年纪去写", f.yep());
        for (let i = 0; i < 6; i++) f.round("2021年9月9日。");
        f.ask = "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】2021年9月9日 | 1年 | 2021年9月9日";
        await f.T.now("t");
        ok(/满阳33岁/.test(f.yep()) && f.asked().length === 2, "下次看的时候重新认", f.yep());
        f.switchChat("other", {});
        ok(await until(() => f.yep() === ""), "换到别的聊天，这句不跟过去");
        const x = years({ rounds: 6, ask: "我不知道" });
        x.setScript((n, sys) => sys.indexOf("理清年月") >= 0 ? "我不知道" : "【记账】\n#1 | 1日 | 记上了 | 甲 | 完了\n【老路】无\n【年月】没变");
        await x.T.now("t");
        ok(x.book().rows.length === 1 && !x.yr().init && /年月没认成/.test(x.T.run.status.text), "认砸了不连累记账，状态行说一声", x.T.run.status.text);
        for (let k = 0; k < 4; k++) { for (let i = 0; i < 5; i++) x.round(x.body(x.chat.length + 1)); await x.T.now("t"); }
        ok(x.asked().length === 3, "连着三次认不成就不再自动试", x.asked().length);
    }

    section("年月：编出来的年份不收");
    {
        const e = years({ rounds: 6, ask: "【开场】2024年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】2034年9月1日 | 10年 | 十年过去了" });
        await e.T.now("t");
        ok(e.yr().init && e.yr().od === "" && e.yep() === "" && e.yr().ppl.length === 1, "通篇没写年份、她编了一个：不收，年纪照记", JSON.stringify(e.yr()));
        const h = years({ rounds: 6, body: () => "二〇三〇年十月，雨。", card: "满阳，年龄：32。故事开始于二零二零年。", ask: "【开场】2020年\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】2030年10月 | 10年 | 没有" });
        await h.T.now("t");
        ok(/满阳42岁/.test(h.yep()), "原文写的是汉字年份，她写成阿拉伯数字：认", h.yep());
    }

    section("年月：开关、总开关");
    {
        const e = years({ rounds: 6, body: () => "2030年10月2日。", ask: "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n【现在】2030年10月2日 | 10年 | 2030年10月2日" });
        await e.T.now("t");
        ok(/42/.test(e.yep()), "带着");
        e.st().bookYears = false; e.T.restore("t");
        ok(e.yep() === "", "「记年月」关了就撤");
        const n = e.calls.length;
        await e.write("2033年。", null);
        ok(e.calls.length === n + 1 && e.calls[n].sys.indexOf("【年月】") < 0 && e.calls[n].user.indexOf("【年月") < 0, "关着的时候一个字都不多问");
        e.st().bookYears = true; e.st().bookEnabled = false; e.T.restore("t");
        ok(e.yep() === "", "账本关了也撤");
        e.st().bookEnabled = true; e.T.restore("t");
        ok(/42/.test(e.yep()), "开回来就又带上");
        const d = quick({}); delete d.st().bookYears;
        ok(d.T.rules({ log: true, road: true, years: true }).indexOf("三栏") >= 0 && d.T.rules({ log: true, road: true }).indexOf("两栏") >= 0, "栏数写得对");
    }

    section("感情的事，永远不管");
    {
        const e = quick({ rounds: 60 });
        seed(e, [row(1, 3, 9, "3月", "许念和陆星河分手，两天后又复合", "吵架 → 冷战 → 和好"), Object.assign(row(2, 11, 15, "4月", "他又去见了那个人", "瞒着 → 被撞见"), { e: 1 }),
            row(3, 21, 27, "5月", "班级运动会，许念跑了第一", "被嘲笑 → 陆星河吃醋 → 全班改观"), row(4, 31, 33, "5月", "陆星河和好几个同学去爬山", "迷路 → 找到")]);
        const go = async s => { e.T.saveState(Object.assign(e.book(), { ear: null, told: [] })); e.setScript(() => "【记账】无\n【老路】" + s); await e.T.now("t", true); return e.ear(); };
        ok(await go("账1 | 苗头 | 别再分手复合了，换个新的矛盾") === "" && /感情的事，不管/.test(e.T.run.status.text), "第八百次分手复合：她想管，程序不让", e.T.run.status.text);
        ok(await go("账1 | 已经开了 | 换个场合") === "", "已经开了也不管");
        ok(await go("账2 | 苗头 | 别再让他出去见人了") === "", "她标了「感情」的那笔，字面上看不出来也不递");
        const s1 = await go("账3 | 苗头 | 依据：灯影晃了一下 | 换成去海边露营，来个陌生人搅局");
        ok(/海边露营/.test(s1) && /班级运动会/.test(s1), "外面的事照样提醒", s1);
        ok(!/吃醋/.test(s1) && !/全班改观/.test(s1), "上次怎么走的一步都不念给主模型听，感情那步更不念", s1);
        ok(await go("账3 | 苗头 | 依据：许念没有说话 | 换个场合") !== "" && await go("账3 | 苗头 | 依据：陆星河吃醋了 | 换个场合") === "", "拿感情戏当依据的，不递", e.T.run.status.text);
        for (const bad of ["让他们别再冷战", "这次让她原谅他", "写两个人亲热一下", "安排他出轨被发现"]) {
            const t = await go("账3 | 苗头 | 依据：灯影晃了一下 | " + bad);
            ok(t.indexOf(bad) < 0 && t.indexOf(e.T.plainSay.soon) >= 0, "她的话碰了感情，整句换掉：" + bad, t);
        }
        ok(/海|山/.test(await go("账4 | 苗头 | 依据：灯影晃了一下 | 这次去山里换成救人")), "「和好几个同学」不是「和好」");
        ok(/人物照自己的性子来/.test(e.T.frame) && !/感情/.test(e.T.frame), "挂上时固定带的那句：人物照自己的性子来；「感情」两个字提都不提，免得主模型往那儿想");
        ok(/感情不归你管/.test(e.T.preset) && /出轨多少次/.test(e.T.preset), "出厂提示词写明了");
        e.st().bookPreset = "我自己写的提示词"; await go("无");
        const sys = e.calls[e.calls.length - 1].sys;
        ok(sys.indexOf("我自己写的提示词") >= 0 && /标着「感情」的账不许拿来提醒/.test(sys) && /一个字都不提两个人该怎么相处/.test(sys), "就算你自己改过提示词，这条也还在");
        const T = e.T, r = T.parseRow("#3-#5 | 1日 | 他喝多了去敲门 | 敲门 → 开门 | 没完 | 感情", 1, 9), r2 = T.parseRow("#3-#5 | 1日 | 商战 | 甲 | 外事 | 完了", 1, 9), r3 = T.parseRow("#3-#5 | 1日 | 商战 | 甲 | 完了", 1, 9);
        ok(r.e === 1 && r.o === 1 && r.h === "敲门 → 开门" && r2.e === 0 && r2.o === 0 && r2.h === "甲" && r3.h === "甲", "行尾的「外事 / 感情」认得出，前后颠倒、没写都行", JSON.stringify([r, r2, r3]));
        ok(e.calls[e.calls.length - 1].user.indexOf("许念和陆星河分手，两天后又复合 | 吵架 → 冷战 → 和好 | 完了 | 感情") >= 0, "感情的事账上照记，标着「感情」");
    }

    section("年月和感情：面板");
    {
        const e = build({ rounds: 6, settings: { bookYears: true }, body: () => "2030年10月2日。" });
        e.context.characters[0].description = CARD;
        e.setScript((n, sys) => sys.indexOf("理清年月") >= 0 ? "【开场】2020年9月1日\n【人】\n满阳 | 32 | 没写 | 满阳，年龄：32\n蓝 | 25 | 没写 | 蓝，25岁\n【现在】2030年10月2日 | 10年 | 2030年10月2日" : "【记账】\n#1 | 1日 | 他们分手了 | 甲 | 完了 | 感情\n【老路】无\n【年月】没变");
        await boot(e);
        const P = s => e.doc.querySelector("#adr048-popup-body " + s), Y = () => P("#adr044-book-years").textContent;
        ok(P("#adr044-book-years-on").checked && /还没认/.test(Y()), "默认开着；还没认过就说还没认", Y());
        click(e.win, P("#adr044-book-now"));
        ok(await until(() => /满阳 42/.test(Y())), "看一眼之后：满阳 42", Y());
        ok(/2030年10月2日 · 离开场 10 年 1 个月/.test(Y()) && /开场 32/.test(Y()) && /一直给主模型带着/.test(Y()), "现在哪天、离开场多久、开场几岁、正带着哪句，都看得见", Y());
        ok(P(".adr-book-love"), "感情的那笔带个小标签");
        await until(() => !P("#adr044-book-now").disabled);
        click(e.win, P("#adr044-book-yr-edit"));
        const F = f => P('#adr044-book-years [data-f="' + f + '"]');
        ok(F("od").value === "2020年9月1日" && F("nd").value === "2030年10月2日" && F("ppl").value === "满阳 32\n蓝 25", "点「改一改」出框，填着现在的", F("ppl") && F("ppl").value);
        F("ppl").value = "满阳 32 3月5日\n蓝 三十"; click(e.win, P("#adr044-book-yr-save"));
        ok(/「蓝 三十」没看懂/.test(e.text("adr044-book-status")) && F("ppl"), "看不懂的告诉你怎么写，填的还在", e.text("adr044-book-status"));
        e.T.refresh && e.T.refresh();
        ok(F("ppl").value === "满阳 32 3月5日\n蓝 三十", "正在改的时候不会被刷掉");
        F("ppl").value = "满阳 32\n蓝 28岁\n小宝 现在3"; F("nd").value = "2031年10月2日"; await tick(500); click(e.win, P("#adr044-book-yr-save"));
        ok(/满阳43岁（开场32），蓝39岁（开场28），小宝3岁。/.test(e.eps[YEP].value), "手改立刻生效；开场后才出生的写「现在3」", e.eps[YEP].value);
        ok(e.book().yr.ppl.every(p => p.by === "hand") && !F("ppl"), "存下就收起");
        click(e.win, P("#adr044-book-yr-ask"));
        ok(await until(() => /10 年/.test(Y()) && !P("#adr044-book-now").disabled), "重新认一遍", Y());
        ok(/蓝38岁（开场28）/.test(e.eps[YEP].value) && /小宝2岁/.test(e.eps[YEP].value), "你填的人她不动，只更新日子", e.eps[YEP].value);
        click(e.win, P("#adr044-book-yr-edit")); click(e.win, P("#adr044-book-yr-back"));
        ok(!F("ppl") && /满阳 42/.test(Y()), "「不改了」就收回去");
        const n = e.book().rows[0].n;
        const det = P('.adr-book-row[data-n="' + n + '"]'); det.open = true; det.dispatchEvent(new e.win.Event("toggle"));
        await until(() => P("#adr044-book-row-love-" + n));
        click(e.win, P("#adr044-book-row-love-" + n));
        ok(e.book().rows[0].e === 2 && !P(".adr-book-love"), "标错了可以改成「不算感情」");
        await tick(500); click(e.win, P("#adr044-book-row-love-" + n));   // 同一个按钮有 450ms 防连点
        ok(e.book().rows[0].e === 1 && !!P(".adr-book-love"), "再点回来");
        P("#adr044-book-years-on").checked = false; change(e.win, P("#adr044-book-years-on"));
        ok(e.st().bookYears === false && e.eps[YEP].value === "" && Y() === "", "面板上关掉：带着的那句立刻撤，格子收起");
    }

    console.log("\n通过 " + PASS + " 项，失败 " + FAIL + " 项");
    if (failures.length) { console.log("失败：\n - " + failures.join("\n - ")); process.exit(1); }
    process.exit(0);
})().catch(e => { console.error("测试本身崩了", e); process.exit(1); });
