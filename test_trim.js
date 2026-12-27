// v1.60.0 测试：正文聊天只带最近几轮。酒馆生成前把副本交过来，从前面减；聊天本身一条不动。
// 跑法同其余：npm install jsdom && node test_trim.js
const fs = require("fs");
const { JSDOM } = require("jsdom");
const SRC = fs.readFileSync("index.js", "utf8");
const MANIFEST = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const SET_KEY = "arrebol-d-final-v1040-stable-settings";
const FAST = 5;

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));
const U = t => ({ is_user: true, name: "江", mes: t }), A = t => ({ is_user: false, name: "沈砚", mes: t });
// 开场白 + n 个来回
const story = n => { const c = [A("开场白")]; for (let i = 1; i <= n; i++) c.push(U("我" + i), A("他" + i)); return c; };

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><textarea id=\"send_textarea\"></textarea><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const rT = win.setTimeout.bind(win);
    win.setTimeout = (fn, ms, ...a) => rT(fn, Math.max(0, Math.round((ms || 0) / FAST)), ...a);
    const extensionSettings = {}, handlers = {}, logs = [];
    extensionSettings[SET_KEY] = Object.assign({}, opts.settings || {});
    const context = {
        extensionSettings, chatMetadata: {}, chat: opts.chat || story(10), chatId: "trim-test", getCurrentChatId: () => "trim-test",
        characters: [{ name: "沈砚", description: "少东家" }], characterId: 0, this_chid: 0, name1: "江", name2: "沈砚",
        saveSettingsDebounced() {}, saveSettings() {}, saveMetadataDebounced() {}, saveMetadata() {},
        setExtensionPrompt() {}, extensionPrompts: {}, extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 },
        substituteParams: s => s, reloadCurrentChat() {},
        eventSource: { on(t, f) { (handlers[t] = handlers[t] || []).push(f); }, emit() {} },
        event_types: { APP_READY: "app_ready", MESSAGE_RECEIVED: "message_received", MESSAGE_SENT: "message_sent", CHAT_CHANGED: "chat_changed" }
    };
    win.SillyTavern = { getContext: () => context };
    win.toastr = { info() {}, success() {}, warning() {}, error() {} };
    win.fetch = async () => ({ ok: true, status: 200, text: async () => "{}" });
    win.console = { log() {}, warn(...a) { logs.push(a.map(String).join(" ")); }, error(...a) { logs.push("ERR " + a.map(String).join(" ")); }, info() {}, debug() {} };
    win.eval(SRC);
    const st = () => extensionSettings[SET_KEY];
    return {
        win, doc: win.document, context, handlers, logs, st,
        // 照酒馆的做法：隐藏楼先滤掉，再把副本交给 manifest 里写的那个函数
        send(type, chat) {
            const core = (chat || context.chat).filter(m => !m.is_system || (m.extra && m.extra.tool_invocations)).map((m, index) => Object.assign({}, m, { index }));
            win[MANIFEST.generate_interceptor](core, 100000, () => { throw new Error("不该中止生成"); }, type);
            return core.map(m => m.mes);
        }
    };
}
async function boot(e) {
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(500);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(500);
    e.doc.querySelector("#adr048-fab").dispatchEvent(new e.win.Event("click", { bubbles: true })); await tick(400);
}

(async () => {
    const e = build(); await boot(e);
    const P = s => e.doc.querySelector("#adr048-popup-body " + s), D = s => e.doc.querySelector("#adr044-drawer " + s);
    const box = () => P("#adr044-main-rounds"), note = () => P("#adr044-main-rounds-note").textContent;
    const set = async v => { box().value = v; box().dispatchEvent(new e.win.Event("change", { bubbles: true })); await tick(40); };
    const full = e.context.chat.map(m => m.mes);
    const sending = e.context.chat.concat([U("刚发的")]);

    section("不填就不插手");
    ok(typeof e.win[MANIFEST.generate_interceptor] === "function", "manifest 里写的那个函数在");
    ok(e.st().mainChatRounds === 0 && box().value === "0" && D("#adr044-main-rounds").value === "0", "默认 0，浮窗和抽屉都有格子");
    ok(e.send("normal", sending).length === 22, "默认：一条不少", String(e.send("normal", sending).length));
    ok(note().indexOf("现在每次全带（这把聊天 11 轮）") === 0, "底下那行说现在全带", note());

    section("填 3：只带最近 3 轮");
    await set("3");
    ok(e.st().mainChatRounds === 3 && D("#adr044-main-rounds").value === "3", "存下，另一份面板跟着变");
    ok(e.send("normal", sending).join() === "我8,他8,我9,他9,我10,他10,刚发的", "发消息：3 轮 + 刚发的这句", e.send("normal", sending).join());
    ok(e.context.chat.map(m => m.mes).join() === full.join(), "聊天本身一条没少");
    ok(note().indexOf("只带最近 3 轮") > 0 && note().indexOf("更早的 8 轮") > 0, "底下那行说清丢了几轮", note());
    ok(e.send("swipe", e.context.chat.slice(0, -1)).join() === "我7,他7,我8,他8,我9,他9,我10", "重 roll：正在重写的那楼不算，照样 3 轮");
    ok(e.send("continue").join() === "我7,他7,我8,他8,我9,他9,我10,他10", "继续：正在接着写的那楼不算，照样 3 轮", e.send("continue").join());
    ok(e.send("impersonate").join() === "我8,他8,我9,他9,我10,他10", "替我说：也照这个数");
    ok(e.send("quiet", sending).length === 22, "后台静默生成（自带的总结）不减");

    section("一轮怎么算");
    const odd = [A("a0"), U("u1"), U("u2"), A("a1"), Object.assign(A("旁白"), { extra: { type: "narrator" } }), Object.assign(A("藏楼"), { is_system: true }), U("u3"), A("a2"),
        Object.assign(A("工具"), { is_system: true, extra: { tool_invocations: [{}] } }), U("现在")];
    ok(e.send("normal", odd).length === 9, "不到 3 轮：全带（隐藏楼酒馆本来就不发）", String(e.send("normal", odd).length));
    await set("1"); ok(e.send("normal", odd).join() === "旁白,u3,a2,工具,现在", "旁白、工具记录不占轮数", e.send("normal", odd).join());
    await set("2"); ok(e.send("normal", odd).join() === "u1,u2,a1,旁白,u3,a2,工具,现在", "你连着说的两句并成一轮", e.send("normal", odd).join());

    section("格子乱填、暂停、换回来");
    await set("11"); ok(e.send("normal", sending).length === 22 && note().indexOf("还没超过 11 轮") > 0, "没超过：全带", note());
    for (const [v, want] of [["", 0], ["-4", 0], ["2.9", 2], ["0", 0]]) { await set(v); ok(e.st().mainChatRounds === want && box().value === String(want), "填「" + v + "」存成 " + want, String(e.st().mainChatRounds)); }
    ok(e.send("normal", sending).length === 22, "填回 0：又全带上");
    await set("3"); e.st().masterEnabled = false;
    ok(e.send("normal", sending).length === 22, "小红霞暂停着：不插手");
    e.st().masterEnabled = true;
    e.context.chat.push(U("新的"), A("新楼")); (e.handlers["message_received"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(400);
    ok(note().indexOf("这把聊天 12 轮") === 0, "新楼落地，底下那行跟着数", note());
    e.context.chat = story(1); (e.handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(500);
    ok(note().indexOf("这把聊天 2 轮") === 0, "换聊天，底下那行跟着换", note());
    ok(e.send("normal", []).length === 0, "空聊天不出错");

    section("掌灯读多少楼：出厂值和界面写的一致");
    ok(e.st().lampSummaryFloors === 0, "新装的：0 = 全部", String(e.st().lampSummaryFloors));
    const e2 = build({ settings: { lampSummaryFloors: 60 } }); await boot(e2);
    ok(e2.st().lampSummaryFloors === 60, "以前存过 60 的不动它");

    section("不出错");
    [e, e2].forEach((x, i) => ok(x.logs.filter(l => l.indexOf("ERR ") === 0 || l.indexOf("trim failed") >= 0).length === 0, "第 " + (i + 1) + " 台全程没有报错", x.logs.slice(0, 2).join(" | ")));

    console.log("\n" + "═".repeat(32));
    console.log("通过 " + PASS + " · 失败 " + FAIL);
    if (FAIL) { console.log("失败项：\n  - " + failures.join("\n  - ")); process.exit(1); }
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
