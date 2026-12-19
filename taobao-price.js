// 淘宝比价 v1.0（自写实现）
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
if (url.indexOf("/baoliao/center/menu")!== -1) {
try {
var reqBody = ($request && $request.body) || "";
if (reqBody && reqBody.indexOf("c_mmbDevId")!== -1) {
$persistentStore.write(reqBody, CK_KEY);
notify("淘宝比价", "获取慢慢买CK成功🎉", "进淘宝商详即可看历史价格");
}
} catch (e) {}
$done({});
return;
}

// ---- 商详注入（响应阶段）----
if (url.indexOf("mtop.taobao.detail.getdetail") === -1) { $done({}); return;}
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
var itemId = obj && obj.data && obj.data.item && obj.data.item.itemId;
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
var value = JSON.parse(apiStack.value);
var g = (value.global && value.global.data) || value;
if (g.trade && g.trade.useWap === "true") { notify("淘宝比价", "", summary); return;}
if (g.vertical && g.vertical.hasOwnProperty("tmallhkDirectSale")) { notify("淘宝比价", "", summary); return;}
var item = { icon: "", title: "🌨 历史价格详情", name: "🌨 历史价格详情", desc: summary};
if (g.tradeConsumerProtection && g.tradeConsumerProtection.tradeConsumerService) {
var svc = g.tradeConsumerProtection.tradeConsumerService;
var nonService = svc.nonService || {};
svc.service.items = (svc.service.items || []).concat(nonService.items || []);
nonService.title = "🌨 历史价格详情";
nonService.items = lines.map(function (l) { return { icon: "", title: l, name: l, desc: ""};});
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
apiStack.value = JSON.stringify(value);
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
