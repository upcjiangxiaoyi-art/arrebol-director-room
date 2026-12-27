// v1.56.1 测试：蛐蛐减负。
// ① 每记一笔不再立刻催酒馆存整份聊天：一来一回合并成一次，她还在出字就等；切后台立刻存。
// ② 这一笔立刻落进本机镜像；聊天文件比镜像旧（还没排到存盘页面就没了）时，进聊天用镜像并补存。
// ③ 对话区只画最近 40 句，更早的收成一行，点了才全画；发给她的历史一句不少。
// 跑法同其余：npm install jsdom && node test_load.js
const fs = require("fs");
const { JSDOM } = require("jsdom");

const SRC = fs.readFileSync("index.js", "utf8");
const SET_KEY = "arrebol-d-final-v1040-stable-settings";
const FAST = 10;   // 页面里的计时器一律快十倍，2.5 秒的存盘延迟在这里是 250 毫秒

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><textarea id=\"send_textarea\"></textarea><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const rT = win.setTimeout.bind(win);
    win.setTimeout = (fn, ms, ...a) => rT(fn, Math.max(0, Math.round((ms || 0) / FAST)), ...a);
    const chat = [], extensionSettings = {}, handlers = {};
    let chatMetadata = opts.meta || {};
    let chatId = "load-test";
    extensionSettings[SET_KEY] = Object.assign({
        activeTab: "lamp", lampMode: "gossip",
        plotApiEndpoint: "https://plot.example/v1", plotApiKey: "k-plot", plotModel: "plot-model"
    }, opts.settings || {});
    chat.push({ is_user: true, name: "江", mes: "我把伞放在柜台上" });
    chat.push({ is_user: false, name: "沈砚", mes: "<content>「不当。」他把伞推了回来。</content><report>他拒绝收当这把伞。</report>" });
    if (opts.ls) win.localStorage.setItem("arrebol_d_lamp_v1", JSON.stringify(opts.ls));

    const calls = [];
    let hang = null;
    let metaSaves = 0, metaDirect = 0;
    win.SillyTavern = { getContext: () => context };
    win.toastr = { info() {}, success() {}, warning() {}, error() {} };
    win.fetch = async (url, init) => {
        const body = JSON.parse(init.body);
        calls.push({ url: String(url), body });
        if (hang) await new Promise(res => { hang.resolve = res; });
        return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: "他这句是在试探你。" } }] }) };
    };
    const logs = [];
    win.console = { log(...a) { logs.push(a.map(String).join(" ")); }, warn(...a) { logs.push(a.map(String).join(" ")); }, error(...a) { logs.push("ERR " + a.map(String).join(" ")); }, info() {}, debug() {} };
    const context = {
        extensionSettings, get chatMetadata() { return chatMetadata; }, chat,
        get chatId() { return chatId; }, getCurrentChatId: () => chatId,
        characters: [{ name: "沈砚", description: "沈砚是城南当铺的少东家，寡言。" }],
        characterId: 0, this_chid: 0, name1: "江", name2: "沈砚",
        saveSettingsDebounced() {}, saveSettings() {},
        saveMetadataDebounced() { metaSaves++; }, saveMetadata() { metaSaves++; metaDirect++; },
        saveChat() { return Promise.resolve(); }, updateMessageBlock() {},
        setExtensionPrompt() {}, extensionPrompts: {},
        extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 },
        substituteParams: s => s, reloadCurrentChat() {},
        eventSource: { on(t, f) { (handlers[t] = handlers[t] || []).push(f); }, emit() {} },
        event_types: { APP_READY: "app_ready", MESSAGE_RECEIVED: "message_received", MESSAGE_SENT: "message_sent", CHAT_CHANGED: "chat_changed", MESSAGE_UPDATED: "message_updated" }
    };
    win.eval(SRC);
    return {
        win, doc: win.document, chat, calls, logs, handlers,
        meta: () => chatMetadata.arrebol_d_lamp, st: () => extensionSettings[SET_KEY],
        mirror: () => { try { return JSON.parse(win.localStorage.getItem("arrebol_d_lamp_v1") || "{}"); } catch (x) { return {}; } },
        metaSaves: () => metaSaves, metaDirect: () => metaDirect,
        hangNext() { hang = {}; return hang; }, unhang() { const h = hang; hang = null; if (h && h.resolve) h.resolve(); },
        switchChat(id, meta) { chatId = id; chatMetadata = meta || {}; (handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        L: () => win.__adrLampTest
    };
}
async function boot(e) {
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(500);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(500);
    e.win.document.querySelector("#adr048-fab").dispatchEvent(new e.win.Event("click", { bubbles: true })); await tick(500);
}
const click = (W, el) => el.dispatchEvent(new W.Event("click", { bubbles: true }));
const gmsgs = (n, f) => Array.from({ length: n }, (_, i) => ({ r: i % 2 ? "a" : "u", t: "第" + i + "句", at: 1000 + i, f: f == null ? 1 : f }));

(async () => {
    let e = build(); await boot(e);
    const W = e.win, P = s => e.doc.querySelector("#adr048-popup-body " + s);
    const DELAY = e.L().fileSaveDelay / FAST;

    section("一来一回只存一次");
    ok(e.L().fileSaveDelay === 2500, "存盘往后排 2.5 秒");
    const base = e.metaSaves();
    const h = e.hangNext();
    P("#adr044-lamp-input").value = "他是不是在试探我"; click(W, P("#adr044-lamp-send")); await tick(120);
    ok(e.meta() && e.meta().gossip.msgs.length === 1 && e.meta().gossip.msgs[0].t === "他是不是在试探我", "你那句立刻进了聊天的内存记录");
    ok(e.mirror()["load-test"] && e.mirror()["load-test"].gossip.msgs.length === 1, "你那句立刻进了本机镜像");
    ok(e.metaSaves() === base, "你那句发出去：没有立刻催酒馆存整份聊天", "saves=" + (e.metaSaves() - base));
    ok(e.L().fileSavePending() === true, "排着一次存盘");
    await tick(DELAY * 3);
    ok(e.metaSaves() === base && e.L().fileSavePending() === true, "她还没回完：到点了也不存，接着等", "saves=" + (e.metaSaves() - base));
    e.unhang(); await tick(150);
    ok(e.meta().gossip.msgs.length === 2 && e.meta().gossip.msgs[1].r === "a", "她那句落了账");
    ok(e.metaSaves() === base, "她那句刚落账：还在排着，没存", "saves=" + (e.metaSaves() - base));
    await tick(DELAY + 200);
    ok(e.metaSaves() === base + 1, "排到点：一来一回一共只存了一次", "saves=" + (e.metaSaves() - base));
    ok(e.L().fileSavePending() === false, "存完没有再排着的");
    ok(e.meta().rev > 0 && e.mirror()["load-test"].rev === e.meta().rev, "聊天记录和镜像带同一个新旧记号");

    section("连着记几笔也只存一次");
    const b2 = e.metaSaves();
    for (let i = 0; i < 5; i++) { const s = e.L().state(); s.gossip.msgs.push({ r: "u", t: "连记" + i, at: Date.now(), f: 1 }); e.L().saveState(s); await tick(20); }
    ok(e.metaSaves() === b2, "五笔连着记：一次都没立刻存");
    await tick(DELAY + 200);
    ok(e.metaSaves() === b2 + 1, "停手以后只存一次", "saves=" + (e.metaSaves() - b2));
    ok(e.mirror()["load-test"].gossip.msgs.length === 7, "镜像里七句都在", String(e.mirror()["load-test"].gossip.msgs.length));

    section("切到后台不等");
    const b3 = e.metaSaves(), d3 = e.metaDirect();
    { const s = e.L().state(); s.gossip.msgs.push({ r: "u", t: "切后台前的一句", at: Date.now(), f: 1 }); e.L().saveState(s); }
    ok(e.L().fileSavePending() === true && e.metaSaves() === b3, "记了一笔，排着");
    Object.defineProperty(e.doc, "visibilityState", { configurable: true, get: () => "hidden" });
    e.doc.dispatchEvent(new W.Event("visibilitychange")); await tick(30);
    ok(e.metaSaves() === b3 + 1 && e.metaDirect() === d3 + 1, "切后台：立刻直接存，不再等", "saves=" + (e.metaSaves() - b3) + " direct=" + (e.metaDirect() - d3));
    ok(e.L().fileSavePending() === false, "排着的那次取消了");
    Object.defineProperty(e.doc, "visibilityState", { configurable: true, get: () => "visible" });
    e.doc.dispatchEvent(new W.Event("visibilitychange")); await tick(DELAY + 200);
    ok(e.metaSaves() === b3 + 1, "切回前台：没有多存");

    section("换聊天");
    { const s = e.L().state(); s.gossip.msgs.push({ r: "u", t: "换聊天前最后一句", at: Date.now(), f: 1 }); e.L().saveState(s); }
    const b4 = e.metaSaves();
    const lastRev = e.meta().rev;
    e.switchChat("other-chat", {}); await tick(DELAY + 400);
    ok(e.metaSaves() === b4, "上一把排着的那次作废，不会拿去存新聊天", "saves=" + (e.metaSaves() - b4));
    ok(e.L().state().gossip.msgs.length === 0, "新聊天的蛐蛐是空的");
    // 回到原来那把：酒馆从文件里读回来的是没带最后一句的旧版
    const stale = JSON.parse(JSON.stringify(e.mirror()["load-test"])); stale.gossip.msgs.pop(); stale.rev = lastRev - 5000;
    e.switchChat("load-test", { arrebol_d_lamp: stale }); await tick(300);
    const back = e.L().state();
    ok(back.gossip.msgs.length === 9 && back.gossip.msgs[8].t === "换聊天前最后一句", "回来：文件比镜像旧，用镜像，最后一句还在", back.gossip.msgs.length + " / " + (back.gossip.msgs[back.gossip.msgs.length - 1] || {}).t);
    ok(e.meta().gossip.msgs.length === 9, "并且写回了聊天的内存记录");
    await tick(DELAY + 300);
    ok(e.metaSaves() === b4 + 1, "补存一次回文件", "saves=" + (e.metaSaves() - b4));

    section("镜像不比文件新就不动");
    // 文件更新（比如在另一台设备上聊过）：以文件为准
    const newer = JSON.parse(JSON.stringify(e.mirror()["load-test"])); newer.gossip.msgs = gmsgs(4); newer.rev = Date.now() + 100000;
    e.switchChat("load-test", { arrebol_d_lamp: newer }); await tick(300);
    ok(e.L().state().gossip.msgs.length === 4, "文件更新：用文件的");
    // 老记录两边都没有新旧记号：照旧以文件为准
    let e3 = build({ meta: { arrebol_d_lamp: { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(6), at: 5 } } }, ls: { "load-test": { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(2), at: 3 } } } });
    await boot(e3);
    ok(e3.L().state().gossip.msgs.length === 6, "升级前的老记录（两边都没记号）：照旧用文件的");
    ok(e3.metaSaves() === 0, "只是打开看看：一次都不存", String(e3.metaSaves()));
    // 文件里压根没有、只有镜像：照旧用镜像
    let e4 = build({ ls: { "load-test": { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(3), at: 3 } } } });
    await boot(e4);
    ok(e4.L().state().gossip.msgs.length === 3, "文件里没有、镜像里有：照旧用镜像");

    // 没更新的那台设备（老版本）写的文件没有记号，但最后一句的时间更晚：仍以文件为准
    const oldVer = { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(5), at: Date.now() + 200000 } };
    e.switchChat("load-test", { arrebol_d_lamp: oldVer }); await tick(300);
    ok(e.L().state().gossip.msgs.length === 5, "老版本写的文件没有记号、但内容更晚：用文件的");

    section("本机镜像只留最近 8 把聊天");
    const many = {}; for (let i = 0; i < 20; i++) many["chat-" + i] = { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(3), at: 1000 + i } };
    many["chat-thread"] = { v: 1, floor: -1, threads: { "3": { msgs: gmsgs(2), draft: null, at: 5000 } }, gossip: { msgs: [], at: 0 } };
    let e7 = build({ ls: many }); await boot(e7);
    ok(e7.L().mirrorChats === 8, "上限 8 把");
    ok(Object.keys(e7.mirror()).length === 21, "只是打开：镜像原样不动", String(Object.keys(e7.mirror()).length));
    { const s = e7.L().state(); s.gossip.msgs.push({ r: "u", t: "这把聊天的第一句", at: Date.now(), f: 1 }); e7.L().saveState(s); }
    const keys7 = Object.keys(e7.mirror());
    ok(keys7.length === 8, "记一笔以后：镜像收到 8 把", String(keys7.length));
    ok(keys7.indexOf("load-test") >= 0, "当前这把一定在");
    ok(keys7.indexOf("chat-thread") >= 0 && keys7.indexOf("chat-19") >= 0 && keys7.indexOf("chat-14") >= 0, "留下的是最近聊过的（按最后一句的时间，改稿对话也算）", keys7.join(","));
    ok(keys7.indexOf("chat-13") < 0 && keys7.indexOf("chat-0") < 0, "更早的清掉了");
    ok(e7.meta().gossip.msgs.length === 1, "当前聊天的记录不受影响");

    section("对话区只画最近 40 句");
    let e5 = build({ meta: { arrebol_d_lamp: { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(120), at: 5 } } } });
    await boot(e5);
    const W5 = e5.win, P5 = s => e5.doc.querySelector("#adr048-popup-body " + s);
    const bubbles = () => P5("#adr044-lamp-thread").querySelectorAll(".adr-lamp-msg").length;
    ok(e5.L().threadShow === 40, "上限 40 句");
    ok(bubbles() === 40, "120 句的记录：对话区只画了 40 个气泡", String(bubbles()));
    const more = () => P5("#adr044-lamp-thread #adr044-lamp-thread-more");
    ok(more() && more().textContent.indexOf("前面还有 80 句") >= 0, "顶上一行说前面还有 80 句", more() ? more().textContent : "没有");
    ok(P5("#adr044-lamp-thread").textContent.indexOf("第119句") >= 0 && P5("#adr044-lamp-thread").textContent.indexOf("第79句") < 0, "画的是最近的 40 句（第 80 到 119）");
    ok(P5("#adr044-lamp-topline").textContent.indexOf("聊了 120 句") >= 0, "顶上那行的总数还是 120 句", P5("#adr044-lamp-topline").textContent);
    const drawer = e5.doc.querySelector("#adr044-drawer #adr044-lamp-thread");
    ok(!drawer || drawer.querySelectorAll(".adr-lamp-msg").length === 40, "抽屉那一份也只画 40 句");
    click(W5, more()); await tick(150);
    ok(bubbles() === 120, "点开：120 句全画出来", String(bubbles()));
    ok(more() && more().textContent.indexOf("只看最近 40 句") >= 0, "那一行变成「只看最近 40 句」", more() ? more().textContent : "没有");
    click(W5, more()); await tick(150);
    ok(bubbles() === 40, "再点：收回 40 句");
    // 发给她的历史一句不少
    P5("#adr044-lamp-input").value = "新的一句"; click(W5, P5("#adr044-lamp-send")); await tick(400);
    const sent = e5.calls[e5.calls.length - 1].body.messages;
    ok(sent.length === 1 + 121, "发给她的历史是全的：120 句旧的 + 这一句", String(sent.length));
    ok(bubbles() === 40 && more().textContent.indexOf("前面还有 82 句") >= 0, "来回一句以后还是只画 40 句，前面 82 句", bubbles() + " / " + more().textContent);
    // 不到 40 句没有那一行
    let e6 = build({ meta: { arrebol_d_lamp: { v: 1, floor: -1, threads: {}, gossip: { msgs: gmsgs(40), at: 5 } } } });
    await boot(e6);
    ok(e6.doc.querySelectorAll("#adr048-popup-body #adr044-lamp-thread .adr-lamp-msg").length === 40 && !e6.doc.querySelector("#adr048-popup-body #adr044-lamp-thread-more"), "正好 40 句：全画，没有那一行");
    // 点开全看以后换聊天，收回
    click(W5, more()); await tick(100);
    e5.L().onChatChanged(); await tick(100);
    ok(bubbles() === 40, "换聊天以后回到只画 40 句");

    // v1.59.0 带多少轮自己订：存和带分开，填小了只是少带，记录一条不删
    section("带多少轮自己订");
    const goss = (msgs, st) => build({ settings: Object.assign({ lampMode: "gossip" }, st || {}), meta: { arrebol_d_lamp: { v: 1, floor: -1, threads: {}, gossip: { msgs, at: 5 } } } });
    const e8 = goss(gmsgs(800)); await boot(e8);   // 400 轮
    const W8 = e8.win, P8 = s => e8.doc.querySelector("#adr048-popup-body " + s);
    const say8 = async t => { await tick(60); P8("#adr044-lamp-input").value = t; click(W8, P8("#adr044-lamp-send")); await tick(300); return e8.calls[e8.calls.length - 1].body.messages; };
    const box = P8("#adr044-lamp-gossip-rounds"), note = () => P8("#adr044-lamp-rounds-note").textContent;
    const setBox = async v => { box.value = v; box.dispatchEvent(new W8.Event("change", { bubbles: true })); await tick(80); };
    ok(box && box.value === "150" && !!e8.doc.querySelector("#adr044-drawer #adr044-lamp-gossip-rounds"), "素材一节里有格子，默认 150，抽屉和浮窗都有", box ? box.value : "没有");
    ok(note().indexOf("存着 400 轮") >= 0 && note().indexOf("最近 150 轮") >= 0 && note().indexOf("250 轮") >= 0, "格子底下说清存了几轮、带几轮、几轮看不到", note());
    let m8 = await say8("默认");
    ok(m8.length === 1 + 300 + 1 && m8[1].content.indexOf("第500句") >= 0 && m8[m8.length - 1].content.indexOf("默认") >= 0, "默认：最近 150 轮 + 你刚说的这句", m8.length + " / " + m8[1].content);
    ok(m8[1].role === "user" && m8[1].content.indexOf("（剧情现在在 #1）") === 0, "带的第一句是你说的，前面照样标剧情在哪一楼", m8[1].content);
    ok(e8.meta().gossip.msgs.length === 802 && e8.meta().gossip.msgs[0].t === "第0句", "超过 300 条：最早的一条也没删", String(e8.meta().gossip.msgs.length));
    await setBox("3");
    ok(e8.st().lampGossipRounds === 3 && e8.doc.querySelector("#adr044-drawer #adr044-lamp-gossip-rounds").value === "3", "填 3：存下，另一份面板跟着变");
    m8 = await say8("少带点");
    ok(m8.length === 1 + 6 + 1, "填 3：只带最近 3 轮 + 这一句", String(m8.length));
    ok(e8.meta().gossip.msgs.length === 804, "填小了只是少带，记录不删", String(e8.meta().gossip.msgs.length));
    await setBox("0");
    m8 = await say8("全带");
    ok(m8.length === 1 + 804 + 1 && m8[1].content.indexOf("第0句") >= 0, "再填 0：全部带上，最早那句回来了", String(m8.length));
    ok(note().indexOf("全带上") >= 0, "底下那行跟着改口", note());
    await setBox("");
    ok(e8.st().lampGossipRounds === 150 && box.value === "150", "清空格子：回到默认 150，不会变成全带", String(e8.st().lampGossipRounds));
    await setBox("-5"); ok(e8.st().lampGossipRounds === 150, "填负数：回到默认");
    await setBox("2.7"); ok(e8.st().lampGossipRounds === 2, "填小数：取整");
    await e8.L().autoQuip("test", true); await tick(60);
    m8 = e8.calls[e8.calls.length - 1].body.messages;
    ok(m8.length === 1 + 4 + 1 && m8[5].content.indexOf("【自动蛐蛐】") >= 0, "自动蛐蛐也照这个数带", String(m8.length));
    const mixed = [{ r: "u", t: "a" }, { r: "a", t: "b" }, { r: "n", t: "落地" }, { r: "a", t: "c", auto: true }, { r: "u", t: "没等到回答" }, { r: "u", t: "d" }, { r: "a", t: "e" }, { r: "u", t: "刚说的" }];
    const pick = n => e8.L().recentRounds(mixed, n).filter(x => x.r !== "n").map(x => x.t).join();
    ok(pick(1) === "没等到回答,d,e,刚说的" && pick(2) === "c,没等到回答,d,e,刚说的" && pick(3) === "a,b,c,没等到回答,d,e,刚说的" && pick(0) === pick(9), "一轮怎么算：她一句算一轮，自动的也算，没等到回答的并进下一轮", [pick(1), pick(2)].join(" | "));
    e8.L().setMode("edit"); await tick(60);
    ok(P8(".adr-lamp-gossip-only").classList.contains("adr-lamp-hide"), "改稿模式收起这个格子");
    e8.L().setMode("gossip"); await tick(60);
    ok(!P8(".adr-lamp-gossip-only").classList.contains("adr-lamp-hide"), "切回蛐蛐又出来");

    section("记录很长时：点开分批画，镜像看总量");
    const n8 = () => P8("#adr044-lamp-thread").querySelectorAll(".adr-lamp-msg:not(.n)").length, more8 = () => P8("#adr044-lamp-thread #adr044-lamp-thread-more");
    const all8 = e8.meta().gossip.msgs.length;
    ok(more8().textContent.indexOf("再看 300 句") >= 0, "还有很多时写「点开再看 300 句」", more8().textContent);
    click(W8, more8()); await tick(120);
    ok(P8("#adr044-lamp-thread").textContent.indexOf("第0句") < 0 && n8() > 300 && n8() <= 340 && more8().textContent.indexOf("前面还有 " + (all8 - 340)) >= 0, "点一下多画 300 句", n8() + " / " + more8().textContent);
    click(W8, more8()); await tick(120); click(W8, more8()); await tick(120);
    ok(P8("#adr044-lamp-thread").textContent.indexOf("第0句") >= 0 && more8().textContent.indexOf("只看最近 40 句") >= 0, "点到头：最早那句看得到，那一行变成收回");
    click(W8, more8()); await tick(120);
    ok(n8() <= 40, "再点收回 40 句", String(n8()));
    const mk = (n, at) => ({ v: 1, rev: at, floor: -1, threads: {}, gossip: { msgs: gmsgs(n), at } });
    const all = { old: mk(1000, 10), mid: mk(1000, 20), fresh: mk(900, 30), cur: mk(500, 5) };
    e8.L().pruneMirror(all, "cur");
    ok(Object.keys(all).sort().join() === "cur,fresh,mid" , "镜像总量超了：从最久没聊的清起，当前这把一定留", Object.keys(all).join());
    const big = { cur: mk(5000, 5), other: mk(10, 30) };
    e8.L().pruneMirror(big, "cur");
    ok(Object.keys(big).join() === "cur" && big.cur.gossip.msgs.length === 5000, "当前这把再长也整份留");

    section("不出错");
    [e, e3, e4, e5, e6, e7, e8].forEach((x, i) => ok(x.logs.filter(l => l.indexOf("ERR ") === 0).length === 0, "第 " + (i + 1) + " 台全程没有 console.error", x.logs.filter(l => l.indexOf("ERR ") === 0).slice(0, 2).join(" | ")));

    console.log("\n" + "═".repeat(32));
    console.log("通过 " + PASS + " · 失败 " + FAIL);
    if (FAIL) { console.log("失败项：\n  - " + failures.join("\n  - ")); process.exit(1); }
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
