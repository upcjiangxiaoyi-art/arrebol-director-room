// v1.56.0 测试：蛐蛐里她替读者写的回复，单独放进一个框。
// 她用 [[回复]]…[[/回复]] 把「可以原样发出去的那段」包起来；面板把标记里的字另摆一处，能复制、能放进酒馆输入框。
// 对话记录一个字不动（下次发给她的仍是带标记的原话），所以上下文不会断。
// 跑法同其余：npm install jsdom && node test_reply.js
const fs = require("fs");
const { JSDOM } = require("jsdom");

const SRC = fs.readFileSync("index.js", "utf8");
const SET_KEY = "arrebol-d-final-v1040-stable-settings";

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));
async function until(f, ms) { const t = Date.now(); while (Date.now() - t < (ms || 15000)) { try { if (f()) return true; } catch (x) {} await tick(15); } return false; }

const ONE = "他这句明显是在试探你。我会这么回——\n[[回复]]\n我把伞往柜台里又推了半寸：「不当就不当。那它为什么在你这儿放了十年？」\n[[/回复]]\n这样把球踢回给他，他躲不掉。";
const TWO = "两条路：\n[[回复]]\n「那我明天再来。」我转身就走，没回头。\n[[/回复]]\n这条是吊着他。\n[[回复]]\n我没接伞，只看着他：「你认得这把伞。」\n[[/回复]]\n这条直接摊牌，我更看好这条。";

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><textarea id=\"send_textarea\"></textarea><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const chat = [], extensionSettings = {}, chatMetadata = opts.meta || {}, handlers = {};
    Object.keys(opts.ls || {}).forEach(k => win.localStorage.setItem(k, opts.ls[k]));
    extensionSettings[SET_KEY] = Object.assign({
        activeTab: "lamp", lampMode: "gossip",
        plotApiEndpoint: "https://plot.example/v1", plotApiKey: "k-plot", plotModel: "plot-model"
    }, opts.settings || {});
    chat.push({ is_user: true, name: "江", mes: "我把伞放在柜台上" });
    chat.push({ is_user: false, name: "沈砚", mes: "<content>「不当。」他把伞推了回来。</content><report>他拒绝收当这把伞。</report>" });

    const calls = [], copied = [];
    let script = () => "嗯。";
    let inputEvents = 0;
    win.SillyTavern = { getContext: () => context };
    win.toastr = { info() {}, success() {}, warning() {}, error() {} };
    win.fetch = async (url, init) => {
        const body = JSON.parse(init.body);
        calls.push({ url: String(url), body });
        const answer = await script(calls.length, body, init.signal);
        if (typeof answer === "number") return { ok: false, status: answer, text: async () => "余额不足" };
        return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: answer } }] }) };
    };
    try { Object.defineProperty(win.navigator, "clipboard", { configurable: true, value: { writeText: async t => { if (opts.clipFail) throw new Error("denied"); copied.push(String(t)); } } }); } catch (e) {}
    const logs = [];
    win.console = { log(...a) { logs.push(a.map(String).join(" ")); }, warn(...a) { logs.push(a.map(String).join(" ")); }, error(...a) { logs.push("ERR " + a.map(String).join(" ")); }, info() {}, debug() {} };
    const context = {
        extensionSettings, chatMetadata, chat,
        chatId: "reply-test", getCurrentChatId: () => "reply-test",
        characters: [{ name: "沈砚", description: "沈砚是城南当铺的少东家，寡言。" }],
        characterId: 0, this_chid: 0, name1: "江", name2: "沈砚",
        saveSettingsDebounced() {}, saveSettings() {}, saveMetadataDebounced() {}, saveMetadata() {},
        saveChat() { return Promise.resolve(); }, updateMessageBlock() {},
        setExtensionPrompt() {}, extensionPrompts: {},
        extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 },
        substituteParams: s => s, reloadCurrentChat() {},
        eventSource: { on(t, f) { (handlers[t] = handlers[t] || []).push(f); }, emit() {} },
        event_types: { APP_READY: "app_ready", MESSAGE_RECEIVED: "message_received", MESSAGE_SENT: "message_sent", CHAT_CHANGED: "chat_changed", MESSAGE_UPDATED: "message_updated" }
    };
    win.eval(SRC);
    win.document.getElementById("send_textarea").addEventListener("input", () => { inputEvents++; });
    return {
        win, doc: win.document, chat, calls, logs, copied, handlers, meta: () => chatMetadata.arrebol_d_lamp,
        st: () => extensionSettings[SET_KEY], setScript(f) { script = f; }, inputEvents: () => inputEvents,
        L: () => win.__adrLampTest
    };
}

const click = (W, el) => el.dispatchEvent(new W.Event("click", { bubbles: true }));

(async () => {
    const e = build();
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(500);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(400);
    const d = e.doc, W = e.win, L = e.L();
    click(W, d.querySelector("#adr048-fab")); await tick(500);
    const P = s => d.querySelector("#adr048-popup-body " + s);
    const D = s => d.querySelector("#adr044-drawer " + s);
    const say = async (text, wait) => { await tick(500); P("#adr044-lamp-input").value = text; click(W, P("#adr044-lamp-send")); await tick(wait || 700); };

    section("切开她的话");
    let segs = L.splitReply(ONE);
    ok(segs.length === 3 && segs[0].k === "t" && segs[1].k === "r" && segs[2].k === "t", "一份回复：前后是聊天的字，中间是回复");
    ok(segs[1].s === "我把伞往柜台里又推了半寸：「不当就不当。那它为什么在你这儿放了十年？」", "标记里的字原样取出来，标记本身和首尾空行不要", segs[1].s);
    ok(L.replyBlocks(TWO).length === 2 && L.replyBlocks(TWO)[1].indexOf("我没接伞") === 0, "两种回法：取出两份，顺序不变");
    ok(L.replyBlocks("就是随便聊聊，没有要写的").length === 0 && L.splitReply("就是随便聊聊").length === 1, "没用标记：整段都是聊天的字");
    ok(L.replyBlocks("［［回复］］全角括号也认［［／回复］］")[0] === "全角括号也认", "全角方括号和全角斜杠也认");
    ok(L.replyBlocks("[[ 回复 ]]\n标记里带空格\n[[ / 回复 ]]")[0] === "标记里带空格", "标记里带空格也认");
    ok(L.replyBlocks("先说两句\n[[回复]]\n写到一半还没关")[0] === "写到一半还没关", "开了没关（流式到一半、或她忘了关）：到文末为止");
    segs = L.splitReply("[[回复]]第一份\n[[回复]]第二份[[/回复]]尾巴");
    ok(segs.map(x => x.k + ":" + x.s).join("|") === "r:第一份|r:第二份|t:尾巴", "第一份没关就开了第二份：在第二个开标记处替它关上，不吞成一份", segs.map(x => x.k + ":" + x.s).join("|"));
    ok(L.splitReply("多出来一个关标记[[/回复]]后面的字").map(x => x.k).join("") === "tt", "多出来的关标记：丢掉标记本身，字都留着");
    ok(L.replyBlocks("[[回复]]   \n  [[/回复]]").length === 0, "标记里是空的：不算一份回复");
    ok(L.splitReply(null).length === 0 && L.splitReply("").length === 0, "空的不炸");
    ok(L.replyBlocks("[[动笔]]").length === 0, "改稿的 [[动笔]] 不会被当成回复标记");

    section("面板");
    ok(!!P("#adr044-lamp-reply-wrap") && !!D("#adr044-lamp-reply-wrap"), "抽屉与浮窗的掌灯页里各有一个回复框");
    ok(P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide") && D("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide"), "她还没替你写过：框不露面");
    ok(!!P("#adr044-lamp-reply-copy") && !!P("#adr044-lamp-reply-input") && !!P("#adr044-lamp-reply-next"), "三枚按钮都在：复制、放进输入框、换一个回法");
    ok(!!P("#adr044-lamp-draft-wrap") && !!P("#adr044-lamp-apply"), "改稿那一块原样还在");

    section("她替你写了一份");
    e.setScript(() => ONE);
    await say("这句怎么回，你帮我写");
    ok(e.calls.length === 1, "发出去一次");
    const sys = e.calls[0].body.messages[0].content;
    ok(sys.indexOf("【替读者写的回复怎么交 · 这一段由系统接管】") > 0 && sys.indexOf("[[回复]]\n这里只放回复本身\n[[/回复]]") > 0, "蛐蛐的系统提示里带着怎么交回复的规矩");
    ok(sys.indexOf("没有在替读者写回复的时候，不要用这对标记") > 0 && sys.indexOf("写在标记外面") > 0, "规矩写明：解释写在标记外面；不写回复时不用标记");
    ok(!P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide") && !D("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide"), "两套面板的回复框都露面了");
    const R1 = "我把伞往柜台里又推了半寸：「不当就不当。那它为什么在你这儿放了十年？」";
    ok(P("#adr044-lamp-reply").value === R1 && D("#adr044-lamp-reply").value === R1, "框里只有回复本身：没有她的解释，没有标记", P("#adr044-lamp-reply").value);
    ok(P("#adr044-lamp-reply-label").textContent === "✉️ 小红霞替你写的回复 · 能改两笔再复制", "标签说清楚这是什么", P("#adr044-lamp-reply-label").textContent);
    ok(P("#adr044-lamp-reply-next").classList.contains("adr-lamp-hide"), "只有一个回法：「换一个回法」不露面");
    const bubbles = P("#adr044-lamp-thread").querySelectorAll(".adr-lamp-msg.a");
    const last = bubbles[bubbles.length - 1];
    ok(last.querySelectorAll(".adr-lamp-reply").length === 1 && last.textContent.indexOf("[[") < 0 && last.textContent.indexOf("他这句明显是在试探你") >= 0 && last.textContent.indexOf("这样把球踢回给他") > 0, "气泡里：回复画成一张小卡，标记不显示，她的闲聊照旧");
    ok(e.meta().gossip.msgs[1].t === ONE, "对话记录里存的是她的原话，一个字没动（标记也在）");

    section("上下文不断");
    e.setScript(() => "他要是不接，你就走，别回头。");
    await say("他要是不接呢");
    const hist = e.calls[1].body.messages;
    ok(hist.some(m => m.role === "assistant" && m.content === ONE), "下一句发给她的历史里，上一条是带标记的整段原话——她记得自己替你写过什么");
    ok(P("#adr044-lamp-reply").value === R1 && !P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide"), "她这句只是闲聊没写回复：框里仍摆着最新的那一份，不清空");

    section("框里改两笔");
    const ta = P("#adr044-lamp-reply");
    ta.value = R1 + "（我改的）"; ta.dispatchEvent(new W.Event("input", { bubbles: true })); await tick(30);
    ok(D("#adr044-lamp-reply").value === R1 + "（我改的）", "在浮窗里改的两笔同步到抽屉那一份");
    e.setScript(() => "嗯嗯。");
    await say("好");
    ok(P("#adr044-lamp-reply").value === R1 + "（我改的）", "她又说了一句闲话、面板重画：你改的那两笔没被冲掉");
    ok(e.meta().gossip.msgs[1].t === ONE, "改的两笔不写回对话记录");

    section("复制");
    await tick(500); click(W, P("#adr044-lamp-reply-copy")); await tick(100);
    ok(e.copied.length === 1 && e.copied[0] === R1 + "（我改的）", "复制的是框里此刻的字（含你改的两笔）", JSON.stringify(e.copied));
    ok(P("#adr044-lamp-chat-status").textContent.indexOf("回复已复制 ✓") === 0, "状态行说复制上了", P("#adr044-lamp-chat-status").textContent);

    section("放进酒馆输入框");
    const box = d.getElementById("send_textarea");
    await tick(500); click(W, P("#adr044-lamp-reply-input")); await tick(100);
    ok(box.value === R1 + "（我改的）" && e.inputEvents() === 1, "输入框是空的：直接放进去，并通知酒馆输入框变了");
    ok(P("#adr044-lamp-chat-status").textContent.indexOf("没替你发") > 0, "状态行说明没替你发送", P("#adr044-lamp-chat-status").textContent);
    box.value = "我自己已经打了半句";
    await tick(500); click(W, P("#adr044-lamp-reply-input")); await tick(100);
    ok(box.value === "我自己已经打了半句" && P("#adr044-lamp-chat-status").textContent.indexOf("输入框里已经有字了") === 0, "输入框里有你打的字：第一下不盖，只提醒");
    await tick(500); click(W, P("#adr044-lamp-reply-input")); await tick(100);
    ok(box.value === R1 + "（我改的）", "4 秒内再点一次：才换成这段");

    section("她一次给了两种回法");
    e.setScript(() => TWO);
    await say("给我两个回法");
    ok(P("#adr044-lamp-reply").value === "「那我明天再来。」我转身就走，没回头。", "新的一条有回复：框换成新的第一份（旧的那份和你改的两笔让位）", P("#adr044-lamp-reply").value);
    ok(P("#adr044-lamp-reply-label").textContent.indexOf("（第 1 / 2 个回法）") > 0 && !P("#adr044-lamp-reply-next").classList.contains("adr-lamp-hide"), "标签写着第 1 / 2 个；「换一个回法」露面");
    await tick(500); click(W, P("#adr044-lamp-reply-next")); await tick(100);
    ok(P("#adr044-lamp-reply").value === "我没接伞，只看着他：「你认得这把伞。」" && D("#adr044-lamp-reply").value === P("#adr044-lamp-reply").value, "换一个回法：框里换成第二份，两套面板一起换");
    ok(P("#adr044-lamp-reply-label").textContent.indexOf("（第 2 / 2 个回法）") > 0, "标签跟着变");
    await tick(500); click(W, P("#adr044-lamp-reply-next")); await tick(100);
    ok(P("#adr044-lamp-reply").value.indexOf("「那我明天再来。」") === 0, "再点转回第一份");
    const b2 = P("#adr044-lamp-thread").querySelectorAll(".adr-lamp-msg.a");
    ok(b2[b2.length - 1].querySelectorAll(".adr-lamp-reply").length === 2, "气泡里两张小卡");

    section("改稿模式不摆这个框");
    await tick(500); click(W, P("#adr044-lamp-mode-edit")); await tick(200);
    ok(P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide"), "切到改稿：回复框收起（那边是改整楼，不是替你写回复）");
    await tick(500); click(W, P("#adr044-lamp-mode-gossip")); await tick(200);
    ok(!P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide") && P("#adr044-lamp-reply").value.indexOf("「那我明天再来。」") === 0, "切回蛐蛐：框回来，摆的还是最新那一份");

    section("改稿那边的系统提示没被碰");
    e.st().lampMode = "edit";
    e.setScript(() => "好。");
    await tick(500); click(W, P("#adr044-lamp-mode-edit")); await tick(200);
    await say("这楼哪里不对");
    const sysEdit = e.calls[e.calls.length - 1].body.messages[0].content;
    ok(sysEdit.indexOf("【替读者写的回复怎么交") < 0 && sysEdit.indexOf("【怎么动笔 · 这一段由系统接管】") > 0, "改稿模式的系统提示里没有回复的规矩，[[动笔]] 那一段照旧");

    section("不出错");
    ok(e.logs.filter(l => l.indexOf("ERR ") === 0).length === 0, "全程没有 console.error", e.logs.filter(l => l.indexOf("ERR ") === 0).slice(0, 2).join(" | "));

    // 复制被浏览器拒了：退回选中框里的字
    const e2 = build({ clipFail: true });
    e2.doc.dispatchEvent(new e2.win.Event("DOMContentLoaded")); await tick(500);
    (e2.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(400);
    click(e2.win, e2.doc.querySelector("#adr048-fab")); await tick(500);
    const P2 = s => e2.doc.querySelector("#adr048-popup-body " + s);
    e2.setScript(() => ONE);
    await tick(500); P2("#adr044-lamp-input").value = "帮我回"; click(e2.win, P2("#adr044-lamp-send")); await tick(700);
    await tick(500); click(e2.win, P2("#adr044-lamp-reply-copy")); await tick(150);
    section("浏览器不让自动复制");
    ok(/没复制上，长按框里的字手动复制|回复已复制/.test(P2("#adr044-lamp-chat-status").textContent), "不崩，状态行说清楚怎么办", P2("#adr044-lamp-chat-status").textContent);
    e2.doc.getElementById("send_textarea").remove();
    await tick(500); click(e2.win, P2("#adr044-lamp-reply-input")); await tick(100);
    ok(P2("#adr044-lamp-chat-status").textContent.indexOf("没找到酒馆的输入框") === 0, "找不到酒馆输入框：说清楚，让你先用复制");

    // ==== v1.63.1 关掉再打开、重新载入，框里的字还在；重 roll ====
    const open = async opts => {
        const x = build(opts);
        x.doc.dispatchEvent(new x.win.Event("DOMContentLoaded")); await tick(500);
        (x.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (z) {} }); await tick(400);
        x.reopen = async () => {   // 关掉浮窗再点浮标：浮窗每次都是重新建的
            const old = x.doc.querySelector("#adr048-popup-panel");
            if (old) old.remove();
            click(x.win, x.doc.querySelector("#adr048-fab"));
            await new Promise(r => x.win.setTimeout(r, 40));   // 点一下浮标排两次开窗，排在它们后面
        };
        await x.reopen();
        x.P = s => x.doc.querySelector("#adr048-popup-body " + s);
        x.box = () => x.P("#adr044-lamp-reply").value;
        x.status = () => x.P("#adr044-lamp-chat-status").textContent;
        x.msgs = () => (x.meta() ? x.meta().gossip.msgs : []);
        x.idle = () => until(() => !x.P("#adr044-lamp-send").disabled);
        x.tap = async id => { await tick(460); click(x.win, x.P("#" + id)); await tick(20); };   // 同一枚按钮 450ms 防连点
        x.say = async text => { const n = x.calls.length; x.P("#adr044-lamp-input").value = text; await x.tap("adr044-lamp-send"); await until(() => x.calls.length > n); await x.idle(); };
        x.roll = async () => { const n = x.calls.length; await x.tap("adr044-lamp-reroll"); await until(() => x.calls.length > n); await x.idle(); };
        return x;
    };

    section("关掉浮窗再打开，替你写的回复还在");
    {
        const a = await open();
        a.setScript(() => TWO);
        await a.say("给我两个回法");
        ok(a.box().indexOf("「那我明天再来。」") === 0, "她写好了，框里有字");
        await a.reopen();
        ok(!a.P("#adr044-lamp-reply-wrap").classList.contains("adr-lamp-hide") && a.box().indexOf("「那我明天再来。」") === 0, "关掉再打开：框里的字还在", JSON.stringify(a.box()));
        await a.tap("adr044-lamp-reply-next");
        await a.reopen();
        ok(a.box().indexOf("我没接伞") === 0 && /第 2 \/ 2/.test(a.P("#adr044-lamp-reply-label").textContent), "翻到第二个回法再关：打开还是第二个", a.box());
        a.P("#adr044-lamp-reply").value = "我没接伞。（改过）"; a.P("#adr044-lamp-reply").dispatchEvent(new a.win.Event("input", { bubbles: true }));
        await a.reopen();
        ok(a.box() === "我没接伞。（改过）", "你改的两笔也还在", a.box());
        await a.tap("adr044-lamp-reply-copy"); await tick(30);
        ok(a.copied[a.copied.length - 1] === "我没接伞。（改过）", "复制的就是框里这份");
        await a.tap("adr044-lamp-reply-next"); await a.tap("adr044-lamp-reply-next");
        ok(a.box().indexOf("我没接伞，只看着他") === 0, "翻一圈回来：是她的原话", a.box());
        a.P("#adr044-lamp-reply").value = "切走之前改的"; a.P("#adr044-lamp-reply").dispatchEvent(new a.win.Event("input", { bubbles: true }));
        // Safari 切到后台把页面收走，回来重新载入
        const ls = {}; for (let i = 0; i < a.win.localStorage.length; i++) { const k = a.win.localStorage.key(i); ls[k] = a.win.localStorage.getItem(k); }
        const b = await open({ meta: { arrebol_d_lamp: JSON.parse(JSON.stringify(a.meta())) }, ls });
        ok(b.box() === "切走之前改的" && /第 2 \/ 2/.test(b.P("#adr044-lamp-reply-label").textContent), "整个页面重新载入：还是第二个回法，改的两笔也在", b.box());
        b.setScript(() => ONE);
        await b.say("再写一个");
        ok(b.box() === R1, "她写了新的：换成新的，旧的改动不会盖上来", b.box());
    }

    section("蛐蛐：重 roll");
    {
        const a = await open();
        const btn = a.P("#adr044-lamp-reroll");
        ok(!!btn && !!a.doc.querySelector("#adr044-drawer #adr044-lamp-reroll"), "浮窗和抽屉里都有「重 roll」");
        await a.tap("adr044-lamp-reroll");
        ok(a.calls.length === 0 && /还没/.test(a.status()), "还没聊过：不发请求，说一声", a.status());

        // 胡言乱语：换掉这一句
        a.setScript(() => "锟斤拷锟斤拷");
        await a.say("他是不是心虚");
        const firstHist = JSON.stringify(a.calls[0].body.messages);
        a.setScript(() => ONE);
        await a.roll();
        ok(a.msgs().length === 2 && a.msgs()[0].t === "他是不是心虚" && a.msgs()[1].t === ONE, "她胡说了一句：原地换成新的，你那句不用重打、也不重复", JSON.stringify(a.msgs().map(m => m.r + m.t.slice(0, 8))));
        ok(JSON.stringify(a.calls[1].body.messages) === firstHist, "重 roll 发出去的和第一次一模一样：那句胡话不会带给她看");
        ok(a.box() === R1, "新的一句里有回复：框里跟着换", a.box());

        // 还在说的时候
        let release; a.setScript(() => new Promise(r => { release = () => r("新的一句"); }));
        await a.tap("adr044-lamp-reroll"); await until(() => a.calls.length === 3);
        ok(a.P("#adr044-lamp-reroll").disabled && a.P("#adr044-lamp-thread").textContent.indexOf("他这句明显是在试探你") < 0, "正在重说：按钮按不动，旧的那句先收起来");
        ok(a.msgs()[1].t === ONE, "新的没到之前，旧的还存着");
        release(); await a.idle();
        ok(a.msgs().length === 2 && a.msgs()[1].t === "新的一句", "到了才换");

        // 重 roll 的时候没钱了
        a.setScript(() => 402);
        await a.roll();
        ok(a.msgs().length === 2 && a.msgs()[1].t === "新的一句" && a.P("#adr044-lamp-thread").textContent.indexOf("新的一句") >= 0 && /原来那句还在/.test(a.status()), "重 roll 时没钱了：原来那句不丢", a.status());
        // 重 roll 到一半打断
        a.setScript((n, b, signal) => new Promise((res, rej) => { if (signal) signal.addEventListener("abort", () => { const x = new Error("aborted"); x.name = "AbortError"; rej(x); }); }));
        const n0 = a.calls.length;
        await a.tap("adr044-lamp-reroll"); await until(() => a.calls.length > n0); await a.tap("adr044-lamp-stop"); await a.idle();
        ok(a.msgs().length === 2 && a.msgs()[1].t === "新的一句" && /原来那句还在/.test(a.status()), "重 roll 到一半打断：原来那句也不丢", a.status());

        // 你说完她没接上（没钱了）
        a.setScript(() => 402);
        await a.say("那他还会来吗");
        ok(a.msgs().length === 3 && a.msgs()[2].r === "u" && /没接上/.test(a.status()) && /重 roll/.test(a.status()), "没钱了没接上：状态行告诉你可以重 roll", a.status());
        a.setScript(() => "会来的。");
        await a.roll();
        ok(a.msgs().length === 4 && a.msgs()[2].t === "那他还会来吗" && a.msgs()[3].t === "会来的。", "充好钱点重 roll：接着答你那句，不用重打", JSON.stringify(a.msgs().map(m => m.r + m.t.slice(0, 8))));
        const h = a.calls[a.calls.length - 1].body.messages;
        ok(h[h.length - 1].role === "user" && h[h.length - 1].content.split("那他还会来吗").length === 2, "发出去的最后一句是你的，只有一遍");

        // 剧情又往前走了，重 roll 的还是当时那一楼
        a.chat.push({ is_user: true, name: "江", mes: "我走了" }, { is_user: false, name: "沈砚", mes: "<content>第二天，雪停了。</content><report>雪停了。</report>" });
        a.setScript(() => "他明天准来。");
        await a.roll();
        ok(/【本篇原文 · #1 /.test(JSON.stringify(a.calls[a.calls.length - 1].body.messages[0])) && a.msgs()[3].f === 1, "又出了新楼才重 roll：她看的还是你问那句时的那一楼");
    }

    section("自动蛐蛐的那句也能重 roll");
    {
        const a = await open({ settings: { lampAutoQuip: true } });
        a.setScript(() => "@@##乱码");
        await a.L().autoQuip("t", true);
        ok(a.msgs().length === 2 && a.msgs()[1].auto === true, "她自己来了一句");
        a.setScript(() => "他肯定认得这把伞！");
        await a.tap("adr044-lamp-reroll"); await until(() => a.msgs()[1].t === "他肯定认得这把伞！");
        ok(a.msgs().length === 2 && a.msgs()[1].auto === true && a.msgs()[1].t === "他肯定认得这把伞！" && a.msgs()[0].r === "n", "原地换掉，不多出一条", JSON.stringify(a.msgs()));
        ok(JSON.stringify(a.calls[1].body.messages) === JSON.stringify(a.calls[0].body.messages), "发出去的和第一次一样，乱码不带给她看");
        const pop = a.doc.querySelector("#adr044-auto-trigger-popup");
        ok(!!pop && pop.textContent.indexOf("他肯定认得这把伞！") >= 0 && pop.textContent.indexOf("乱码") < 0, "小窗里那句也跟着换", pop && pop.textContent);
        // 自动蛐蛐没钱了，留下一行 📵
        a.chat.push({ is_user: true, name: "江", mes: "我走了" }, { is_user: false, name: "沈砚", mes: "<content>第二天，雪停了。</content>" });
        a.setScript(() => 402);
        await a.L().autoQuip("t", true);
        ok(a.msgs().length === 3 && /📵/.test(a.msgs()[2].t), "没钱了：记一行没发出来");
        await a.tap("adr044-lamp-reroll"); await until(() => a.calls.length === 4 && !/在看/.test(a.status()));
        ok(a.msgs().filter(m => /📵/.test(m.t)).length === 1, "还是没钱：不会堆出一串 📵", JSON.stringify(a.msgs().map(m => m.t)));
        a.setScript(() => "雪都停了，他还不来？");
        await a.tap("adr044-lamp-reroll"); await until(() => a.msgs().some(m => m.t === "雪都停了，他还不来？"));
        ok(!a.msgs().some(m => /📵/.test(m.t)) && a.msgs()[a.msgs().length - 1].f === 3, "充好钱重 roll：来了，那行 📵 收掉", JSON.stringify(a.msgs().map(m => m.t)));
        await a.tap("adr044-lamp-mode-edit");
        ok(a.P("#adr044-lamp-reroll").classList.contains("adr-lamp-hide"), "改稿模式里不露面");
    }

    console.log("\n" + "═".repeat(32));
    console.log("通过 " + PASS + " · 失败 " + FAIL);
    if (FAIL) { console.log("失败项：\n  - " + failures.join("\n  - ")); process.exit(1); }
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
