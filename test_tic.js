// v1.57.0 测试：口癖。统筹页最上面的一格（情感配心结，统筹配口癖）：每十楼连着读一遍，只看文笔，看三层——
// 说法：程序先数出在好几楼里反复出现的说法、句式；比喻：总拿同一类东西作比、打得太密、总收在比喻上（v1.66.0）；结构：程序量出每一楼的骨架，一个模子的开头、收尾、段落排法也算毛病。
// 再请编辑看；有毛病就给主笔几句话（哪几层有毛病就都说到，结构要给换着来的出路）、点名几个别再用的原话。
// 跑法同其余：npm install jsdom && node test_tic.js
const fs = require("fs");
const { JSDOM } = require("jsdom");

const SRC = fs.readFileSync("index.js", "utf8");
const SET_KEY = "arrebol-d-final-v1040-stable-settings";
const EP = "ARREBOL_D_TIC";

let PASS = 0, FAIL = 0; const failures = [];
function ok(c, name, extra) {
    if (c) { PASS++; console.log("  ✓ " + name); }
    else { FAIL++; failures.push(name); console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}
function section(t) { console.log("\n── " + t + " ──"); }
const tick = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms) => { const end = Date.now() + (ms || 15000); while (Date.now() < end) { try { if (f()) return true; } catch (x) {} await tick(40); } return false; };

const A = "嘴角勾起一抹弧度", B = "眼神暗了暗";
const FIX1 = "【判断】有毛病\n【笔病】十楼里有六楼让他嘴角勾起一抹弧度，这个动作别再给他了；想写他在笑，就写他手上在做什么。\n【结构】八楼都用他的名字起头。接下来换着来：一楼从屋里的一样东西写起，一楼从一句话写起，别连着两楼一个起法。\n【别再用】\n· 「嘴角勾起一抹弧度」\n2. 眼神暗了暗（四次）\n- 喉结滚了滚\n【评语】句子干净，但动作库太小，来回就那两样。";
const OK1 = "【判断】没毛病\n【评语】这几楼换了写法，动作落在物件上，不重复了。";
const FIX2 = "【判断】有毛病\n【笔病】无\n【结构】连着几楼都收在一句反问上。接下来每一楼换一种收法：停在一件东西上，停在一个没做完的动作上，或者停在一句只说了一半的话上。别连着两楼用同一种。\n【别再用】\n你说呢\n【评语】口癖改了，收尾开始一个模子。";

// v1.57.0–v1.65.1 的出厂提示词，一字不差
const PRESET_1570 = "你是这部小说的文字编辑，只管一件事：主笔的文笔。不看剧情，不评人物，不管感情线走得对不对——那些有别人管。你只看字是怎么写的。\n\n你手里有主笔最近连着写的几楼原文，还有程序数出来、量出来的东西：哪些说法在好几楼里反复出现；每一楼多少字、几段、每段是叙述起头还是台词起头、收在什么上；每一楼的第一句和最后一句。单看一楼，每一句可能都没毛病；连着看，毛病才出来。你要找的就是这种连着看才看得见的东西。分两层，两层都要看。\n\n第一层 · 说法\n· 口癖：同一个说法、同一个比喻、同一个小动作翻来覆去地用。「嘴角勾起一抹弧度」「眼神暗了暗」「声音低哑」「指节泛白」「喉结滚了滚」这一类，一楼一次不算病，十楼八次就是。\n· 句式：总是同一副句子骨架。「他没有……，只是……」「不是……，而是……」，三个短句排比收尾，破折号后面补半句。\n· 说破：把读者已经看懂的再解释一遍；写完一个动作马上补一句它意味着什么；感情用形容词直接点名，而不是让人看见。\n· 套话：放进哪篇小说都成立的现成说法，里面没有任何只属于这个人、这个场合的东西。\n\n第二层 · 结构\n一个重复的说法都没有，也可能每一楼都是一个模子刻出来的。结构不换，同样算有毛病，这一层要单独判：\n· 收尾：每一楼是不是都收在同一种东西上——一个意味深长的眼神、一句反问、一句等对方接的话、一句总结此刻心情的话、一个省略号。\n· 开头：是不是都用同一种方式起——先写环境、先写一个动作、先接上一句话、先叫出名字。\n· 骨架：每一楼是不是同一副排法——动作、台词、心理、动作、台词；段数和每段的长短都差不多。\n· 节奏：句子是不是一样长；该快的地方拖，该慢的地方赶。\n\n怎么判：\n· 拿证据说话。你点名的每一个说法，都得是原文里真出现过的原话。程序数的次数、量的字数和段数可以直接信；但清单里也会混进不算毛病的东西（人名、地名、这场戏绕不开的物件），你来挑。\n· 程序标出来的结构重复（开头、收尾、骨架那几行），你对着原文看过确实是一个模子，就在【结构】里说；只是碰巧，就放过。程序量不出来的那些（都停在一个眼神上、都先写环境），靠你自己对着每一楼的第一句和最后一句看。\n· 角色自己的口头禅不算。台词里某个人反复说的话，如果像是人物设定，那是人设，放过。你抓的是叙述的毛病，和所有人说话都一个腔调的毛病。\n· 只挑最要紧的：说法上两三样，结构上一两样。一次说十样等于没说。\n· 两层都干净才判「没毛病」。写得好就判「没毛病」，别硬找。\n· 你此前说过什么、主笔耳边现在挂着什么，都在记录里。上次点过的毛病改了没有，要看：改了就别再提；还在犯，就说还在犯；躲掉了原话却换成近义词（「勾起一抹弧度」换成「扬起一丝笑意」），算没改；从一种固定的收法换成了另一种固定的收法，也算没改。\n· 判「有毛病」时，你这次写的会整个换掉耳边原来挂着的。原来说过、点过，现在还该挂着的，要再写一遍。\n\n给主笔的话这样写：\n· 直接对主笔说。【笔病】说说法和句式，两到三句，不超过 150 字；【结构】说开头、收尾和骨架，一到三句，不超过 120 字。哪一层没毛病，那一栏就不写。\n· 说具体的：哪种写法用烂了，接下来往哪个方向换。不许喊口号。「注意文笔」「避免重复」「结尾要多样」都不合格。\n· 【结构】要给出路，而且要的是换着来，不是从一个模子换到另一个模子。别只说「别总这样收」，要给两三种换法让主笔轮着用。合格的样子：「连着七楼都收在他的一句反问上。接下来每一楼换一种收法：停在一件东西上，停在一个没做完的动作上，停在一句只说了一半的话上，或者什么都不总结、写到哪儿就断在哪儿。别连着两楼用同一种。」\n· 只说怎么写，不说写什么。不碰剧情，不替任何角色决定做什么、想什么。";

// 没包正文标签的楼：正文后面跟着摘要和状态栏（状态栏每楼一个模板，不能被数成口癖）
const floor = (body, n) => body + "\n<report>摘要" + n + "：两人还僵着。</report>\n<status>时间：夜晚｜地点：当铺柜台后面的小隔间</status>";
const BODIES = [
    "沈砚把伞收进柜台，" + A + "。「你来了。」他说。雨还在下。",
    "沈砚没有抬头，" + B + "，手指在算盘上停住。「坐。」",
    "沈砚" + A + "，把茶推过去。窗外有人收摊。",
    "她往后退了半步。沈砚" + B + "，" + A + "：「怕我？」",
    "沈砚合上账本。灯芯爆了一下，他的" + A + "。",
    "门外的更夫走过去了。他" + B + "，没有接话。",
    "沈砚起身去关窗，" + A + "，像是想起什么旧事。",
    "沈砚把那枚铜钱按在桌上。「十年了。」他" + B + "。",
    "沈砚笑了一声，" + A + "，却没有到眼睛里。",
    "沈砚送她到门口。巷子里的灯笼晃了晃。"
];

function build(opts) {
    opts = opts || {};
    const dom = new JSDOM("<!doctype html><html><body><div id=\"chat\"></div><div id=\"extensions_settings2\"></div></body></html>",
        { url: "https://example.org/", pretendToBeVisual: true, runScripts: "outside-only" });
    const win = dom.window; win.top = win;
    const chat = [], extensionSettings = {}, handlers = {};
    let chatMetadata = {};
    let chatId = "tic-test";
    extensionSettings[SET_KEY] = Object.assign({
        activeTab: "plot",
        emotionApiEndpoint: "https://emo.example/v1", emotionApiKey: "k-emo", emotionModel: "emo-model",
        plotApiEndpoint: "https://plot.example/v1", plotApiKey: "k-plot", plotModel: "plot-model"
    }, opts.settings || {});

    chat.push({ is_user: true, name: "江", mes: "开场白" });
    chat.push({ is_user: false, is_system: true, name: "沈砚", mes: "这楼被藏了，谁也不该读到。沈砚" + A + "。" });
    const n0 = opts.floors == null ? 9 : opts.floors;
    for (let i = 0; i < n0; i++) {
        chat.push({ is_user: true, name: "江", mes: i === 2 ? "我说：别再" + A + "了" : "我看着他" });
        chat.push({ is_user: false, name: "沈砚", mes: floor(BODIES[i % BODIES.length], i) });
    }

    const calls = [];
    let script = () => OK1;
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
        T: () => win.__adrTicTest,
        fire() { (handlers["message_received"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        switchChat(id, meta) { chatId = id; chatMetadata = meta || {}; (handlers["chat_changed"] || []).forEach(f => { try { f(); } catch (x) {} }); },
        addRound(aiBody, userText) {
            chat.push({ is_user: true, name: "江", mes: userText || "我没说话" });
            chat.push({ is_user: false, name: "沈砚", mes: floor(aiBody || ("第 " + chat.length + " 楼他只是把灯挑亮了些，各写各的句子。"), chat.length) });
            return chat.length - 1;
        }
    };
}

const click = (W, el) => el.dispatchEvent(new W.Event("click", { bubbles: true }));
const change = (W, el) => el.dispatchEvent(new W.Event("change", { bubbles: true }));
const isTic = body => body.messages[0].content.indexOf("文字编辑") >= 0 && body.messages[0].content.indexOf("【判断】没毛病 / 有毛病") >= 0;
const boot = async e => {
    e.doc.dispatchEvent(new e.win.Event("DOMContentLoaded")); await tick(500);
    (e.handlers["app_ready"] || []).forEach(f => { try { f(); } catch (x) {} }); await tick(400);
    // 「这一楼还在出字吗」的静默窗口出厂是 4 秒。测试里往楼里直接写字，把窗口调短。
    try { e.win.__adrDGenTest.setQuietMs(50); } catch (x) {}
    click(e.win, e.doc.querySelector("#adr048-fab")); await tick(500);
};

(async () => {
    const e = build();
    await boot(e);
    const d = e.doc, W = e.win, T = e.T();
    const P = s => d.querySelector("#adr048-popup-body " + s);
    const D = s => d.querySelector("#adr044-drawer " + s);

    section("清单整理");
    let l = T.cleanList("· 「嘴角勾起一抹弧度」\n2. 眼神暗了暗（四次）\n- 喉结滚了滚。\n\n“声音低哑”，\n嘴角勾起一抹弧度", 8, 20);
    ok(l.join("|") === "嘴角勾起一抹弧度|眼神暗了暗|喉结滚了滚|声音低哑", "行首的点和序号、两头的引号、行尾的标点和括号里的说明都去掉；重复的只留一个", l.join("|"));
    ok(T.cleanList("一\n二\n三\n四", 2, 20).length === 2, "超过个数的不要");
    ok(T.cleanList("短的\n" + "长".repeat(21), 8, 20).join("|") === "短的", "太长的不要");
    ok(T.cleanList("不是……，而是……", 8, 20)[0] === "不是……，而是……", "带省略号的句式原样留着");

    section("解析");
    let r = T.parse(FIX1);
    ok(r.verdict === "fix" && r.words.indexOf("十楼里有六楼") === 0 && r.struct.indexOf("八楼都用他的名字起头") === 0 && r.say === "句子干净，但动作库太小，来回就那两样。", "有毛病：五栏都认出来，说法一栏、结构一栏分开认");
    ok(r.note === r.words + "\n" + r.struct, "给主笔的话是连着的两段：先说法，后结构", r.note);
    ok(r.ban.join("|") === A + "|" + B + "|喉结滚了滚", "点名清单一行一个收下", r.ban.join("|"));
    r = T.parse(OK1);
    ok(r.verdict === "ok" && r.note === "" && r.ban.length === 0 && r.say.indexOf("这几楼换了写法") === 0, "没毛病：不写给主笔的话，只留评语");
    r = T.parse(FIX2);
    ok(r.verdict === "fix" && r.words === "" && r.note === r.struct && r.note.indexOf("连着几楼都收在一句反问上") === 0, "说法那栏写「无」、只有结构有毛病：照样算有毛病，给主笔的话只有结构那一段", r.note);
    r = T.parse("【判断】有毛病\n【结构】每一楼都是动作、台词、心理三段，下一楼把心理那段拿掉。");
    ok(r.verdict === "fix" && r.note.indexOf("每一楼都是动作、台词、心理三段") === 0 && r.ban.length === 0, "只有【结构】一栏：结构不换也算有毛病");
    r = T.parse("【判断】有毛病\n【笔病】别再让他挑眉了。\n【结构】没毛病。");
    ok(r.note === "别再让他挑眉了。" && r.struct === "", "结构那栏写「没毛病」：不当成一句话挂上去");
    r = T.parse("【结构】连着五楼都用一句台词起头，换一换。");
    ok(r.verdict === "fix" && r.struct.indexOf("连着五楼") === 0, "只有【结构】没有【判断】：也收下");
    r = T.parse("【判断】没毛病\n【结构】其实也还行");
    ok(r.verdict === "ok" && r.note === "" && r.struct === "", "判了没毛病还写了结构：按没毛病算，不换稿");
    r = T.parse("【判断】没有毛病\n【评语】挺好。");
    ok(r.verdict === "ok", "「没有毛病」四个字里含着「有毛病」：认成没毛病，不认反");
    r = T.parse("【判断】没毛病 / 有毛病\n【笔病】每楼都停在他的一个眼神上，换个收法。");
    ok(r.verdict === "fix", "把格式那行原样抄了回来：后面写了话就按有毛病算");
    r = T.parse("【判断】没毛病 / 有毛病\n【评语】都挺好。");
    ok(r.verdict === "ok", "原样抄回来、后面什么都没写：按没毛病算");
    r = T.parse("【判断】没毛病\n【笔病】其实也没什么\n【别再用】\n随便");
    ok(r.verdict === "ok" && r.note === "" && r.ban.length === 0, "判了没毛病还写了笔病和点名：按没毛病算，不换稿");
    r = T.parse("```\n【判断】有毛病（重复太多）\n【笔病】别再让他挑眉了。\n```");
    ok(r.verdict === "fix" && r.note === "别再让他挑眉了。" && r.ban.length === 0 && r.say === "", "代码块、判断后面带括号、缺点名和评语都认");
    r = T.parse("【判断】有毛病\n【别再用】\n眼神暗了暗");
    ok(r.verdict === "fix" && r.note === "" && r.ban[0] === B, "只点名、没写话：也收");
    r = T.parse("【判断】有毛病\n【笔病】收尾太齐。\n【别再用】无");
    ok(r.ban.length === 0, "点名那栏写「无」：不当成一个说法");
    r = T.parse("没毛病。这几楼写得干净。");
    ok(r.verdict === "ok", "没按格式、整段就一句没毛病：当没毛病");
    r = T.parse("每一楼都用他的名字起头，下一楼换一换。");
    ok(r.verdict === "fix" && r.note === "每一楼都用他的名字起头，下一楼换一换。", "什么标题都没有：整段当成给主笔的话收下");
    r = T.parse("【笔病】句子一样长，该断的地方断一断。");
    ok(r.verdict === "fix", "只有【笔病】没有【判断】：也收下");
    let threw = ""; try { T.parse("【判断】有毛病\n【评语】没写话"); } catch (x) { threw = x.message; }
    ok(/没写给主笔的话，也没点名/.test(threw), "判了有毛病却什么都没写：不收，说清楚", threw);
    threw = ""; try { T.parse("   "); } catch (x) { threw = x.message; }
    ok(/空的/.test(threw), "空回话不收");
    threw = ""; try { T.parse("【分析】这段戏……\n【建议】多写心理"); } catch (x) { threw = x.message; }
    ok(/没认出【判断】/.test(threw), "别的格式的稿：不硬收", threw);
    ok(T.parse("【判断】有毛病\n【笔病】" + "长".repeat(900)).note.length === 600, "超长的话截到硬上限");
    ok(T.parse("【判断】有毛病\n【别再用】\n" + Array.from({ length: 12 }, (_, i) => "说法第" + "一二三四五六七八九十甲乙"[i] + "种").join("\n")).ban.length === 8, "点名最多收 8 个");

    section("本地数：不花钱");
    const fl = T.floors(e.chat, e.chat.length - 1, 10);
    ok(fl.length === 9 && fl[0].i === 3 && fl[8].i === e.chat.length - 1, "只取主笔写的楼，从旧到新；隐藏楼、用户楼不算", fl.map(f => f.i).join(","));
    ok(fl.every(f => f.text.indexOf("摘要") < 0 && f.text.indexOf("当铺柜台后面的小隔间") < 0 && f.text.indexOf("<") < 0), "摘要、状态栏、标签都拿掉了，只留叙述");
    ok(T.prose("<content>正文在这里。</content><report>摘要</report>") === "正文在这里。", "包了正文标签的楼：只读标签里的");
    ok(T.prose("前半句。\n<details><summary>幕后</summary>不该数</details>\n```\n代码\n```\n<!-- 注释 -->后半句。").replace(/\s+/g, "") === "前半句。后半句。", "折叠块、代码块、注释也拿掉");
    ok(T.prose("他推开门。<br>「你来了。」<br/><p>她没有抬头。</p><p>「坐吧。」</p>") === "他推开门。\n「你来了。」\n她没有抬头。\n「坐吧。」" && T.shape(T.prose("他推开门。<br>「你来了。」<br/><p>她没有抬头。</p><p>「坐吧。」</p>")).seq === "叙话叙话", "用 <br>、<p> 换的行也是换行：不把两段粘成一段", JSON.stringify(T.prose("他推开门。<br>「你来了。」<br/><p>她没有抬头。</p><p>「坐吧。」</p>")));
    let c = T.count(fl);
    ok(c.n === 9 && c.need === 3 && c.from === 3, "9 楼：至少在 3 楼里出现才算");
    ok(c.list.length === 2 && c.list[0].g === A && c.list[0].df === 6 && c.list[0].tf === 6 && c.list[1].g === B && c.list[1].df === 4, "数出两个：一个 6 楼、一个 4 楼，次数是准的", JSON.stringify(c.list));
    ok(c.list.every(s => s.g.indexOf("沈砚") < 0) && !c.list.some(s => A.indexOf(s.g) >= 0 && s.g !== A), "只留最长的那一种说法，半截的、带人名的不重复列");
    ok(c.list[0].at.join(",") === "3,7,9,11,15,19", "记着是哪几楼", c.list[0].at.join(","));
    ok(c.openers.length === 1 && c.openers[0].g === "沈砚" && c.openers[0].at.length === 7, "开头：9 楼里 7 楼用「沈砚」起头", JSON.stringify(c.openers));
    ok(T.count(fl.slice(0, 2)).list.length === 0 && T.count(fl.slice(0, 2)).n === 2, "不到 3 楼：不数");
    const LONG = "他把那把旧油纸伞往柜台里面又推了半寸";
    c = T.count([1, 2, 3].map(i => ({ i, name: "沈砚", text: "第" + "一二三"[i - 1] + "回，" + LONG + "。" })));
    ok(c.list.length === 1 && c.list[0].g === LONG && !c.list[0].cut, "原话比 12 个字还长：接回成一整句，只列一条，不把错开的几段都列出来", JSON.stringify(c.list));
    const LONGER = "那一年的雨下了整整四十天城南的河水漫过了石阶当铺的门槛泡烂了三回";
    c = T.count([1, 2, 3].map(i => ({ i, name: "沈砚", text: "第" + "一二三"[i - 1] + "回，" + LONGER + "。" })));
    ok(c.list.length === 1 && c.list[0].g === LONGER.slice(0, 30) && c.list[0].cut === true && T.tallyText(c).indexOf("「" + LONGER.slice(0, 30) + "…」 3 楼 / 3 次") > 0, "长到 30 个字以上：只列前 30 个字，后面打省略号", JSON.stringify(c.list));
    c = T.count([1, 2, 3, 4].map(i => ({ i, name: "林晚", text: "林晚看了看天。林晚没说话，" + ["风大", "雨停", "灯灭", "门响"][i - 1] + "了。" })));
    ok(!c.list.some(s => s.g.replace(/林晚/g, "").length < 3), "差不多就是个人名的片段不列", JSON.stringify(c.list));
    c = T.count([1, 2, 3].map(i => ({ i, name: "A", text: "He smiled softly again. " + "He smiled softly again. " + i })));
    ok(c.list.length === 0, "只数汉字的说法；英文不数（交给编辑看）");
    let rc = T.recheck(fl, [A, B, "从没出现过"], 9);
    ok(rc.length === 3 && rc[0].g === A && rc[0].tf === 3 && rc[0].at.join(",") === "11,15,19" && rc[1].tf === 2 && rc[2].tf === 0, "回头查：只数挂上提醒之后的楼；没再出现的写 0", JSON.stringify(rc));
    let vb = T.verifyBan([A, "喉结滚了滚", "没有……接话", "眼神暗了暗：四次", "从来……没有"], fl);
    ok(vb.kept.join("|") === A + "|" + B && vb.rare.join("|") === "没有……接话" && vb.dropped.join("|") === "喉结滚了滚|从来……没有", "点名的说法逐个去原文里核：原话在的留；只出现过一回的不留；后面跟了说明的只认前面那截；找不到的不要", JSON.stringify(vb));
    let sh = T.shape("他推开门，屋里没点灯。\n「你来了。」\n她没有抬头，手上的针线也没停。\n「坐吧。」");
    ok(sh.paras === 4 && sh.seq === "叙话叙话" && sh.end === "talk" && sh.said === true && sh.chars === 37, "一楼的骨架：几段、每段是叙述起头还是台词起头、多少字、收在什么上", JSON.stringify(sh));
    ok(T.shape("他看着她。\n「你说呢？」").end === "ask" && T.shape("他到底在等什么？").end === "ask", "收在问话上：台词里的问句、叙述里的问句都算");
    ok(T.shape("她低下头。\n「我只是……」").end === "trail" && T.shape("雨还没停——").end === "trail", "收在没说完的半句上：省略号、破折号");
    ok(T.shape("他把灯吹了。").end === "tell" && T.shape("「走吧。」他把灯吹了，屋里一下子暗下来。").end === "tell" && T.shape("他把灯吹了。").said === false, "收在叙述上（台词后面跟着一笔叙述，也算收在叙述上）");
    ok(T.shape("“你来了。”\n他没应声。").seq === "话叙" && T.shape("*他笑了笑。*\n\"坐。\"").seq === "叙话", "弯引号、直引号都认；*动作* 这种排版记号不影响");
    ok(T.edges("*他推开门。*\n*她没有抬头，手上的针线也没停。*").last === "她没有抬头，手上的针线也没停。" && T.edges("*他推开门。*").first === "他推开门。", "第一句、最后一句里不带星号", JSON.stringify(T.edges("*他推开门。*\n*她没有抬头，手上的针线也没停。*")));
    ok(T.shape("他把灯吹了。\n\n---\n***").paras === 1 && T.edges("他把灯吹了。\n\n---").last === "他把灯吹了。", "只有分隔线的行不算一段，也不会被当成最后一句");
    let tg = T.edges("他看着她。\n「你说呢？」他问。");
    ok(tg.last === "「你说呢？」他问。" && tg.end === "「你说呢？」" && T.shape("他看着她。\n「你说呢？」他问。").end === "ask", "台词后面只跟着一个「他问」：摆出来是整句，算收在那句问话上", JSON.stringify(tg));
    ok(T.shape("「走吧。」她轻声说。").end === "talk" && T.shape("「走吧。」她轻声说。").said === true, "台词后面只跟着一个「她轻声说」：算收在台词上");
    tg = T.edges("他说：「走吧。」门关上了。");
    ok(tg.last === "门关上了。" && tg.end === "门关上了。" && T.shape("他说：「走吧。」门关上了。").end === "tell", "台词后面跟的是一笔叙述（门关上了）：不是「他说」那种尾巴，算收在叙述上", JSON.stringify(tg));
    ok(T.edges("他把伞收好，靠在门边。她一直没有回头看他一眼。").last === "她一直没有回头看他一眼。", "最后一句够长：只摆最后一句");
    ok(T.shape("「好呀～」").end === "talk" && T.shape("「好呀～」").said === true, "波浪号是语气，不算没说完");
    ok(T.shape("沈砚：「你来了。」\n她没应声。\n他说：“坐。”").seq === "话叙话", "带名字的台词（沈砚：「……」）也认成台词起头");
    const MOLDS = [
        "巷口的灯笼晃了一下。\n「茶凉了。」\n他把杯子推到桌角。\n「你呢？」",
        "后院起了风。\n「账对完了。」\n算盘被她收进抽屉。\n「还走吗？」",
        "柜台上落了一层灰。\n「雨小了。」\n掌柜低头擦着铜壶。\n「怕什么？」",
        "楼梯吱呀响了一声。\n「伞修好了。」\n老人把竹骨一根根理顺。\n「记得吗？」",
        "门廊下蹲着一只猫。\n「更夫过去了。」\n少年往炭盆里添了块炭。\n「等谁？」",
        "窗纸透进来一点月色。\n「药煎上了。」\n她挽起袖子去拿碗。\n「冷不冷？」"
    ];
    const MOLD = i => MOLDS[i];
    c = T.count([0, 1, 2, 3, 4, 5].map(i => ({ i: i + 1, name: "沈砚", text: MOLD(i) })));
    ok(c.list.length === 0, "这六楼一个重复的说法都没有", JSON.stringify(c.list));
    ok(c.struct.length === 2 && c.struct[0].text === "收尾：6 楼里有 6 楼收在一句问话上" && c.struct[1].text === "骨架：6 楼里有 6 楼的段落排法一模一样：叙话叙话", "但结构是一个模子：每楼都收在问话上、段落排法一模一样，程序标得出来", JSON.stringify(c.struct));
    let st2 = T.tallyText(c);
    ok(st2.indexOf("没数出在 3 楼以上反复出现的说法。") > 0 && st2.indexOf("收尾：6 楼里有 6 楼收在一句问话上（#1 #2 #3 #4 #5 #6）。") > 0 && st2.indexOf("骨架：6 楼里有 6 楼的段落排法一模一样：叙话叙话（#1 #2 #3 #4 #5 #6）。") > 0, "清单里写着结构上哪里是一个模子", st2);
    ok(st2.indexOf("每一楼的骨架（字数 · 段数 · 每段怎么起头：叙＝叙述，话＝台词 · 收在什么上）：\n#1 · " + T.shape(MOLD(0)).chars + " 字 · 4 段 叙话叙话 · 一句问话") > 0, "每一楼的骨架逐楼列出来", st2);
    c = T.count([0, 1, 2, 3].map(i => ({ i: i + 1, name: "沈砚", text: "「" + ["来了", "坐", "喝茶", "走吧"][i] + "。」\n" + ["他没抬头", "她把伞靠在门边", "炭盆响了一声", "巷子里起了风"][i] + "。" })));
    ok(c.struct.length === 1 && c.struct[0].text === "开头：4 楼里有 4 楼用一句台词起头", "一半以上的楼用台词起头：标出来；段数不到 3 的不比排法", JSON.stringify(c.struct));
    c = T.count([["他推开门。\n「你来了。」\n她没抬头。", "灯灭了。"], ["「坐。」\n他把茶推过去，没再说话……", ""], ["雨停了。\n更夫走过去。\n「十年了？」\n他没答。\n她把伞留下了。", ""], ["巷子里起了风。", ""]].map((x, i) => ({ i: i + 1, name: "沈砚", text: x[0] + (x[1] ? "\n" + x[1] : "") })));
    ok(c.struct.length === 0 && c.openers.length === 0 && T.tallyText(c).indexOf("结构：程序没量出一个模子的开头、收尾或段落排法。") > 0, "开头、收尾、排法各不相同：不标，清单里说一句没量出来", JSON.stringify(c.struct));
    c = T.count(["他推开门。\n「你来了？」", "雨停了。\n「坐。」", "更夫走过去。\n「十年了？」", "巷子里起了风。\n「走吧。」她说。", "灯灭了。\n「怕什么？」", "她把伞留下了。\n「我只是……」", "炭盆响了一声。\n他没答。", "茶凉了。\n窗外有人咳嗽。"].map((x, i) => ({ i: i + 1, name: "沈砚", text: x })));
    ok(c.struct.length === 1 && c.struct[0].text === "收尾：8 楼里有 6 楼收在一句台词上" && c.struct[0].at.join(",") === "1,2,3,4,5,6", "问话 3 楼、半句 1 楼都不到一半，但加起来有 6 楼收在台词上：标一条", JSON.stringify(c.struct));
    c = T.count(["他推开门。\n「你来了？」", "雨停了。\n「还走吗？」", "更夫走过去。\n「十年了？」", "巷子里起了风。\n「怕什么？」", "灯灭了。\n「走吧。」", "她把伞留下了。\n「坐。」", "炭盆响了一声。\n他没答。", "茶凉了。\n窗外有人咳嗽。"].map((x, i) => ({ i: i + 1, name: "沈砚", text: x })));
    ok(c.struct.length === 2 && c.struct[0].text === "收尾：8 楼里有 4 楼收在一句问话上" && c.struct[1].text === "收尾：8 楼里有 6 楼收在一句台词上（问话、半句也算）", "问话够一半、台词更多：两条都标，后一条说明问话也算在内", JSON.stringify(c.struct));
    c = T.count(["他推开门。\n「你来了？」", "雨停了。\n「还走吗？」", "更夫走过去。\n「十年了？」", "巷子里起了风。\n「怕什么？」", "灯灭了。\n他没答。", "茶凉了。\n窗外有人咳嗽。"].map((x, i) => ({ i: i + 1, name: "沈砚", text: x })));
    ok(c.struct.length === 1 && c.struct[0].text === "收尾：6 楼里有 4 楼收在一句问话上", "收在台词上的就是那几句问话：只标问话一条，不重复", JSON.stringify(c.struct));
    ok(T.count(fl.slice(0, 2)).shapes.length === 2 && T.count(fl.slice(0, 2)).struct.length === 0, "不到 3 楼：骨架照量，但不比是不是一个模子");
    let ed = T.edges("「你来了。」他说。雨还在下。\n\n他把伞收好。门外有人。她问：「怕我？」");
    ok(ed.first === "「你来了。」" && ed.last === "她问：「怕我？」", "每楼的第一句、最后一句", JSON.stringify(ed));
    let tt = T.tallyText(T.count(fl), rc, 9, T.recheck(fl, ["空气仿佛凝固"], -1));
    ok(tt.indexOf("读了 #3–#19 共 9 楼") === 0 && tt.indexOf("· 「" + A + "」 6 楼 / 6 次（#3 #7 #9 #11 #15 #19）") > 0, "清单写成字：哪句、几楼、几次、在哪几楼", tt);
    ok(tt.indexOf("开头：9 楼里有 7 楼用「沈砚」起头") > 0 && tt.indexOf("回头查 · 点过名的说法在 #9 之后：「" + A + "」又出现 3 次（#11 #15 #19）") > 0 && tt.indexOf("「从没出现过」没再出现") > 0, "开头和回头查也在里面");
    ok(tt.indexOf("读者自己点名的说法在这几楼里：「空气仿佛凝固」没出现。") > 0, "读者自己列的说法单独数一行");

    section("v1.66.0 比喻");
    const figs = t => T.figures(t).map(x => x.raw).join("|");
    ok(figs("他的眼神像一把没出鞘的刀。怒意像潮水一样漫上来，又退下去。") === "像一把没出鞘的刀|像潮水一样漫上来" && figs("刀锋般的目光。仿佛一盆冷水浇下来。") === "刀锋般的|仿佛一盆冷水浇下来", "比喻认得出：像、仿佛、……般的", figs("刀锋般的目光。仿佛一盆冷水浇下来。"));
    ok(figs("「你像只猫。」他说。“这话像刀子。”") === "", "台词里的不算：角色爱打比方是他自己的说话习惯");
    ok(figs("他像往常一样推门。他像是没听见，好像什么都没发生。墙上的画像看着她。她长得像他父亲。好像要下雨了。这般的天气，一般的人家。") === "", "像往常、像是没听见、画像、像他父亲、好像要：不是打比方", figs("他像往常一样推门。他像是没听见，好像什么都没发生。墙上的画像看着她。她长得像他父亲。好像要下雨了。这般的天气，一般的人家。"));
    const mk = (arr, name) => arr.map((x, i) => ({ i: i + 1, name: name || "旁白", text: x }));
    let fg = T.figCount(mk(["怒意像潮水一样漫上来。", "他把伞收好。疲惫潮水般的涌来。", "门响了。那些声音如同退潮后的潮水。", "她没说话。", "灯灭了。", "他走了。"]));
    ok(fg.total === 3 && fg.same.length === 1 && fg.same[0].g === "潮水" && fg.same[0].at.join(",") === "1,2,3", "三句字面全不一样，拿来作比的都是潮水：认成同一样", JSON.stringify(fg.same));
    fg = T.figCount(mk(["目光像一把没出鞘的刀。", "那句话像一把钝了的刀。", "他的笑像刀。"]));
    ok(fg.same.length === 1 && fg.same[0].g === "刀", "一个字的喻体也认：没出鞘的刀、钝了的刀、刀", JSON.stringify(fg.same));
    fg = T.figCount(mk(["那句话像一颗石子落进湖面。", "声音像一颗石子落进湖面。", "消息像一颗石子落进湖面。"]));
    ok(fg.same.length === 1, "同一批比喻里的石子和湖面：只列一条", JSON.stringify(fg.same));
    fg = T.figCount(mk(["她笑起来像沈砚。", "走路也像沈砚。", "连咳嗽都像沈砚。"], "沈砚"));
    ok(fg.total === 0, "像某个人：不是打比方", JSON.stringify(fg));
    const KNIFE = ["「账本呢？」\n沈砚没抬头，目光像一把没出鞘的刀。", "信烧了。\n老周哦了一声，像刃口贴着皮肉刮过去。", "船没到。\n风割在脸上，像钝了的剃刀。", "「你坐。」\n沈砚也笑，那笑薄得像冰碴子。"];
    fg = T.figCount(mk(KNIFE));
    ok(fg.tail.length === 4 && fg.thick.length === 0, "四楼都收在一个比喻上：标出来", JSON.stringify(fg));
    c = T.count(mk(KNIFE)); c.fig = fg;
    let ft = T.tallyText(c);
    ok(ft.indexOf("比喻（台词里的不算）：从 #1 起 4 楼一共 4 处") > 0 && ft.indexOf("收尾：4 楼里有 4 楼收在一个比喻上（#1 #2 #3 #4）。") > 0, "清单里写着一共几处、几楼收在比喻上", ft);
    fg = T.figCount(mk([0, 1, 2].map(() => "目光像刀。笑像霜。" + "话像针。手像铁。")));
    ok(fg.thick.length === 3, "一楼里挂三四个比喻：算密");

    section("v1.66.0 句式");
    const forms = arr => T.forms(mk(arr), 3).map(x => x.t).join("|");
    ok(forms(["他不是生气，而是害怕。", "这不是疑问，是陈述。", "那不是笑。是认了。"]) === "「不是……，（而）是……」", "「不是……，而是……」换着字写：认成同一副句式", forms(["他不是生气，而是害怕。", "这不是疑问，是陈述。", "那不是笑。是认了。"]));
    ok(forms(["他没有回答，只是看着窗外。", "她没有躲，只是把手收回去。", "没有人说话，只是都站着。"]) === "「没有……，只是……」", "「没有……，只是……」也认");
    ok(forms(["他等了几分钟，做事一丝不苟。", "过了几分钟，他是不是来过，是谁开的门。", "她有没有吃饭，只有天知道。再等几分钟。"]) === "", "几分钟、一丝不苟、是不是、有没有：不误认", forms(["他等了几分钟，做事一丝不苟。", "过了几分钟，他是不是来过，是谁开的门。", "她有没有吃饭，只有天知道。再等几分钟。"]));
    rc = T.recheck(mk(["他不是生气，而是害怕。", "不是冷，而是倦。她不是走了。门开着，而是谁都没进来。"]), ["不是……，而是……"], -1);
    ok(rc[0].tf === 2 && rc[0].at.join(",") === "1,2", "点过名的句式回头也查得到又犯几次；隔了一句的两截不算", JSON.stringify(rc));

    section("v1.66.0 结构：差一两段也是一个模子");
    ok(T.seqLike("叙话叙话叙", "叙话叙话叙") === 1 && T.seqLike("叙叙叙", "话话话") === 0, "两副排法有多像：一样是 1，全不一样是 0");
    const seqText = q => q.split("").map((k, i) => k === "话" ? "「" + "来坐走停看听说问答笑喝等"[i % 12] + "吧。」" : "他把第" + "一二三四五六七八九十甲乙"[i % 12] + "样东西放回原处，又去看了看别的那几样，都还在。").join("\n");
    c = T.count(["叙话叙话叙话叙话叙叙", "叙话叙话叙话叙叙叙叙", "叙话叙话叙话叙话叙叙叙", "叙话叙话话叙话叙叙"].map((q, i) => ({ i: i + 1, name: "旁白", text: seqText(q) })));
    ok(c.struct.some(x => x.k === "seq" && x.text.indexOf("段落排法几乎一样（都像 #") > 0 && x.at.length >= 2 && x.at.length === 4), "四楼的段落排法各差一段：标成几乎一样", JSON.stringify(c.struct));
    c = T.count(["叙话叙话叙话叙话叙叙", "话话叙叙叙话叙叙叙话", "叙叙叙叙话叙叙叙叙叙叙", "话叙话话话叙话"].map((q, i) => ({ i: i + 1, name: "旁白", text: seqText(q) })));
    ok(!c.struct.some(x => x.k === "seq"), "排法真不一样：不标", JSON.stringify(c.struct));
    c = T.count(mk(["雨下大了。沈砚关了门，把灯点上，又坐回去。", "傍晚收摊的时候，老周来借一把凳子，没说还。", "夜色压下来，街上没有人，只有更夫走过去。"]));
    ok(c.struct.some(x => x.text === "开头：3 楼里有 3 楼第一句就写天气、光线或时辰"), "每楼第一句都写天气、时辰：标出来", JSON.stringify(c.struct));
    c = T.count(mk(["满阳刚回来，鞋都没换就喊饿，把包往地上一扔。", "霜霜今天很累，靠在门边不肯动，也不肯说话。", "白雪已经睡了，留着半碗饭在桌上，用盘子扣着。"]));
    ok(!c.struct.some(x => x.k === "head"), "人名里带阳、霜、雪，「今天很累」：不当成写天气", JSON.stringify(c.struct));
    const SAMEWAY = i => ["灯笼晃了晃，地上两道影子。", "码头的缆绳上结着水珠。", "锅盖被蒸汽顶得直响。", "石狮子缺了半只耳朵。"][i] + "\n" + ["他把算盘推到一边。", "他弯腰扛起麻袋。", "她揭开锅盖。", "差役翻开名册。"][i] + "\n「" + ["晚了", "几时开", "熟了", "几口人"][i] + "。」\n「嗯。」\n" + ["她不信这话。", "时辰不够了。", "他等了十年。", "少了一个。"][i] + "\n" + ["他抬起眼。", "他望着船。", "她盯着火。", "他垂下头。"][i];
    c = T.count([0, 1, 2, 3].map(i => ({ i: i + 1, name: "旁白", text: SAMEWAY(i) })));
    ok(c.list.length === 0 && c.struct.some(x => x.text === "收尾：4 楼里有 4 楼最后是单独成段的一句短叙述") && c.struct.some(x => x.text === "碎段：4 楼里有 4 楼一半以上的段只有一句短叙述"), "每楼都用一句短叙述单独收、一句一段地碎着：标出来", JSON.stringify(c.struct));

    section("v1.66.0 三栏都挂得上，挑错了的不递");
    r = T.parse("【走法】\n#2 雨景 → 动作 → 收在眼神上\n#4 雨景 → 动作 → 收在眼神上\n【比一比】开头 先写景 7 楼；收尾 停在眼神上 8 楼\n【判断】有毛病\n【笔病】甲。\n【比喻】乙。\n【结构】丙。\n【评语】丁。");
    ok(r.verdict === "fix" && r.note === "甲。\n乙。\n丙。" && r.figure === "乙。" && r.way.indexOf("#2 雨景") === 0 && r.same.indexOf("开头 先写景 7 楼") === 0, "三栏各写各的：一栏一段连着挂；走法和比一比另存，不进主模型耳朵", JSON.stringify(r));
    r = T.parse("【判断】有毛病\n【比喻】十处有八处拿刀作比，少打比方。");
    ok(r.verdict === "fix" && r.note === "十处有八处拿刀作比，少打比方。", "只有比喻一栏：照样算有毛病");
    r = T.parse("【比喻】总拿水作比，换成直接写。");
    ok(r.verdict === "fix" && r.figure !== "", "只有【比喻】没有【判断】：也收下");
    r = T.parse("【判断】有毛病\n【笔病】" + "甲".repeat(500) + "\n【比喻】" + "乙".repeat(500) + "\n【结构】" + "丙".repeat(500));
    ok(r.note.length <= 600 && /甲/.test(r.note) && /乙/.test(r.note) && r.note.split("丙").length > 190, "三栏都写长了：哪一栏都不会被挤没", String(r.note.length));
    const holds = (same, struct) => T.structHolds({ same: same }, { n: 10, struct: struct || [], openers: [] });
    ok(holds("开头 先写景 4 楼；收尾 停在眼神上 7 楼") && holds("收尾 停在眼神上 5/10 楼"), "说结构是一个模子，自己数得出一半以上：递");
    ok(!holds("开头 先写景 4 楼；收尾 停在眼神上 4 楼；走法 动作→问答 3 楼") && !holds("10 楼里 4 楼收在动作上") && !holds("收尾 停在眼神上 3/10 楼"), "自己数下来都不到一半：不递");
    ok(!holds("开头 先交代或写景 7 楼；收尾 停在动作上 4 楼"), "把两种并成一种凑出来的数：不作数");
    ok(holds("开头 先写景 2 楼", [{ k: "end" }]) && holds("") && holds("大多数楼都一样"), "程序自己量出来过，或者她没写数：不拦");
    vb = T.verifyBan(["窗外有人收摊", A], fl);
    ok(vb.kept.join("|") === A && vb.rare.join("|") === "窗外有人收摊", "原文里有、可只出现过一回：不算用烂，不点名");
    vb = T.verifyBan(["窗外有人收摊"], fl, ["窗外有人收摊"]);
    ok(vb.kept.length === 1, "上次点过名、又冒出来的：一回也算");

    section("面板");
    ok(!!D('#adr044-page-plot [data-drawer-id="tic-main"]') && !!P('#adr048-page-plot [data-drawer-id="tic-main"]'), "抽屉与浮窗的统筹页里各有一格「口癖」");
    ok(!D('#adr044-page-emotion [data-drawer-id="tic-main"]') && !P('#adr048-page-emotion [data-drawer-id="tic-main"]'), "情感页里没有（情感配心结，统筹配口癖）");
    const kids = Array.prototype.slice.call(P("#adr048-page-plot").children).map(x => x.getAttribute("data-drawer-id"));
    ok(kids.join("|") === "book-main|tic-main|api-plot" && D("#adr044-page-plot").firstElementChild.getAttribute("data-drawer-id") === "book-main" && !P('[data-drawer-id="tic-main"]').open, "排在账本下面、API 上面，默认折着", kids.slice(0, 3).join(","));
    ok(P("#adr048-page-emotion").firstElementChild.getAttribute("data-drawer-id") === "knot-main" && !!P("#adr044-knot-enabled") && !!P("#adr044-emotion-generate"), "情感页还是心结打头，情感导演原来的东西都在");
    ok(!!P('#adr048-page-plot [data-drawer-id="api-plot"]') && !!P("#adr044-plot-endpoint") && !!P("#adr044-book-now"), "统筹的 API 和账本都在，口癖没把它们挤掉");
    ok(P("#adr044-tic-enabled") && !P("#adr044-tic-enabled").checked && e.st().ticEnabled !== true, "开关在、默认关");
    ok(P("#adr044-tic-every").value === "10" && P("#adr044-tic-borrow").value === "plot" && T.window() === 10, "默认每 10 楼看一眼、一次连着读 10 楼、借统筹的 API");
    ok(P("#adr044-tic-api-note").textContent === "口癖用的 API：借统筹的 · plot-model", "写明用的是谁的 API", P("#adr044-tic-api-note").textContent);
    ok(P("#adr044-tic-topline").textContent === "口癖没开", "状态行：没开");
    ok(P("#adr044-tic-preset").value === "" && P("#adr044-tic-preset-note").textContent === "现在用的是出厂提示词", "提示词留空＝出厂");
    ok(!!P("#adr044-tic-tally") && !!P("#adr044-tic-ban") && !!P("#adr044-tic-mine"), "「只数一数」、点名清单、读者自己那份都在");

    section("默认关：不看、不贴");
    e.fire(); await tick(1500);
    ok(e.calls.length === 0, "没开就不发请求");
    ok(e.ear() === "", "没开，主模型耳边什么都没有");

    section("只数一数：不调模型");
    await tick(500); click(W, P("#adr044-tic-tally")); await tick(100);
    ok(e.calls.length === 0, "没发请求");
    ok(P("#adr044-tic-tally-text").textContent.indexOf("· 「" + A + "」 6 楼 / 6 次") > 0 && D("#adr044-tic-tally-text").textContent === P("#adr044-tic-tally-text").textContent, "数出来的清单两套面板里都看得到", P("#adr044-tic-tally-text").textContent);
    ok(P("#adr044-tic-status").textContent.indexOf("数完了（没调模型，没花钱）：读了 9 楼，数出 2 个反复出现的说法、1 副用得勤的句式；比喻 0 处；结构上标出 1 处一个模子的地方") > 0 && P("#adr044-tic-tally-fold").open, "状态行说清楚数出几个、结构上标出几处，那一栏自己展开", P("#adr044-tic-status").textContent);
    ok(P("#adr044-tic-tally-text").textContent.indexOf("每一楼的骨架（字数") > 0 && P("#adr044-tic-tally-text").textContent.indexOf("#3 · " + T.shape(BODIES[0]).chars + " 字 · 1 段 叙 · 叙述") > 0, "每一楼的骨架也摆在面板上", P("#adr044-tic-tally-text").textContent);
    ok(e.ear() === "" && T.state().ear === "" && T.state().ban.length === 0 && T.state().lastIdx === -1, "只是数，不动耳边、不算看过一眼");

    section("开了：没话可说时耳边是空的");
    const en = P("#adr044-tic-enabled"); en.checked = true; change(W, en); await tick(50);
    ok(e.st().ticEnabled === true && D("#adr044-tic-enabled").checked, "勾上存进设置，抽屉那份同步勾上");
    ok(e.ear() === "", "还没看过、自己也没列：耳边是空的，不白占上下文");
    ok(P("#adr044-tic-topline").textContent === "耳边现在是空的 · 攒够 10 楼看第一眼（现在 9 楼）", "状态行：攒够 10 楼才看第一眼", P("#adr044-tic-topline").textContent);
    e.fire(); await tick(1500);
    ok(e.calls.length === 0, "才 9 楼：不看");

    section("读者自己列的说法：不调模型就挂上");
    const mine = P("#adr044-tic-mine"); mine.value = "「空气仿佛凝固」\n空气仿佛凝固\n· 指节泛白"; change(W, mine); await tick(50);
    ok(e.st().ticMine === mine.value && D("#adr044-tic-mine").value === mine.value && T.mineList().join("|") === "空气仿佛凝固|指节泛白", "存进设置、两边同步、整理成清单", T.mineList().join("|"));
    ok(e.calls.length === 0 && e.ear().indexOf("【口癖 · 文笔提醒】\n最近用得太多、接下来别再出现的说法：「空气仿佛凝固」「指节泛白」\n\n以上只管怎么写，不管写什么") === 0, "立刻挂上，后面跟着固定那一句", e.ear());
    ok(e.ear().indexOf("不是换成它的近义词") > 0 && e.ear().indexOf("不要提及这段文字本身") > 0, "固定那一句：不许换近义词糊弄；不碰剧情");
    ok(e.eps[EP].pos === 1 && e.eps[EP].depth === 2 && e.eps[EP].role === 0, "贴在对话里、跟导演稿同一个深度、系统角色");
    ok(!e.eps["ARREBOL_D_KNOT"] || e.eps["ARREBOL_D_KNOT"].value === "", "用的是自己的贴耳格，没写进心结那一格");
    ok(P("#adr044-tic-topline").textContent.indexOf("耳边只挂着你自己列的 2 个说法") === 0, "状态行说挂着的是你自己列的", P("#adr044-tic-topline").textContent);

    section("第一眼：有毛病");
    e.setScript((n, body) => isTic(body) ? FIX1 : "别的回答");
    const i10 = e.addRound(BODIES[9]);
    e.fire(); await tick(2400);
    ok(e.calls.length === 1 && isTic(e.calls[0].body), "第 10 楼落地，看了第一眼", "status=" + P("#adr044-tic-status").textContent + " | busy=" + T.run.busy + " | logs=" + e.logs.slice(-3).join(" / "));
    ok(e.calls[0].url.indexOf("https://plot.example/v1") === 0 && e.calls[0].body.model === "plot-model" && e.calls[0].body.temperature === 0.5, "走的是统筹的 API，温度 0.5");
    const sys = e.calls[0].body.messages[0].content, usr = e.calls[0].body.messages[1].content;
    ok(sys.indexOf("只管一件事：主笔的文笔。不看剧情，不评人物") > 0, "提示词：只看文笔，不看剧情");
    ok(sys.indexOf("角色自己的口头禅不算") > 0 && sys.indexOf("写得好就判「没毛病」，别硬找") > 0 && sys.indexOf("换成近义词") > 0, "提示词：人设口头禅放过、不硬找、换近义词算没改");
    ok(sys.indexOf("只说怎么写，不说写什么") > 0, "提示词：给主笔的话不碰剧情");
    ok(sys.indexOf("第一层 · 说法") > 0 && sys.indexOf("第二层 · 比喻") > 0 && sys.indexOf("第三层 · 结构") > 0 && sys.indexOf("结构不换，同样算有毛病，这一层要单独判") > 0 && sys.indexOf("哪几层有毛病，哪几层都要说到") > 0, "提示词：说法、比喻、结构各一层；哪几层有毛病就都说到");
    ok(sys.indexOf("要的是换着来，不是从一个模子换到另一个模子") > 0 && sys.indexOf("从一种固定的收法换成了另一种固定的收法，也算没改") > 0, "提示词：结构要给出路、要换着来；换成另一个模子算没改");
    ok(sys.indexOf("【结构】走法、开头、收尾、段落骨架上的毛病，和接下来怎么换着来") > 0 && sys.indexOf("【比喻】总拿同一类东西作比") > 0 && sys.indexOf("【走法】先写这一栏，再判") > 0, "输出格式里比喻、结构各一栏，先拆走法再判");
    ok(sys.indexOf("【程序数出来、量出来的 · 数字是准的，算不算毛病你来判】\n读了 #3–#" + i10 + " 共 10 楼") > 0 && sys.indexOf("· 「" + A + "」 6 楼 / 6 次") > 0, "程序数出来的清单交给了她");
    ok(sys.indexOf("每一楼的骨架（字数 · 段数 · 每段怎么起头：叙＝叙述，话＝台词 · 收在什么上）：\n#3 · ") > 0 && sys.indexOf("#9 · " + T.shape(BODIES[3]).chars + " 字 · 1 段 叙 · 一句问话") > 0, "每一楼的骨架也交给了她", sys.slice(sys.indexOf("每一楼的骨架"), sys.indexOf("每一楼的骨架") + 160));
    ok(sys.indexOf("开头：10 楼里有 8 楼用「沈砚」起头") > 0, "开头的重复也交给了她");
    ok(sys.indexOf("【每一楼怎么开头】\n#3 沈砚把伞收进柜台，" + A + "。") > 0 && sys.indexOf("【每一楼怎么收尾】\n#3 雨还在下。") > 0, "每楼的第一句、最后一句摆在一起");
    ok(sys.indexOf("【最近 10 楼原文 · 只有主笔写的楼，从旧到新】\n[#3 · 沈砚]\n沈砚把伞收进柜台") > 0 && sys.indexOf("[#" + i10 + " · 沈砚]\n沈砚送她到门口。") > 0, "连着读的是这 10 楼的原文");
    ok(sys.indexOf("这楼被藏了") < 0 && sys.indexOf("我说：别再") < 0 && sys.indexOf("我看着他") < 0, "隐藏楼、用户写的楼一个字不读");
    ok(sys.indexOf("当铺柜台后面的小隔间") < 0 && sys.indexOf("两人还僵着") < 0, "状态栏和摘要不读");
    ok(sys.indexOf("沈砚是城南当铺的少东家") < 0, "不读角色卡（只看文笔，用不着）");
    ok(usr.indexOf("（还没有。这是你第一次看这部小说的文笔。）") > 0 && usr.indexOf("【此刻挂在主笔耳边的】\n（没有）") > 0, "第一次看：记录是空的");
    ok(usr.indexOf("【读者自己点名不想看到的说法 · 一直挂着，不用你再写】\n「空气仿佛凝固」「指节泛白」") > 0 && sys.indexOf("读者自己点名的说法在这几楼里：「空气仿佛凝固」没出现；「指节泛白」没出现。") > 0, "读者自己列的也告诉她，并替她数好");
    ok(e.ear().indexOf("【口癖 · 文笔提醒】\n十楼里有六楼让他嘴角勾起一抹弧度，这个动作别再给他了；想写他在笑，就写他手上在做什么。\n八楼都用他的名字起头。接下来换着来：") === 0, "那几句挂上了：说法一段，结构一段", e.ear().slice(0, 120));
    ok(e.ear().indexOf("接下来别再出现的说法：「" + A + "」「" + B + "」「空气仿佛凝固」「指节泛白」\n\n以上只管怎么写") > 0, "点名的说法挂上了：她的在前，你自己的在后", e.ear());
    ok(e.ear().indexOf("喉结滚了滚") < 0, "原文里根本没有的说法（她编的）：没挂");
    ok(e.ear().indexOf("动作库太小") < 0, "「评语」是给读者看的，不进主模型耳朵");
    const s1 = T.state();
    ok(s1.lastIdx === i10 && s1.earFloor === i10 && s1.earBy === "her" && s1.ban.join("|") === A + "|" + B && s1.notes.length === 1 && s1.notes[0].n === 10 && s1.notes[0].say.indexOf("句子干净") === 0, "记进这把聊天自己的记录");
    ok(e.meta().arrebol_d_tic && e.meta().arrebol_d_tic.ear === s1.ear && e.meta().arrebol_d_tic.tally.indexOf("共 10 楼") > 0, "记录存在聊天文件里（跟着聊天走），数出来的清单也存着");
    ok(P("#adr044-tic-ear").value === s1.ear && D("#adr044-tic-ear").value === s1.ear && P("#adr044-tic-ban").value === A + "\n" + B, "两套面板的框里都回填了那几句和点名清单");
    ok(P("#adr044-tic-status").textContent.indexOf("#" + i10 + "：有毛病（说法、结构都有） ✓") > 0 && P("#adr044-tic-status").textContent.indexOf("点名 2 个说法（另有 1 个原文里找不到，没挂）") > 0 && P("#adr044-tic-status").textContent.indexOf("评语：句子干净") > 0, "状态行说清楚判了什么、丢了几个", P("#adr044-tic-status").textContent);
    ok(P("#adr044-tic-log").textContent.indexOf("#" + i10 + " · 有毛病（连着读了 10 楼）") === 0 && P("#adr044-tic-log").textContent.indexOf("点名：「" + A + "」「" + B + "」") > 0, "「最近几次」里看得到");

    section("v1.66.0 看一眼：三层都有就都说到；挑错了的不递");
    {
        const e2 = build({ floors: 0, settings: { ticEnabled: true } });
        await boot(e2);
        const T2 = e2.T(), P2 = s => e2.doc.querySelector("#adr048-popup-body " + s), W2 = e2.win;
        const look = async say => { e2.setScript((n, body) => isTic(body) ? say : "别的回答"); const n = e2.calls.length; click(W2, P2("#adr044-tic-now")); await until(() => e2.calls.length > n && !T2.run.busy); };
        ["他推开门，把伞靠在墙边。「来了。」", "信是中午到的，她看完就烧了，灰落在鞋面上。", "「你坐。」\n「不坐。」\n他站着把话听完，转身走了。", "船没到。他在茶棚里坐了两个时辰。\n摊主没收他的钱。", "井开了，绳子放下去十二丈。\n「有东西吗？」\n捞上来的是一只空盒子，她拿去垫了桌脚，再没提过。", "他把当票重新誊了一遍，墨洇开了，又誊了一遍，天亮才睡。"].forEach(x => e2.addRound(x));
        await tick(600);
        await look("【走法】\n#3 动作 → 台词\n【比一比】开头 先写动作 2 楼；收尾 停在动作上 2 楼\n【判断】有毛病\n【结构】总收在动作上，换着来。\n【别再用】\n灰落在鞋面上\n【评语】干净。");
        ok(e2.ear() === "" && T2.state().ear === "" && T2.state().notes.length === 1 && T2.state().notes[0].v === "ok", "她自己数下来都不到一半，点名的也只出现过一回：当没毛病，主模型什么都听不到", e2.ear());
        ok(P2("#adr044-tic-status").textContent.indexOf("没毛病（她挑出来的几处不够数，不算）") > 0, "状态行说明白为什么不算", P2("#adr044-tic-status").textContent);
        ok(P2("#adr044-tic-way").textContent.indexOf("#3 动作 → 台词\n\n比一比：开头 先写动作 2 楼") === 0, "她拆的走法摆在面板上", P2("#adr044-tic-way").textContent);
        await tick(500);
        await look("【走法】\n#3 动作 → 台词\n【比一比】收尾 停在动作上 2 楼\n【判断】有毛病\n【比喻】喻体总是水，少打比方。\n【结构】总收在动作上，换着来。\n【评语】干净。");
        ok(e2.ear().indexOf("【口癖 · 文笔提醒】\n喻体总是水，少打比方。\n") === 0 && e2.ear().indexOf("总收在动作上") < 0, "比喻那栏照挂，站不住的结构那栏不递", e2.ear().slice(0, 80));
        ok(P2("#adr044-tic-status").textContent.indexOf("有毛病（比喻）") > 0 && P2("#adr044-tic-status").textContent.indexOf("数下来不到一半的楼，没递") > 0, "状态行说清楚哪层挂了、哪层没递", P2("#adr044-tic-status").textContent);
        await tick(500);
        await look("【走法】\n#3 动作 → 台词\n【比一比】收尾 停在动作上 5 楼\n【判断】有毛病\n【笔病】少说破。\n【比喻】喻体总是水，少打比方。\n【结构】总收在动作上，换着来。\n【评语】干净。");
        ok(e2.ear().indexOf("【口癖 · 文笔提醒】\n少说破。\n喻体总是水，少打比方。\n总收在动作上，换着来。\n") === 0 && P2("#adr044-tic-status").textContent.indexOf("有毛病（说法、比喻、结构都有）") > 0, "三层都有毛病：三层都递到", e2.ear().slice(0, 90));
        ok(e2.ear().indexOf("比一比") < 0 && e2.ear().indexOf("#3 动作") < 0 && e2.calls.length === 3, "走法和数目不进主模型耳朵；一眼还是只调一次模型");
        const sysF = e2.calls[2].body.messages[0].content;
        ok(sysF.indexOf("每一楼写多长是读者定的") > 0 && sysF.indexOf("平常话不算口癖") > 0 && sysF.indexOf("挑错了比漏掉更坏") > 0, "提示词：不管篇幅、不挑平常话、宁可漏不可错");
        ok(T2.presetText() === T2.preset, "没改过提示词：用新的出厂");
        e2.st().ticPreset = PRESET_1570; T2.sync();
        ok(T2.presetText() === T2.preset && P2("#adr044-tic-preset").value === "" && P2("#adr044-tic-preset-note").textContent === "现在用的是出厂提示词", "点过「填入出厂来改」却一个字没动的旧提示词：当没改过，跟着新的走", P2("#adr044-tic-preset-note").textContent);
        e2.st().ticPreset = PRESET_1570 + "\n别管标点。"; T2.sync();
        ok(T2.presetText() === PRESET_1570 + "\n别管标点。" && P2("#adr044-tic-preset").value === T2.presetText(), "动过一个字就是改过的：照他的来");
        e2.st().ticPreset = "你只管一件事：别让他再挑眉。";
        ok(T2.presetText() === "你只管一件事：别让他再挑眉。" && T2.messages(e2.chat.length - 1, T2.state()).messages[0].content.indexOf("【比喻】总拿同一类东西作比") > 0, "改过提示词的：用他改的，比喻和走法这几栏由格式带上，照样看");
    }

    section("到点才看");
    e.fire(); await tick(1500);
    ok(e.calls.length === 1, "同一版的同一楼不看第二遍");
    e.addRound("他去添了一回炭。屋里暖了些。"); e.fire(); await tick(1500);
    e.addRound("账本翻到一半，他" + B + "，又合上了。"); e.fire(); await tick(1500);
    ok(e.calls.length === 1, "隔了 1、2 楼：还没到点，不看");
    ok(P("#adr044-tic-topline").textContent === "耳边挂着第 #" + i10 + " 楼时她说的（点名 2 个说法） · 再过 8 楼看一眼", "状态行倒数", P("#adr044-tic-topline").textContent);
    ok(e.ear().indexOf("十楼里有六楼") > 0, "没到点的这几楼，那几句一直挂着");

    section("第二眼：没毛病——不换稿");
    e.setScript((n, body) => isTic(body) ? OK1 : "别的回答");
    for (let i = 0; i < 7; i++) e.addRound("这是第 " + "甲乙丙丁戊己庚"[i] + " 段，写的是" + ["炭盆", "门闩", "茶渍", "旧伞", "铜钱", "灯罩", "雨痕"][i] + "。");
    const i20 = e.addRound("她把伞留下了。他看了很久那把伞，问：「你说呢？」");
    e.fire(); await tick(2400);
    ok(e.calls.length === 2, "隔了 10 楼：到点，看第二眼");
    const sys2 = e.calls[1].body.messages[0].content, usr2 = e.calls[1].body.messages[1].content;
    ok(usr2.indexOf("#" + i10 + " 有毛病：十楼里有六楼") > 0 && usr2.indexOf("｜点名：「" + A + "」「" + B + "」（评语：句子干净") > 0, "她看得见自己上次说了什么、点过哪些");
    ok(usr2.indexOf("【此刻挂在主笔耳边的】\n十楼里有六楼") > 0 && usr2.indexOf("点名别再用的：「" + A + "」「" + B + "」") > 0, "也看得见此刻挂着的是哪几句");
    ok(sys2.indexOf("回头查 · 点过名的说法在 #" + i10 + " 之后：「" + A + "」没再出现；「" + B + "」又出现 1 次（#" + (i10 + 4) + "）。") > 0, "挂上提醒之后又犯了几次，程序替她数好", sys2.slice(sys2.indexOf("回头查"), sys2.indexOf("回头查") + 90));
    ok(sys2.indexOf("[#3 · 沈砚]") < 0 && sys2.indexOf("【最近 10 楼原文") > 0, "只连着读最近 10 楼，更早的不读");
    ok(e.ear().indexOf("十楼里有六楼") > 0 && T.state().ban.join("|") === A + "|" + B, "判没毛病：耳边原来挂着的不动");
    const s2 = T.state();
    ok(s2.lastIdx === i20 && s2.earFloor === i10 && s2.notes.length === 2 && s2.notes[1].v === "ok" && s2.notes[1].say.indexOf("这几楼换了写法") === 0, "记一笔没毛病，从这一楼重新数");
    ok(P("#adr044-tic-status").textContent.indexOf("没毛病，耳边原来挂着的不动 · 评语：这几楼换了写法") > 0, "状态行说没换", P("#adr044-tic-status").textContent);

    section("第三眼：换一批");
    e.setScript((n, body) => isTic(body) ? FIX2 : "别的回答");
    for (let i = 0; i < 9; i++) e.addRound("第 " + "子丑寅卯辰巳午未申"[i] + " 回写了些别的。他问：「你说呢？」");
    const i30 = e.addRound("他又问了一遍：「你说呢？」");
    e.fire(); await tick(2400);
    ok(e.calls.length === 3, "又隔 10 楼：看第三眼");
    const sys3 = e.calls[2].body.messages[0].content;
    ok(sys3.indexOf("收尾：10 楼里有 10 楼收在一句问话上（") > 0, "这十楼每楼都收在一句问话上：程序量出来、标给了她", sys3.slice(sys3.indexOf("读了 #"), sys3.indexOf("读了 #") + 300));
    ok(e.ear().indexOf("【口癖 · 文笔提醒】\n连着几楼都收在一句反问上。接下来每一楼换一种收法：") === 0 && e.ear().indexOf("十楼里有六楼") < 0 && e.ear().indexOf("\n无\n") < 0, "只有结构有毛病也换稿：挂上的是怎么换着收尾，旧的撤下", e.ear().slice(0, 90));
    ok(e.ear().indexOf("「你说呢」「空气仿佛凝固」「指节泛白」") > 0 && e.ear().indexOf(A) < 0, "点名清单也换成新的；你自己列的还在", e.ear());
    ok(T.state().earFloor === i30 && T.state().ban.join("|") === "你说呢", "记成这一楼说的");

    section("自己改、撤下");
    const ta = P("#adr044-tic-ear"); ta.value = "少写眼睛，多写手。"; change(W, ta); await tick(50);
    ok(e.ear().indexOf("【口癖 · 文笔提醒】\n少写眼睛，多写手。\n最近用得太多") === 0 && D("#adr044-tic-ear").value === "少写眼睛，多写手。" && T.state().earBy === "hand", "自己改完点别处：按改的贴上，抽屉那份同步，记成手写");
    const tb = P("#adr044-tic-ban"); tb.value = "你说呢\n「声音低哑」"; change(W, tb); await tick(50);
    ok(T.state().ban.join("|") === "你说呢|声音低哑" && e.ear().indexOf("「你说呢」「声音低哑」「空气仿佛凝固」") > 0 && D("#adr044-tic-ban").value === tb.value, "点名清单也能自己删改", T.state().ban.join("|"));
    ok(P("#adr044-tic-topline").textContent.indexOf("耳边挂着你手写的（点名 2 个说法）") === 0, "状态行写着是你手写的", P("#adr044-tic-topline").textContent);
    click(W, P("#adr044-tic-clear")); await tick(600);
    ok(T.state().ear === "" && T.state().ban.length === 0 && e.ear().indexOf("【口癖 · 文笔提醒】\n最近用得太多、接下来别再出现的说法：「空气仿佛凝固」「指节泛白」") === 0, "撤下她说的：只剩你自己列的那份", e.ear());
    ok(T.state().notes.length === 3, "撤下不动记录");
    mine.value = ""; change(W, mine); await tick(50);
    ok(e.ear() === "" && e.st().ticMine === "", "你自己那份也清空：耳边回到空的");

    section("现在看一眼");
    e.setScript((n, body) => isTic(body) ? FIX2 : "别的回答");
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1900);
    ok(e.calls.length === 4 && e.ear().indexOf("连着几楼都收在一句反问上") > 0, "不到点也能手动看一眼，看完挂上");

    section("出错不乱动");
    e.setScript(() => "【分析】一大段别的东西\n【建议】多写点心理");
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1900);
    ok(e.calls.length === 5 && e.ear().indexOf("连着几楼都收在一句反问上") > 0 && T.state().notes.length === 4, "回话认不出来：耳边那几句和记录都不动");
    ok(P("#adr044-tic-status").textContent.indexOf("这一眼没看成") === 0, "状态行报错", P("#adr044-tic-status").textContent);
    e.setScript(() => "【判断】有毛病\n【别再用】\n喉结滚了滚\n指尖微微发颤");
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1900);
    ok(e.calls.length === 6 && T.state().notes.length === 4 && e.ear().indexOf("喉结") < 0, "只点了名、点的又全是原文里没有的：这一眼不收");
    ok(P("#adr044-tic-status").textContent.indexOf("原文里一个都找不到") > 0, "状态行说清楚为什么不收", P("#adr044-tic-status").textContent);

    section("看的时候楼变了 / 换了聊天：作废");
    e.setScript((n, body) => isTic(body) ? FIX1 : "别的回答");
    e.hangNext();
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1200);
    ok(e.calls.length === 7 && P("#adr044-tic-now").disabled && !P("#adr044-tic-stop").disabled, "请求挂着：「现在看一眼」灰掉，「打断」亮起");
    const last = e.chat.length - 1;
    e.chat[last].mes = "这一楼被重 roll 了，是完全不同的一段。";
    e.unhang(); e.release(); await tick(600);
    ok(e.ear().indexOf("连着几楼都收在一句反问上") > 0 && T.state().notes.length === 4, "回来时那一楼已经不是原来那版：作废，不挂");
    ok(P("#adr044-tic-status").textContent.indexOf("这一眼作废") > 0, "状态行说作废", P("#adr044-tic-status").textContent);

    e.hangNext();
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1200);
    const metaA = e.meta();
    e.switchChat("another-chat", {});
    e.unhang(); e.release(); await tick(1500);
    ok(!e.meta().arrebol_d_tic || !(e.meta().arrebol_d_tic.notes || []).length, "换了聊天：回来的那一眼不写进新聊天");
    ok((metaA.arrebol_d_tic.notes || []).length === 4, "原来那把聊天的记录也没被写乱");
    ok(e.ear() === "", "新聊天耳边是空的，没带上一把聊天的话", e.ear().slice(0, 60));
    ok(P("#adr044-tic-ear").value === "" && P("#adr044-tic-ban").value === "", "面板的框也清成新聊天的");
    e.switchChat("tic-test", metaA); await tick(1500);
    ok(e.ear().indexOf("连着几楼都收在一句反问上") > 0 && P("#adr044-tic-ear").value.indexOf("连着几楼") === 0, "切回来：按这把聊天自己的记录重贴");

    section("打断");
    e.hangNext();
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1200);
    await tick(500); click(W, P("#adr044-tic-stop")); await tick(600);
    e.unhang();
    ok(P("#adr044-tic-status").textContent.indexOf("这一眼打断了") === 0 && !P("#adr044-tic-now").disabled, "打断：耳边那几句没动，按钮放回来", P("#adr044-tic-status").textContent);

    section("总开关与关闭");
    await tick(500); click(W, d.querySelector("#adr044-master-toggle")); await tick(300);
    ok(e.st().masterEnabled === false && e.ear() === "", "「小红霞正在运行」关掉：口癖的贴耳格清空");
    ok(P("#adr044-tic-topline").textContent.indexOf("关着，不看也不贴") > 0, "状态行说明原因", P("#adr044-tic-topline").textContent);
    const n0 = e.calls.length;
    for (let i = 0; i < 10; i++) e.addRound();
    e.fire(); await tick(1500);
    ok(e.calls.length === n0, "总开关关着：到点也不看");
    await tick(500); click(W, d.querySelector("#adr044-master-toggle")); await tick(600);
    ok(e.ear().indexOf("连着几楼都收在一句反问上") > 0, "再打开：原样贴回来");
    const off = P("#adr044-tic-enabled"); off.checked = false; change(W, off); await tick(50);
    ok(e.ear() === "" && T.state().notes.length === 4, "关掉口癖：耳边撤干净，记录留着");

    section("设置");
    const ev = P("#adr044-tic-every"); ev.value = "0"; change(W, ev); await tick(50);
    ok(e.st().ticEvery === 10 && ev.value === "10", "间隔填 0：回到默认 10");
    ev.value = "999"; change(W, ev); await tick(50);
    ok(e.st().ticEvery === 50 && T.window() === 20, "间隔封顶 50；一次最多连着读 20 楼");
    ev.value = "3"; change(W, ev); await tick(50);
    ok(T.every() === 3 && T.window() === 5, "间隔 3：每 3 楼看一眼，但一次至少连着读 5 楼");
    const bw = P("#adr044-tic-borrow"); bw.value = "emotion"; change(W, bw); await tick(50);
    ok(e.st().ticBorrow === "emotion" && T.apiCfg().model === "emo-model" && P("#adr044-tic-api-note").textContent === "口癖用的 API：借情感导演的 · emo-model", "改成借情感导演的 API");
    e.st().emotionModel = "";
    ok(T.apiNote().indexOf("那边地址或模型还空着") > 0, "借的那边没填：说清楚");
    e.st().emotionModel = "emo-model";
    await tick(500); click(W, P("#adr044-tic-preset-fill")); await tick(100);
    ok(e.st().ticPreset === T.preset && P("#adr044-tic-preset").value === T.preset, "「填入出厂来改」：把出厂提示词放进框里");
    const pt = P("#adr044-tic-preset"); pt.value = "你只管一件事：别让他再挑眉。"; change(W, pt); await tick(50);
    ok(T.presetText() === "你只管一件事：别让他再挑眉。" && D("#adr044-tic-preset").value === pt.value, "改过的提示词存下、两边同步");
    e.setScript(() => "【判断】有毛病\n【笔病】他挑眉挑得太勤了。");
    await tick(500); click(W, P("#adr044-tic-now")); await tick(1900);
    const lastSys = e.calls[e.calls.length - 1].body.messages[0].content;
    ok(lastSys.indexOf("你只管一件事：别让他再挑眉。") === 0 && lastSys.indexOf("【判断】没毛病 / 有毛病") > 0 && lastSys.indexOf("【最近 5 楼原文") > 0, "用上了改过的提示词；输出格式仍由代码接上；这回连着读 5 楼");
    ok(e.calls[e.calls.length - 1].url.indexOf("https://emo.example/v1") === 0, "走的是情感导演的 API");
    ok(e.ear() === "", "口癖关着时手动看一眼：记下了，但不进主模型耳朵");
    ok(T.state().ear === "他挑眉挑得太勤了。", "那几句存着，开了就挂上");
    await tick(500); click(W, P("#adr044-tic-preset-reset")); await tick(100);
    ok(e.st().ticPreset === "" && T.presetText() === T.preset, "恢复出厂＝留空");

    section("清空记录");
    await tick(500); click(W, P("#adr044-tic-reset")); await tick(100);
    ok(T.state().notes.length === 5, "第一下只是问一句，不清");
    await tick(500); click(W, P("#adr044-tic-reset")); await tick(100);
    ok(T.state().notes.length === 0 && T.state().ear === "" && T.state().lastIdx === -1 && T.state().tally === "", "再点一次才清空");

    section("删楼之后");
    const st0 = T.state(); st0.lastIdx = 9999; T.saveState(st0);
    en.checked = true; change(W, en); await tick(50);
    e.setScript(() => OK1);
    e.addRound(); e.fire(); await tick(2400);
    ok(T.state().lastIdx === e.chat.length - 1, "上次看的那一楼已经不存在（删过楼）：从头数，不卡死");

    section("老聊天里才打开：下一层就看");
    const e2 = build({ floors: 14, settings: { ticEnabled: true } });
    await boot(e2);
    const T2 = e2.T();
    ok(e2.doc.querySelector("#adr048-popup-body #adr044-tic-topline").textContent === "耳边现在是空的 · 下一层楼落地就看第一眼", "楼早就够了：状态行说下一层就看", e2.doc.querySelector("#adr048-popup-body #adr044-tic-topline").textContent);
    e2.setScript((n, body) => isTic(body) ? FIX1 : "别的回答");
    e2.addRound("他把灯挑亮了些。"); e2.fire(); await tick(2400);
    ok(e2.calls.length === 1 && T2.state().notes.length === 1 && T2.state().notes[0].n === 10, "不用再等十楼：下一层落地就看第一眼，连着读最近 10 楼");

    section("楼太少");
    const e3 = build({ floors: 1 });
    await boot(e3);
    await tick(500); click(e3.win, e3.doc.querySelector("#adr048-popup-body #adr044-tic-now")); await tick(1500);
    ok(e3.calls.length === 0 && e3.doc.querySelector("#adr048-popup-body #adr044-tic-status").textContent.indexOf("主笔写的楼不到 2 层") === 0, "只有 1 楼：手动看也不发请求，说清楚", e3.doc.querySelector("#adr048-popup-body #adr044-tic-status").textContent);

    section("不碰别人");
    ok(e.logs.concat(e2.logs, e3.logs).filter(l => l.indexOf("ERR ") === 0).length === 0, "全程没有 console.error", e.logs.concat(e2.logs, e3.logs).filter(l => l.indexOf("ERR ") === 0).slice(0, 2).join(" | "));
    ok(e.calls.concat(e2.calls).every(c => isTic(c.body) || c.body.messages[0].content.indexOf("你只管一件事") === 0), "全程只发了口癖自己的请求，没惊动两位导演和心结");
    ok(!e.meta().arrebol_d_knot && (!e.eps["ARREBOL_D_KNOT"] || e.eps["ARREBOL_D_KNOT"].value === ""), "心结的记录和贴耳格一个字没动");

    console.log("\n" + "═".repeat(32));
    console.log("通过 " + PASS + " · 失败 " + FAIL);
    if (FAIL) { console.log("失败项：\n  - " + failures.join("\n  - ")); process.exit(1); }
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
