// v1.62.0 测试：账本。统筹改成记账的——每隔几楼看一遍，记大事；平时主模型耳边一个字都没有；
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
    win.eval(SRC);
    return {
        win, doc: win.document, chat, calls, toasts, context, handlers, eps, epLog, books,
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
    click(e.win, e.doc.querySelector("#adr048-fab")); await until(() => e.doc.querySelector("#adr048-popup-body #adr044-book-list"));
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
        e.setScript(() => "【记账】无\n【老路】账1 | 苗头 | 别再开运动会了，让她去赴那趟一直没去成的约。");
        await e.T.now("t");
        ok(e.calls[0].user.indexOf("账1 | #9–11 | 2020年9月28日") >= 0, "两百楼以前的那一笔就在账上，她看得见");
        const ear = e.ear();
        ok(ear.indexOf("2020年9月28日，第 9–11 楼已经写过：校运动会，许念替人跑接力拿了第一（被嘲笑 → 临时顶上 → 全班改观）") >= 0, "哪年哪天、第几楼、写过什么，程序照账抄给主模型", ear);
        ok(ear.indexOf("让她去赴那趟一直没去成的约") >= 0 && ear.indexOf(e.T.frame) >= 0, "后面是换成什么，和固定的那一句");
        ok(ear.length < 260 && ear.indexOf("陪她去见妈妈") < 0, "就这么几句，账上别的事一个字不带", ear.length);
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
        e.setScript(() => "【记账】无\n【老路】账1 | 苗头 | 又说一遍。");
        for (let i = 0; i < 2; i++) e.round(e.body(e.chat.length + 1));
        await e.T.now("t", true);
        ok(e.ear() === "" && e.calls[e.calls.length - 1].user.indexOf("让她去赴那趟一直没去成的约") >= 0, "刚提醒过的同一件事不念第二遍；她也看得见自己说过什么");
        e.setScript(() => "【记账】无\n【老路】账1 | 已经开了 | 这次让她当裁判，输的是三班。");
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
        e.setScript(() => "【记账】无\n【老路】账1 | 读者要的 | 这回写观众席。");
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
        ok(entries[0].content.indexOf("音乐会") >= 0, "她不碰世界书");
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
        await tick(520); click(W, P("#adr044-book-row-save-45")); await until(() => e.book().rows[44].by === "hand");
        ok(e.book().rows[44].t === "我改过的事" && e.book().rows[44].d === "8月8日" && !P(".adr-book-f") && PA(".adr-book-row")[0].textContent.indexOf("我改过的事") >= 0, "改一改、存下");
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

    console.log("\n通过 " + PASS + " 项，失败 " + FAIL + " 项");
    if (failures.length) { console.log("失败：\n - " + failures.join("\n - ")); process.exit(1); }
    process.exit(0);
})().catch(e => { console.error("测试本身崩了", e); process.exit(1); });
