// v1.55.0 测试：心结。情感页里独立的可选板块：每隔几楼看一眼，只说感情——该憋住憋住，该说出口说出口；
// 自己的贴耳格、自己的聊天级记录，每次都带一句「这是小说创作」的固定提醒。
// 跑法同其余：npm install jsdom && node test_knot.js
const fs = require("fs");
const { JSDOM } = require("jsdom");

const SRC = fs.readFileSync("index.js", "utf8");
const SET_KEY = "arrebol-d-final-v1040-stable-settings";
const EP = "ARREBOL_D_KNOT";

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));

const HOLD = "【判断】憋住\n【心结】他想问那晚她为什么没来，但只会绕着说；她一接话他就岔开去倒茶。别让他先低头。\n【走到哪】他还不肯承认自己在等她。";
const RELEASE = "【判断】放出来\n【心结】憋了三年的那句话，这一楼让他说出口，说完别找补，别笑着带过去。\n【走到哪】他第一次承认在等她。";
const KEEP = "【判断】顺着走\n【走到哪】两人还僵着，僵得对。";

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const chat = [], extensionSettings = {}, handlers = {};
    let chatMetadata = {};
    let chatId = "knot-test";
    extensionSettings[SET_KEY] = Object.assign({
        activeTab: "emotion",
        emotionApiEndpoint: "https://emo.example/v1", emotionApiKey: "k-emo", emotionModel: "emo-model",
        plotApiEndpoint: "https://plot.example/v1", plotApiKey: "k-plot", plotModel: "plot-model"
    }, opts.settings || {});

    chat.push({ is_user: true, name: "江", mes: "开场白" });
    chat.push({ is_user: false, is_system: true, name: "沈砚", mes: "<content>这楼被藏了，谁也不该读到</content><report>隐藏楼的摘要</report>" });
    chat.push({ is_user: true, name: "江", mes: "我把伞放在柜台上" });
    chat.push({ is_user: false, name: "沈砚", mes: "<content>他的手指在伞柄的刻字上停了很久。</content><report>他认出了伞柄上的刻字。</report>" });
    chat.push({ is_user: true, name: "江", mes: "我问：那晚你为什么没来" });
    chat.push({ is_user: false, name: "沈砚", mes: "<content>他笑了笑，说没关系，都过去了，然后握住了她的手。</content><report>他说都过去了。</report>" });

    const calls = [];
    let script = () => KEEP;
    let hang = null, lastHang = null;
    const eps = {};
    win.SillyTavern = { getContext: () => context };
    win.toastr = { info() {}, success() {}, warning() {}, error() {} };
    win.fetch = async (url, init) => {
        const body = JSON.parse(init.body);
        calls.push({ url: String(url), body, headers: init.headers });
        if (hang) {
            await new Promise((res, rej) => {
                hang.resolve = res;
                if (init.signal) init.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); });
            });
        }
        const answer = script(calls.length, body);
        return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: answer } }] }) };
    };
    const logs = [];
    win.console = { log(...a) { logs.push(a.map(String).join(" ")); }, warn(...a) { logs.push(a.map(String).join(" ")); }, error(...a) { logs.push("ERR " + a.map(String).join(" ")); }, info() {}, debug() {} };

    const context = {
        extensionSettings, chat,
        get chatMetadata() { return chatMetadata; },
        get chatId() { return chatId; }, getCurrentChatId: () => chatId,
        characters: [{ name: "沈砚", description: "沈砚是城南当铺的少东家，寡言，记仇，十年前欠过一条命。" }],
        characterId: 0, this_chid: 0, name1: "江", name2: "沈砚",
        saveSettingsDebounced() {}, saveSettings() {},
        saveMetadataDebounced() {}, saveMetadata() {},
        saveChat() { return Promise.resolve(); },
        updateMessageBlock() {},
        setExtensionPrompt(key, text, pos, depth, scan, role) { eps[key] = { value: String(text || ""), pos, depth, role }; },
        extensionPrompts: eps,
        extensionPromptTypes: { IN_CHAT: 1 }, extensionPromptRoles: { SYSTEM: 0 },
        substituteParams: s => s,
        reloadCurrentChat() {},
        eventSource: { on(t, f) { (handlers[t] = handlers[t] || []).push(f); }, emit() {} },
        event_types: { APP_READY: "app_ready", MESSAGE_RECEIVED: "message_received", MESSAGE_SENT: "message_sent", CHAT_CHANGED: "chat_changed", MESSAGE_UPDATED: "message_updated" }
    };
    win.eval(SRC);
    return {
        win, doc: win.document, chat, calls, logs, context, handlers, eps,
        st: () => extensionSettings[SET_KEY],
        meta: () => chatMetadata,
        ear: () => (eps[EP] ? eps[EP].value : ""),
        setScript(f) { script = f; },
        hangNext() { hang = {}; lastHang = hang; return hang; }, unhang() { hang = null; },
        release() { if (lastHang && typeof lastHang.resolve === "function") lastHang.resolve(); },
        K: () => win.__adrKnotTest,
        fire() { (handlers["message_received"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        switchChat(id, meta) { chatId = id; chatMetadata = meta || {}; (handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        addRound(userText, aiText) {
            chat.push({ is_user: true, name: "江", mes: userText || "我没说话" });
            chat.push({ is_user: false, name: "沈砚", mes: aiText || ("<content>第 " + chat.length + " 楼的正文。</content><report>第 " + chat.length + " 楼的摘要。</report>") });
            return chat.length - 1;
        }
    };
}

const click = (W, el) => el.dispatchEvent(new W.Event("click", { bubbles: true }));
const change = (W, el) => el.dispatchEvent(new W.Event("change", { bubbles: true }));
const isKnot = body => body.messages[0].content.indexOf("情感编辑") >= 0 && body.messages[0].content.indexOf("【判断】顺着走 / 憋住 / 放出来") >= 0;

(async () => {
    const e = build();
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(500);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(400);
    const d = e.doc, W = e.win, K = e.K();
    // 「这一楼还在出字吗」的静默窗口出厂是 4 秒（同一楼字数刚变过就等等）。测试里往楼里直接写字，把窗口调短，别让每一眼都干等。
    try { W.__adrDGenTest.setQuietMs(50); } catch (x) {}
    click(W, d.querySelector("#adr048-fab")); await tick(500);
    const P = s => d.querySelector("#adr048-popup-body " + s);
    const D = s => d.querySelector("#adr044-drawer " + s);

    section("解析");
    let r = K.parse(HOLD);
    ok(r.verdict === "hold" && r.note.indexOf("他想问那晚") === 0 && r.arc === "他还不肯承认自己在等她。", "憋住：三栏都认出来");
    r = K.parse(RELEASE);
    ok(r.verdict === "release" && r.note.indexOf("憋了三年的那句话") === 0, "放出来：该说出口的时候提醒说出口");
    r = K.parse(KEEP);
    ok(r.verdict === "keep" && r.note === "" && r.arc === "两人还僵着，僵得对。", "顺着走：不写给主笔的话，只记走到哪");
    r = K.parse("```\n【判断】憋住（他还没准备好）\n【心结】他会把那句话咽回去。\n```");
    ok(r.verdict === "hold" && r.note === "他会把那句话咽回去。" && r.arc === "", "代码块、判断后面带括号、缺「走到哪」都认");
    r = K.parse("【判断】顺着走\n【心结】其实也没什么要说的");
    ok(r.verdict === "keep" && r.note === "", "判了顺着走还写了心结：按顺着走算，不换稿");
    r = K.parse("顺着走。这段感情走得对。");
    ok(r.verdict === "keep", "没按格式、整段就一句顺着走：当维持");
    r = K.parse("他想靠近，但会先退半步；别让他把话说满。");
    ok(r.verdict === "hold" && r.note === "他想靠近，但会先退半步；别让他把话说满。", "什么标题都没有：整段当成给主笔的话收下");
    r = K.parse("【心结】她嘴上说没事，手上会慢半拍。");
    ok(r.verdict === "hold" && r.note === "她嘴上说没事，手上会慢半拍。", "只有【心结】没有【判断】：也收下");
    let threw = ""; try { K.parse("【判断】憋住\n【走到哪】没写话"); } catch (x) { threw = x.message; }
    ok(/没写给主笔的话/.test(threw), "判了憋住却没写话：不收，说清楚", threw);
    threw = ""; try { K.parse("   "); } catch (x) { threw = x.message; }
    ok(/空的/.test(threw), "空回话不收");
    threw = ""; try { K.parse("【分析】这段戏……\n【建议】多写心理"); } catch (x) { threw = x.message; }
    ok(/没认出【判断】/.test(threw), "别的格式的稿：不硬收", threw);
    ok(K.parse("【判断】憋住\n【心结】" + "长".repeat(900)).note.length === 400, "超长的话截到硬上限");

    section("面板");
    ok(!!D('#adr044-page-emotion [data-drawer-id="knot-main"]') && !!P('#adr048-page-emotion [data-drawer-id="knot-main"]'), "抽屉与浮窗的情感页里各有一格「心结」");
    ok(!D('#adr044-page-plot [data-drawer-id="knot-main"]') && !P('#adr048-page-plot [data-drawer-id="knot-main"]'), "统筹页里没有");
    ok(P('#adr048-page-emotion').firstElementChild.getAttribute("data-drawer-id") === "knot-main" && !P('[data-drawer-id="knot-main"]').open, "排在情感页最上面，默认折着");
    ok(!!P('#adr048-page-emotion [data-drawer-id="api-emotion"]') && !!P("#adr044-emotion-preset") && !!P("#adr044-emotion-generate"), "情感导演原来的 API、预设、分析按钮都还在");
    ok(P("#adr044-knot-enabled") && !P("#adr044-knot-enabled").checked && e.st().knotEnabled !== true, "开关在、默认关");
    ok(P("#adr044-knot-every").value === "3" && P("#adr044-knot-borrow").value === "emotion", "默认每 3 楼看一眼、借情感导演的 API");
    ok(P("#adr044-knot-api-note").textContent === "心结用的 API：借情感导演的 · emo-model", "写明用的是谁的 API", P("#adr044-knot-api-note").textContent);
    ok(P("#adr044-knot-topline").textContent === "心结没开", "状态行：没开");
    ok(P("#adr044-knot-preset").value === "" && P("#adr044-knot-preset-note").textContent === "现在用的是出厂提示词", "提示词留空＝出厂");

    section("默认关：不看、不贴");
    e.fire(); await tick(1500);
    ok(e.calls.length === 0, "没开就不发请求");
    ok(e.ear() === "", "没开，主模型耳边什么都没有");

    section("开了：固定提醒先挂上");
    const en = P("#adr044-knot-enabled"); en.checked = true; change(W, en); await tick(50);
    ok(e.st().knotEnabled === true && D("#adr044-knot-enabled").checked, "勾上存进设置，抽屉那份同步勾上");
    ok(e.ear().indexOf("【心结 · 这一段感情怎么走】\n这是小说创作。") === 0, "还没看第一眼，耳边已经挂着那句固定提醒", e.ear().slice(0, 40));
    ok(e.ear().indexOf("不是谁的伴侣") > 0 && e.ear().indexOf("感情真到了，也让他把话说出口") > 0 && e.ear().indexOf("不影射现实") > 0, "提醒里有三件事：不是伴侣、该说出口就说、不影射现实");
    ok(e.eps[EP].pos === 1 && e.eps[EP].depth === 2 && e.eps[EP].role === 0, "贴在对话里、跟导演稿同一个深度、系统角色");
    ok(!e.eps["ARREBOL_D_DIRECTOR_FLOAT"] || e.eps["ARREBOL_D_DIRECTOR_FLOAT"].value.indexOf("心结") < 0, "用的是自己的贴耳格，没写进导演那一格");
    ok(P("#adr044-knot-topline").textContent.indexOf("下一层楼落地就看第一眼") > 0, "状态行：下一层楼落地就看第一眼", P("#adr044-knot-topline").textContent);

    section("第一眼：憋住");
    e.setScript((n, body) => isKnot(body) ? HOLD : "别的回答");
    e.fire(); await tick(2400);
    ok(e.calls.length === 1 && isKnot(e.calls[0].body), "新楼落地，看了第一眼", "status=" + P("#adr044-knot-status").textContent + " | busy=" + K.run.busy + " | logs=" + e.logs.slice(-3).join(" / "));
    ok(e.calls[0].url.indexOf("https://emo.example/v1") === 0 && e.calls[0].body.model === "emo-model", "走的是情感导演的 API");
    const sys = e.calls[0].body.messages[0].content, usr = e.calls[0].body.messages[1].content;
    ok(sys.indexOf("屏幕前的人是这部小说的读者和合著者，不是角色的恋人") > 0, "提示词：先把立场摆正（文学创作，不是给谁当伴侣）");
    ok(sys.indexOf("感情真的走到了那一步，就提醒角色说出口") > 0 && sys.indexOf("此刻该憋，还是该放") > 0, "提示词：不是只管拦着，该放就放");
    ok(sys.indexOf("只说感情，不说剧情") > 0 && sys.indexOf("不替 user 的角色决定任何感受和行动") > 0, "提示词：只说感情；不替 user 的角色做主");
    ok(sys.indexOf("沈砚是城南当铺的少东家") > 0, "读了角色卡");
    ok(sys.indexOf("[#3 · 沈砚] 他的手指在伞柄的刻字上停了很久。") > 0 && sys.indexOf("[#4 · 用户] 我问：那晚你为什么没来") > 0, "最近几楼读的是原文，不是摘要");
    ok(sys.indexOf("【最新一楼原文 · #5】\n他笑了笑，说没关系，都过去了，然后握住了她的手。") > 0, "最新一楼读原文");
    ok(sys.indexOf("这楼被藏了") < 0 && sys.indexOf("隐藏楼的摘要") < 0, "隐藏楼一个字不读");
    ok(usr.indexOf("（还没有。这是你第一次看这段感情。）") > 0 && usr.indexOf("【此刻挂在主笔耳边的】\n（没有）") > 0, "第一次看：记录是空的");
    ok(e.ear().indexOf("【心结 · 这一段感情怎么走】\n他想问那晚她为什么没来") === 0 && e.ear().indexOf("这是小说创作。") > 0, "那几句挂上了，后面跟着固定提醒");
    ok(e.ear().indexOf("他还不肯承认自己在等她") < 0, "「走到哪」是她给自己看的，不进主模型耳朵");
    const s1 = K.state();
    ok(s1.lastIdx === 5 && s1.earFloor === 5 && s1.earVerdict === "hold" && s1.notes.length === 1 && s1.notes[0].arc === "他还不肯承认自己在等她。", "记进这把聊天自己的记录");
    ok(e.meta().arrebol_d_knot && e.meta().arrebol_d_knot.ear === s1.ear, "记录存在聊天文件里（跟着聊天走）");
    ok(P("#adr044-knot-ear").value === s1.ear && D("#adr044-knot-ear").value === s1.ear, "两套面板的框里都回填了那几句");
    ok(P("#adr044-knot-status").textContent.indexOf("#5：憋住 ✓") > 0 && P("#adr044-knot-status").textContent.indexOf("走到哪：他还不肯承认") > 0, "状态行说清楚判了什么", P("#adr044-knot-status").textContent);
    ok(P("#adr044-knot-log").textContent.indexOf("#5 · 憋住") === 0, "「最近几次」里看得到");

    section("到点才看");
    e.fire(); await tick(1500);
    ok(e.calls.length === 1, "同一版的同一楼不看第二遍");
    e.addRound(); e.fire(); await tick(1500);
    e.addRound(); e.fire(); await tick(1500);
    ok(e.calls.length === 1, "隔了 1、2 楼：还没到点，不看");
    ok(P("#adr044-knot-topline").textContent.indexOf("再过 1 楼看一眼") > 0, "状态行倒数", P("#adr044-knot-topline").textContent);
    ok(e.ear().indexOf("他想问那晚她为什么没来") > 0, "没到点的这几楼，那几句一直挂着");

    section("第二眼：顺着走——不换稿");
    e.setScript((n, body) => isKnot(body) ? KEEP : "别的回答");
    const i11 = e.addRound("我转身要走", "<content>他没有拦她，只是把那把伞又往柜台里推了半寸。</content><report>他没拦她。</report>");
    e.fire(); await tick(2400);
    ok(e.calls.length === 2, "隔了 3 楼：到点，看第二眼");
    const usr2 = e.calls[1].body.messages[1].content;
    ok(usr2.indexOf("#5 憋住：他想问那晚她为什么没来") > 0 && usr2.indexOf("（走到哪：他还不肯承认自己在等她。）") > 0, "她看得见自己上次说了什么、走到哪了");
    ok(usr2.indexOf("【此刻挂在主笔耳边的】\n他想问那晚她为什么没来") > 0, "也看得见此刻挂着的是哪几句");
    ok(e.ear().indexOf("他想问那晚她为什么没来") > 0, "判顺着走：耳边那几句不换");
    const s2 = K.state();
    ok(s2.lastIdx === i11 && s2.earFloor === 5 && s2.notes.length === 2 && s2.notes[1].v === "keep", "记一笔顺着走，从这一楼重新数");
    ok(P("#adr044-knot-status").textContent.indexOf("顺着走，感情走得对，耳边那几句不换") > 0, "状态行说没换", P("#adr044-knot-status").textContent);

    section("第三眼：放出来");
    e.setScript((n, body) => isKnot(body) ? RELEASE : "别的回答");
    e.addRound(); e.addRound(); const i17 = e.addRound();
    e.fire(); await tick(2400);
    ok(e.calls.length === 3, "又隔 3 楼：看第三眼");
    ok(e.ear().indexOf("【心结 · 这一段感情怎么走】\n憋了三年的那句话，这一楼让他说出口") === 0 && e.ear().indexOf("他想问那晚她为什么没来") < 0, "感情到了：换成「说出口」那几句，旧的撤下");
    ok(K.state().earVerdict === "release" && K.state().earFloor === i17, "记成放出来");
    ok(P("#adr044-knot-topline").textContent.indexOf("（放出来）") > 0, "状态行写着这次是放出来");

    section("自己改、撤下");
    const ta = P("#adr044-knot-ear"); ta.value = "她想走，但会在门口多站一会儿。"; change(W, ta); await tick(50);
    ok(e.ear().indexOf("【心结 · 这一段感情怎么走】\n她想走，但会在门口多站一会儿。\n\n这是小说创作。") === 0, "自己改完点别处：按改的贴上");
    ok(D("#adr044-knot-ear").value === "她想走，但会在门口多站一会儿。" && K.state().earVerdict === "", "抽屉那份同步；记成手写");
    click(W, P("#adr044-knot-clear")); await tick(600);
    ok(K.state().ear === "" && e.ear().indexOf("【心结 · 这一段感情怎么走】\n这是小说创作。") === 0, "撤下这几句：只剩固定提醒");
    ok(K.state().notes.length === 3, "撤下不动记录");

    section("现在看一眼");
    e.setScript((n, body) => isKnot(body) ? HOLD : "别的回答");
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1900);
    ok(e.calls.length === 4 && e.ear().indexOf("他想问那晚她为什么没来") > 0, "不到点也能手动看一眼，看完挂上");

    section("出错不乱动");
    e.setScript(() => "【分析】一大段别的东西\n【建议】多写点心理");
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1900);
    ok(e.calls.length === 5 && e.ear().indexOf("他想问那晚她为什么没来") > 0 && K.state().notes.length === 4, "回话认不出来：耳边那几句和记录都不动");
    ok(P("#adr044-knot-status").textContent.indexOf("这一眼没看成") === 0, "状态行报错", P("#adr044-knot-status").textContent);

    section("看的时候楼变了 / 换了聊天：作废");
    e.setScript((n, body) => isKnot(body) ? RELEASE : "别的回答");
    e.hangNext();
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1200);
    ok(e.calls.length === 6 && P("#adr044-knot-now").disabled && !P("#adr044-knot-stop").disabled, "请求挂着：「现在看一眼」灰掉，「打断」亮起");
    const last = e.chat.length - 1;
    e.chat[last].mes = "<content>这一楼被重 roll 了，是完全不同的一段。</content>";
    e.unhang(); e.release(); await tick(600);
    ok(e.ear().indexOf("他想问那晚她为什么没来") > 0 && K.state().notes.length === 4, "回来时那一楼已经不是原来那版：作废，不挂");
    ok(P("#adr044-knot-status").textContent.indexOf("这一眼作废") > 0, "状态行说作废", P("#adr044-knot-status").textContent);

    e.hangNext();
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1200);
    const metaA = e.meta();
    e.switchChat("another-chat", {});
    e.unhang(); e.release(); await tick(1500);
    ok(!e.meta().arrebol_d_knot || !(e.meta().arrebol_d_knot.notes || []).length, "换了聊天：回来的那一眼不写进新聊天");
    ok((metaA.arrebol_d_knot.notes || []).length === 4, "原来那把聊天的记录也没被写乱");
    ok(e.ear().indexOf("【心结 · 这一段感情怎么走】\n这是小说创作。") === 0, "新聊天耳边只有固定提醒，没带上一把聊天的话", e.ear().slice(0, 60));
    ok(P("#adr044-knot-ear").value === "", "面板的框也清成新聊天的");
    e.switchChat("knot-test", metaA); await tick(1500);
    ok(e.ear().indexOf("他想问那晚她为什么没来") > 0 && P("#adr044-knot-ear").value.indexOf("他想问那晚") === 0, "切回来：按这把聊天自己的记录重贴");

    section("打断");
    e.hangNext();
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1200);
    await tick(500); click(W, P("#adr044-knot-stop")); await tick(600);
    e.unhang();
    ok(P("#adr044-knot-status").textContent.indexOf("这一眼打断了") === 0 && !P("#adr044-knot-now").disabled, "打断：耳边那几句没动，按钮放回来", P("#adr044-knot-status").textContent);

    section("总开关与关闭");
    await tick(500); click(W, d.querySelector("#adr044-master-toggle")); await tick(300);
    ok(e.st().masterEnabled === false && e.ear() === "", "「小红霞正在运行」关掉：心结的贴耳格清空");
    ok(P("#adr044-knot-topline").textContent.indexOf("关着，不看也不贴") > 0, "状态行说明原因", P("#adr044-knot-topline").textContent);
    const n0 = e.calls.length;
    e.addRound(); e.addRound(); e.addRound(); e.fire(); await tick(1500);
    ok(e.calls.length === n0, "总开关关着：到点也不看");
    await tick(500); click(W, d.querySelector("#adr044-master-toggle")); await tick(600);
    ok(e.ear().indexOf("他想问那晚她为什么没来") > 0, "再打开：原样贴回来");
    const off = P("#adr044-knot-enabled"); off.checked = false; change(W, off); await tick(50);
    ok(e.ear() === "" && K.state().notes.length === 4, "关掉心结：耳边撤干净，记录留着");

    section("设置");
    const ev = P("#adr044-knot-every"); ev.value = "0"; change(W, ev); await tick(50);
    ok(e.st().knotEvery === 3 && ev.value === "3", "间隔填 0：回到默认 3");
    ev.value = "999"; change(W, ev); await tick(50);
    ok(e.st().knotEvery === 50, "间隔封顶 50");
    ev.value = "1"; change(W, ev); await tick(50);
    ok(K.every() === 1, "间隔 1＝每层都看");
    const bw = P("#adr044-knot-borrow"); bw.value = "plot"; change(W, bw); await tick(50);
    ok(e.st().knotBorrow === "plot" && K.apiCfg().model === "plot-model" && P("#adr044-knot-api-note").textContent === "心结用的 API：借统筹的 · plot-model", "改成借统筹的 API");
    e.st().plotModel = "";
    ok(K.apiNote().indexOf("那边地址或模型还空着") > 0, "借的那边没填：说清楚");
    e.st().plotModel = "plot-model";
    await tick(500); click(W, P("#adr044-knot-preset-fill")); await tick(100);
    ok(e.st().knotPreset === K.preset && P("#adr044-knot-preset").value === K.preset, "「填入出厂来改」：把出厂提示词放进框里");
    const pt = P("#adr044-knot-preset"); pt.value = "你只管一件事：让他别那么快说爱。"; change(W, pt); await tick(50);
    ok(K.presetText() === "你只管一件事：让他别那么快说爱。" && D("#adr044-knot-preset").value === pt.value, "改过的提示词存下、两边同步");
    e.setScript((n, body) => "【判断】憋住\n【心结】他会把话咽回去。");
    await tick(500); click(W, P("#adr044-knot-now")); await tick(1900);
    const lastSys = e.calls[e.calls.length - 1].body.messages[0].content;
    ok(lastSys.indexOf("你只管一件事：让他别那么快说爱。") === 0 && lastSys.indexOf("【判断】顺着走 / 憋住 / 放出来") > 0, "用上了改过的提示词；输出格式仍由代码接上");
    ok(e.calls[e.calls.length - 1].url.indexOf("https://plot.example/v1") === 0, "走的是统筹的 API");
    ok(e.ear() === "", "心结关着时手动看一眼：记下了，但不进主模型耳朵");
    ok(K.state().ear === "他会把话咽回去。", "那几句存着，开了就挂上");
    await tick(500); click(W, P("#adr044-knot-preset-reset")); await tick(100);
    ok(e.st().knotPreset === "" && K.presetText() === K.preset, "恢复出厂＝留空");

    section("清空记录");
    await tick(500); click(W, P("#adr044-knot-reset")); await tick(100);
    ok(K.state().notes.length === 5, "第一下只是问一句，不清");
    await tick(500); click(W, P("#adr044-knot-reset")); await tick(100);
    ok(K.state().notes.length === 0 && K.state().ear === "" && K.state().lastIdx === -1, "再点一次才清空");

    section("删楼之后");
    const st0 = K.state(); st0.lastIdx = 999; K.saveState(st0);
    en.checked = true; change(W, en); await tick(50);
    e.setScript(() => KEEP);
    e.addRound(); e.fire(); await tick(2400);
    ok(K.state().lastIdx === e.chat.length - 1, "上次看的那一楼已经不存在（删过楼）：从头数，不卡死");

    section("不碰别人");
    ok(e.logs.filter(l => l.indexOf("ERR ") === 0).length === 0, "全程没有 console.error", e.logs.filter(l => l.indexOf("ERR ") === 0).slice(0, 2).join(" | "));
    ok(e.calls.every(c => isKnot(c.body) || c.body.messages[0].content.indexOf("你只管一件事") === 0), "全程只发了心结自己的请求，没惊动两位导演");

    console.log("\n" + "═".repeat(32));
    console.log("通过 " + PASS + " · 失败 " + FAIL);
    if (FAIL) { console.log("失败项：\n  - " + failures.join("\n  - ")); process.exit(1); }
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
