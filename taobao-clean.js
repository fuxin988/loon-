// 淘宝集成版 v2.0：首页去广告 + 商详比价（单脚本分发，避免两插件脚本排序冲突）
var __tbUrl = ($request && $request.url) || "";
var __tbDispatch = __tbUrl.indexOf("/amdc/mobileDispatch") !== -1;

// ===== HTTPDNS dispatch 改写（tb_price 原版配套）：清 guide-acs/trade-acs 直连 IP，防绕 MitM =====
(function () {
  var u = ($request && $request.url) || "";
  if (u.indexOf("/amdc/mobileDispatch") === -1) return;
  var BLOCK = ["guide-acs.m.taobao.com", "trade-acs.m.taobao.com"];
  try {
    if (typeof $response !== "undefined" && $response && $response.body) {
      var raw = $response.body, obj = null, b64 = false;
      try { obj = JSON.parse(raw); } catch (e) {
        try { obj = JSON.parse(decodeURIComponent(escape(atob(raw)))); b64 = true; } catch (e2) {}
      }
      if (obj && Array.isArray(obj.dns)) {
        var changed = false;
        obj.dns.forEach(function (el) { if (el && BLOCK.indexOf(el.host) !== -1 && el.ips && el.ips.length) { el.ips = []; changed = true; } });
        if (changed) { var out = JSON.stringify(obj); $done({ body: b64 ? btoa(unescape(encodeURIComponent(out))) : out }); return; }
      }
      $done({}); return;
    }
    var body = ($request && $request.body) || "";
    if (body.indexOf("domain") !== -1) {
      var pairs = body.split("&"), changed2 = false;
      pairs = pairs.map(function (p) {
        var i = p.indexOf("="); if (i === -1) return p;
        var k = p.slice(0, i), v = p.slice(i + 1);
        if (decodeURIComponent(k) !== "domain") return p;
        var doms = decodeURIComponent(v).split(/\s+/).filter(function (d) { return d && BLOCK.indexOf(d) === -1; });
        changed2 = true;
        return k + "=" + encodeURIComponent(doms.join(" "));
      });
      if (changed2) { $done({ body: pairs.join("&") }); return; }
    }
    $done({});
  } catch (e) { $done({}); }
})();
if (!__tbDispatch) {
// 淘宝首页净化（集成版 v2.0）（导购流版，自写实现）
// 只处理 guide-acs 首页接口：删直播/百亿补贴/秒杀三卡、活动会场楼层、金刚区、红包浮条/弹窗，
// 顶部频道只留关注/推荐，搜索框清滚动热词；商品流（guess/已售）保留。交易流 trade-acs 不碰。
(function () {
  if (!/guide-acs\.m\.taobao\.com\/gw\/mtop\.(?:taobao\.wireless\.home|relationrecommend)/.test(($request&&$request.url)||"")) return;
  try {
    if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
    var body = $response.body;
    if (typeof body !== "string") { $done({}); return; }
    // 关键词预检：无目标标记零解析直通，避免拖慢商品流分页
    if (!/categorytab|dxsearchbar|淘宝直播|百亿补贴|淘宝秒杀|礼遇|红包|bottomfloat|poplayer|kingkong|gongge|huichang|homePagePop/.test(body)) { $done({}); return; }
    var root = JSON.parse(body);
    if (!root || !root.data || typeof root.data !== "object") { $done({}); return; }
    var changed = false;

    function collectText(node, limit) {
      var out = "";
      (function walk(o, d) {
        if (!o || d > 7 || out.length >= limit) return;
        if (typeof o === "string") { if (o.length < 240) out += o + " "; }
        else if (Array.isArray(o)) { for (var i = 0; i < Math.min(o.length, 10); i++) walk(o[i], d + 1); }
        else if (typeof o === "object") { for (var k in o) { out += k + ":"; walk(o[k], d + 1); if (out.length >= limit) return; } }
      })(node, 0);
      return out;
    }

    function cleanTabs(sec) {
      var tabs = sec && sec.content && sec.content.tabs;
      if (!tabs || typeof tabs !== "object") return;
      var keys = Object.keys(tabs).sort(function (a, b) { return Number(a) - Number(b); });
      var kept = keys.map(function (k) { return tabs[k]; }).filter(function (t) {
        if (!t || typeof t !== "object") return true;
        var tid = String(t.tabId || "").toLowerCase();
        var txt = String(t.text || "").trim();
        return tid === "subscribe" || tid === "recommend" || txt === "关注" || txt === "推荐";
      });
      if (kept.length && kept.length < keys.length) {
        var next = {};
        kept.forEach(function (t, i) { next[String(i)] = t; });
        sec.content.tabs = next;
        changed = true;
      }
    }

    function cleanSearchBar(sec) {
      (function walk(o, d) {
        if (!o || d > 8 || typeof o !== "object") return;
        if (Array.isArray(o)) { o.forEach(function (v) { walk(v, d + 1); }); return; }
        for (var k in o) {
          var lk = k.toLowerCase();
          if ((lk === "displaytext" || lk === "defaultword" || lk === "placeholder" || lk === "showtext" || lk === "hint" || lk === "shadeword" || lk === "tagtext" || lk === "searchtext") && typeof o[k] === "string" && o[k]) {
            o[k] = ""; changed = true;
          } else if (lk === "searchtextconfig" && typeof o[k] === "string" && o[k].length > 2) {
            o[k] = "{}"; changed = true;
          } else walk(o[k], d + 1);
        }
      })(sec, 0);
    }

    function isJunk(sec) {
      if (!sec || typeof sec !== "object") return false;
      var bc = String(sec.sectionBizCode || "").toLowerCase();
      if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
      var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
      if (/wind_vane|rank_card|billboard|feedback_collection|item_common_ip_image|marketing_ip_card/.test(tpl)) return true;
      var ft = String((sec.args && sec.args.utLogMapEdge && sec.args.utLogMapEdge.feedsType) || "").toUpperCase();
      if (ft === "MARKET_ACTIVITY") return true;
      if (/icon_and_miniapp|kingkong|icon_slider|gongge|zhuhuichang|huichang|coupon|bottomfloat|poplayer|floatbar|brand_banner|marketing_card|rank|billboard/.test(bc)) return true;
      if (/(^|_)ad(_|$)/.test(bc)) return true;
      var isGuess = bc.indexOf("home_") === 0 && bc.indexOf("guess") >= 0;
      var s = collectText(sec, 1200);
      if (isGuess) return s.indexOf('"x_ad":"1"') >= 0 || s.indexOf("x_ad:1") >= 0;
      if (/已售|人付款|人收货/.test(s)) return false;
      if (s.indexOf("淘宝直播") >= 0 && /淘宝秒杀|百亿补贴|直播有好价/.test(s)) return true;
      if (/双旦礼遇|礼遇季/.test(s) && /红包|购物金|待使用|惊喜/.test(s)) return true;
      if (s.indexOf("频道专享红包") >= 0 || s.indexOf("外卖红包") >= 0) return true;
      if (/无门槛.*红包|惊喜红包/.test(s) && /去使用|仅剩|待使用/.test(s)) return true;
      if (s.indexOf("消费券") >= 0 && /去使用|立即使用|仅剩|待使用|叠加/.test(s)) return true;
      return false;
    }

    var POP_KEYS = ["pop", "pops", "popData", "popDatas", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"];
    function stripPops(obj) {
      if (!obj || typeof obj !== "object") return;
      if (Array.isArray(obj.homePagePopDatas) && obj.homePagePopDatas.length) { obj.homePagePopDatas = []; changed = true; }
      POP_KEYS.forEach(function (k) { if (obj[k]) { delete obj[k]; changed = true; } });
      var tvs = obj.topViewSplashSection;
      if (tvs && typeof tvs === "object") {
        if (Array.isArray(tvs.sections) && tvs.sections.length) { tvs.sections = []; changed = true; }
        if (Array.isArray(tvs.sectionList) && tvs.sectionList.length) { tvs.sectionList = []; changed = true; }
      }
    }

    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      for (var ck in conts) {
        var cobj = conts[ck];
        if (!cobj || typeof cobj !== "object") continue;
        stripPops(cobj);
        ["base", "delta"].forEach(function (branch) {
          var b = cobj[branch];
          if (!b || typeof b !== "object") return;
          stripPops(b);
          if (!Array.isArray(b.sections) || !b.sections.length) return;
          var next = [];
          b.sections.forEach(function (sec) {
            var bc = String((sec && sec.sectionBizCode) || "").toLowerCase();
            if (bc === "categorytab") { cleanTabs(sec); next.push(sec); return; }
            if (bc === "dxsearchbar" || bc.indexOf("searchbar") >= 0) { cleanSearchBar(sec); next.push(sec); return; }
            if (isJunk(sec)) { changed = true; return; }
            next.push(sec);
          });
          if (next.length) b.sections = next; // 全删光守卫：结构对不上原样放行，防首页空白
        });
      }
    }
    stripPops(root.data);
    if (!changed) { $done({}); return; }
    $done({ body: JSON.stringify(root) });
  } catch (e) {
    $done({});
  }
})();

}
if (!__tbDispatch) {
// 淘宝比价（集成版 v2.0）（自写实现）
// 植入方式复刻公开淘宝比价 tb_price（yichahucha/surge）：
// 拦截 trade-acs 商详 mtop.taobao.detail.getdetail，取 itemId 拼商品链接查历史价，
// 注入 apiStack 消费者保障区（tradeConsumerProtection 优先，其次 consumerProtection），
// 注入不了（useWap/天猫国际/无 apiStack）改系统通知。
// 历史价数据源：慢慢买 App 现行接口链（getItemBasicInfo→getHistoryTrend→priceRemark），
// 需先打开慢慢买 App「我的」抓 CK（本脚本请求阶段自动保存），与现行京东比价同源。
// 异常/超时一律原样放行商详，绝不卡页面。
(function () {
var CK_KEY = "manmanbuy_val";
var SECRET = "3E41D1331F5DDAFCD0A38FE2D52FF66F";
var url = ($request && $request.url) || "";

function notify(t, s, b) { try { $notification.post(t, s || "", b || "");} catch (e) {}}

// ---- 慢慢买 CK 抓取（请求阶段）----
if (url.indexOf("manmanbuy.com")!== -1 && typeof $response === "undefined") {
try {
var reqBody = ($request && $request.body) || "";
if (reqBody && reqBody.indexOf("c_mmbDevId")!== -1) {
var oldCk = null; try { oldCk = $persistentStore.read(CK_KEY);} catch (e) {}
if (oldCk !== reqBody) { $persistentStore.write(reqBody, CK_KEY); notify("淘宝比价", "获取慢慢买CK成功🎉", "进淘宝商详即可看历史价格"); }
}
} catch (e) {}
$done({});
return;
}

// ---- 商详注入（响应阶段）----
if (url.indexOf("mtop.taobao.detail.getdetail") === -1) { return; } // 非商详不 $done，避免覆盖首页净化结果
var origBody = ($response && $response.body) || "";
var finished = false;
function finish(body) {
if (finished) return;
finished = true;
$done(body && body!== origBody? { body: body}: {});
}
// 超时兜底：查价慢不拖商详
setTimeout(function () { finish(origBody);}, 9000);

var obj;
try { obj = JSON.parse(origBody);} catch (e) { finish(origBody); return;}
var itemId = obj && obj.data && ((obj.data.item && obj.data.item.itemId) || obj.data.itemId || (obj.data.itemInfo && obj.data.itemInfo.itemId));
if (!itemId) { finish(origBody); return;}
var shareUrl = "https://item.taobao.com/item.htm?id=" + itemId;

var ckRaw = null;
try { ckRaw = $persistentStore.read(CK_KEY);} catch (e) {}
if (!ckRaw) {
notify("淘宝比价", "请先打开慢慢买App点我的", "获取CK成功后进商详即可看历史价格");
finish(origBody);
return;
}
var ck = parseQs(ckRaw);
["c_ctrl", "methodName", "level", "t", "token"].forEach(function (k) { delete ck[k];});
if (!ck.c_mmbDevId) { finish(origBody); return;}

queryPrice(shareUrl, ck)
.then(function (lines) {
try { inject(obj, lines);} catch (e) { notify("淘宝比价", "", lines.join("\n"));}
finish(JSON.stringify(obj));
})
.catch(function (err) {
notify("淘宝比价", "暂无历史价格", String((err && err.message) || err || ""));
finish(origBody);
});

// ---------- 慢慢买接口链 ----------
function queryPrice(link, ckParams) {
return mmb(ckParams, "https://apapia-history-weblogic.manmanbuy.com/basic/getItemBasicInfo", {
methodName: "getHistoryInfoJava", searchKey: link, c_ctrl: "Tabs"
}).then(function (basic) {
check(basic, "获取商品信息");
return mmb(ckParams, "https://apapia-history-weblogic.manmanbuy.com/history/v2/getHistoryTrend", {
methodName: "getHistoryTrend2021", url: basic.result.url, spbh: basic.result.spbh,
c_ctrl: "TrendDetailScene", callPos: "trend_detail", currentScene: "TrendDetailRecent",
eventName: "查询商品历史价格", pagecFrom: "TrendHomeUnInput", chartStyleTest: "testA"
});
}).then(function (trendRes) {
check(trendRes, "获取价格趋势");
return mmb(ckParams, "https://apapia-history-weblogic.manmanbuy.com/history/priceRemark", {
methodName: "priceRemarkJava", jiagequshiyh: trendRes.result.trend, c_ctrl: "TrendDetailScene"
});
}).then(function (remarkRes) {
check(remarkRes, "价格备注");
var list = (remarkRes.remark && remarkRes.remark.ListPriceDetail) || [];
var want = { "当前到手价": 1, "历史最低价": 1, "618价格": 1, "双11价格": 1, "30天最低价": 1, "60天最低价": 1, "180天最低价": 1};
var lines = list.filter(function (i) { return want[i.Name];}).map(function (i) {
return i.Name + " " + (i.Price || "-") + " " + (i.Date || "") + " " + (i.Difference || "");
});
if (!lines.length) throw new Error("该商品暂无历史价格数据");
if (remarkRes.remark.Tip) lines.push(remarkRes.remark.Tip);
return lines;
});
}
function check(res, desc) {
if (!res || res.ok!== 1) throw new Error((res && res.msg) || (desc + "失败"));
}
function mmb(ckParams, apiUrl, params) {
var bodyObj = {};
Object.keys(ckParams).forEach(function (k) { bodyObj[k] = ckParams[k];});
Object.keys(params).forEach(function (k) { bodyObj[k] = params[k];});
bodyObj.t = String(Date.now());
var signStr = Object.keys(bodyObj)
.filter(function (k) { return bodyObj[k]!== "" && k.toLowerCase()!== "token";})
.sort()
.map(function (k) { return k.toUpperCase() + String(bodyObj[k]).toUpperCase();})
.join("");
bodyObj.token = md5(encodeURIComponent(SECRET + signStr + SECRET)).toUpperCase();
var payload = Object.keys(bodyObj).map(function (k) {
return encodeURIComponent(k) + "=" + encodeURIComponent(bodyObj[k]);
}).join("&");
return new Promise(function (resolve, reject) {
$httpClient.post({
url: apiUrl,
headers: {
"Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios"
},
body: payload
}, function (error, response, data) {
if (error) { reject(new Error(String(error))); return;}
try { resolve(JSON.parse(data));} catch (e) { reject(new Error("慢慢买接口返回异常"));}
});
});
}

// ---------- 商详注入（tb_price 同款渲染点）----------
function inject(root, lines) {
var summary = lines.join("\n");
var apiStack = root.data && root.data.apiStack && root.data.apiStack[0];
if (!apiStack ||!apiStack.value) { notify("淘宝比价", "", summary); return;}
var value = typeof apiStack.value === "string" ? JSON.parse(apiStack.value) : apiStack.value;
var g = (value.global && value.global.data) || value;
if (g.trade && g.trade.useWap === "true") { notify("淘宝比价", "", summary); return;}
if (g.vertical && g.vertical.hasOwnProperty("tmallhkDirectSale")) { notify("淘宝比价", "", summary); return;}
var item = { icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c3/c7/3a/c3c73a01-14c9-650a-1a47-98baecef9801/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg", title: "🌨 历史价格详情", name: "🌨 历史价格详情", desc: summary};
if (g.tradeConsumerProtection && g.tradeConsumerProtection.tradeConsumerService) {
var svc = g.tradeConsumerProtection.tradeConsumerService;
var nonService = svc.nonService || {};
if (!svc.service) svc.service = { items: [] }; svc.service.items = (svc.service.items || []).concat(nonService.items || []);
nonService.title = "🌨 历史价格详情";
nonService.items = lines.map(function (l) { return { icon: "https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/c3/c7/3a/c3c73a01-14c9-650a-1a47-98baecef9801/AppIcon-0-0-1x_U007emarketing-0-10-0-85-220.png/512x512bb.jpg", title: l, name: l, desc: ""};});
svc.nonService = nonService;
} else if (g.consumerProtection) {
var cp = g.consumerProtection;
if (cp.serviceProtection && cp.serviceProtection.basicService && Array.isArray(cp.serviceProtection.basicService.services)) {
cp.serviceProtection.basicService.services.unshift(item);
}
if (Array.isArray(cp.items)) cp.items.unshift(item);
} else {
notify("淘宝比价", "", summary);
return;
}
apiStack.value = typeof apiStack.value === "string" ? JSON.stringify(value) : value;
}

function parseQs(qs) {
var o = {};
String(qs).split("&").forEach(function (pair) {
var idx = pair.indexOf("=");
if (idx === -1) return;
try { o[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1));} catch (e) {}
});
return o;
}

// ---------- MD5（标准算法实现）----------
function md5(input) {
function rl(n, c) { return (n << c) | (n >>> (32 - c));}
function add(x, y) {
var l = (x & 0xffff) + (y & 0xffff);
var m = (x >> 16) + (y >> 16) + (l >> 16);
return (m << 16) | (l & 0xffff);
}
function f(x, y, z) { return (x & y) | (~x & z);}
function g(x, y, z) { return (x & z) | (y & ~z);}
function h(x, y, z) { return x ^ y ^ z;}
function iFn(x, y, z) { return y ^ (x | ~z);}
var S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
var K = [];
for (var k = 0; k < 64; k++) K[k] = Math.floor(Math.abs(Math.sin(k + 1)) * 4294967296);
var bytes = unescape(encodeURIComponent(input));
var words = [];
for (var b = 0; b < bytes.length; b++) words[b >> 2] |= bytes.charCodeAt(b) << ((b % 4) * 8);
words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8);
var totalWords = (((bytes.length + 8) >> 6) + 1) * 16;
words[totalWords - 2] = bytes.length * 8;
var a0 = 0x67452301, b0 = -0x10325477, c0 = -0x67452302, d0 = 0x10325476;
for (var chunk = 0; chunk < totalWords; chunk += 16) {
var A = a0, B = b0, C = c0, D = d0;
for (var j = 0; j < 64; j++) {
var F, gIdx;
if (j < 16) { F = f(B, C, D); gIdx = j;}
else if (j < 32) { F = g(B, C, D); gIdx = (5 * j + 1) % 16;}
else if (j < 48) { F = h(B, C, D); gIdx = (3 * j + 5) % 16;}
else { F = iFn(B, C, D); gIdx = (7 * j) % 16;}
F = add(add(add(F, A), K[j]), words[chunk + gIdx] | 0);
A = D; D = C; C = B;
B = add(B, rl(F, S[j]));
}
a0 = add(a0, A); b0 = add(b0, B); c0 = add(c0, C); d0 = add(d0, D);
}
function hex(n) {
var s = "";
for (var q = 0; q < 4; q++) s += ("0" + ((n >> (q * 8)) & 0xff).toString(16)).slice(-2);
return s;
}
return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}
})();

}
