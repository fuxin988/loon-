// 京东比价（自写）数据源慢慢买。学公开开源方法（githubdulong/Script 接口与签名流程），代码自写。
// 挂 wareBusiness 只读提取 SKU，通知显示历史价，不改响应体；失败静默放行。
const CK_KEY = "jd_price_mmb_ck";
const LAST_KEY = "jd_price_last";
const SECRET = "3E41D1331F5DDAFCD0A38FE2D52FF66F";

function done() { $done({}); }
function notify(title, sub, body) { try { $notification.post(title, sub || "", body || ""); } catch (e) {} }

function parseQS(s) {
  const o = {};
  String(s || "").split("&").forEach(p => {
    const i = p.indexOf("=");
    if (i > 0) { try { o[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1)); } catch (e) {} }
  });
  return o;
}
function toQS(o) { return Object.keys(o).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(o[k])).join("&"); }
function signStr(o) {
  return Object.keys(o).filter(k => o[k] != null && o[k] !== "" && k.toLowerCase() !== "token")
    .sort().map(k => k.toUpperCase() + String(o[k]).toUpperCase()).join("");
}

// MD5（标准算法实现）
function md5hex(input) {
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = [];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const bytes = unescape(encodeURIComponent(input)).split("").map(c => c.charCodeAt(0));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i++) bytes.push(Math.floor(bitLen / Math.pow(2, 8 * i)) & 0xff);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const rotl = (x, c) => (x << c) | (x >>> (32 - c));
  for (let off = 0; off < bytes.length; off += 64) {
    const M = [];
    for (let i = 0; i < 16; i++) M[i] = bytes[off + i * 4] | (bytes[off + i * 4 + 1] << 8) | (bytes[off + i * 4 + 2] << 16) | (bytes[off + i * 4 + 3] << 24);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0;
      A = D; D = C; C = B;
      B = (B + rotl(F, S[i])) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map(n => [0, 8, 16, 24].map(s => ("0" + ((n >>> s) & 0xff).toString(16)).slice(-2)).join("")).join("");
}

function mmbPost(url, params, ck) {
  return new Promise(resolve => {
    const bodyObj = Object.assign({}, ck, params, { t: String(Date.now()), c_appver: "4.8.3.1" });
    delete bodyObj.token;
    bodyObj.token = md5hex(encodeURIComponent(SECRET + signStr(bodyObj) + SECRET)).toUpperCase();
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; resolve(null); } }, 2500);
    try {
      $httpClient.post({
        url: url,
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
          "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios" },
        body: toQS(bodyObj), timeout: 3
      }, (err, resp, data) => {
        if (settled) return; settled = true; clearTimeout(timer);
        if (err || !data) return resolve(null);
        try { resolve(JSON.parse(data)); } catch (e) { resolve(null); }
      });
    } catch (e) { if (!settled) { settled = true; clearTimeout(timer); resolve(null); } }
  });
}

function extractSku() {
  const texts = [];
  try { texts.push($request.url || ""); } catch (e) {}
  try { texts.push($request.body || ""); } catch (e) {}
  try { if (typeof $response !== "undefined" && $response.body) texts.push(String($response.body).slice(0, 200000)); } catch (e) {}
  const pats = [/"skuId"\s*:\s*"?(\d{5,})"?/, /skuId=(\d{5,})/, /"wareId"\s*:\s*"?(\d{5,})"?/, /wareId=(\d{5,})/,
    /"productId"\s*:\s*"?(\d{5,})"?/, /item\.jd\.com\/(\d+)\.html/, /"sku"\s*:\s*"?(\d{5,})"?/];
  for (const t of texts) for (const p of pats) { const m = String(t).match(p); if (m) return m[1]; }
  // wareBusiness body 里的 body=JSON 参数
  for (const t of texts) {
    const q = parseQS(t);
    if (q.body) { try { const j = JSON.parse(q.body); const v = j.skuId || j.wareId || j.productId || j.sku; if (v) return String(v); } catch (e) {} }
  }
  return null;
}

(async () => {
  try {
    const url = ($request && $request.url) || "";
    // 慢慢买 CK 捕获
    if (url.indexOf("apapia-sqk-weblogic.manmanbuy.com/baoliao/center/menu") !== -1) {
      const body = ($request && $request.body) || "";
      if (body.indexOf("c_mmbDevId") !== -1) {
        const old = $persistentStore.read(CK_KEY);
        $persistentStore.write(body, CK_KEY);
        if (old !== body) notify("京东比价", "慢慢买CK捕获成功", "现在打开京东商品页即可看历史价格");
      }
      return done();
    }
    // 京东商品页比价
    const sku = extractSku();
    if (!sku) return done();
    const last = $persistentStore.read(LAST_KEY) || "";
    const now = Date.now();
    const parts = last.split(":");
    if (parts[0] === sku && now - Number(parts[1] || 0) < 60000) return done();
    $persistentStore.write(sku + ":" + now, LAST_KEY);

    const ckRaw = $persistentStore.read(CK_KEY);
    if (!ckRaw) { notify("京东比价", "还没捕获慢慢买CK", "装慢慢买App登录后进「我的」页一次即可"); return done(); }
    const ck = parseQS(ckRaw);
    if (!ck.c_mmbDevId) return done();

    const link = "https://item.jd.com/" + sku + ".html";
    const basic = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/basic/getItemBasicInfo",
      { methodName: "getHistoryInfoJava", searchKey: link }, ck);
    const spbh = basic && basic.result && basic.result.spbh;
    const itemUrl = (basic && basic.result && basic.result.url) || link;
    if (!spbh) return done();
    const trend = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/history/v2/getHistoryTrend",
      { methodName: "getHistoryTrend2021", url: itemUrl, spbh: spbh }, ck);
    const yh = trend && trend.result && trend.result.trend;
    if (!yh) return done();
    const remark = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/history/priceRemark",
      { methodName: "priceRemarkJava", jiagequshiyh: yh }, ck);
    const list = remark && remark.remark && remark.remark.ListPriceDetail;
    if (!list || !list.length) return done();
    const lines = list.filter(i => i && i.Name && i.Name !== "常购价格")
      .map(i => i.Name + " " + (i.Price || "") + (i.Date ? " (" + i.Date + ")" : "") + (i.Difference ? " " + i.Difference : ""));
    if (lines.length) notify("京东比价 · 历史价格", "SKU " + sku, lines.join("\n"));
  } catch (e) { /* 静默 */ }
  done();
})();
