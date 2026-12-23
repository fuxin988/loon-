// 京东比价 v1.6（自写）数据源慢慢买。学公开开源方法（githubdulong/Script 接口与签名流程），代码自写。
// 双触发：in.m.jd.com/product/graphext/<sku>.html（现行京东App商品页）+ wareBusiness/lite_wareBusiness/pingou_item（functionId任意位置）。
// 只读提取SKU、通知历史价、不改响应体。v1.0根因：functionId要求紧跟?后、CK整包参与签名、ListPriceDetail字段名ShowName误写Name、失败静默。
const CK_KEY = "jd_price_mmb_ck";
const LAST_KEY = "jd_price_last_v16";
const DEBUG = (() => { try { const a = typeof $argument !== "undefined" ? $argument : null; const v = Array.isArray(a) ? a[0] : (a && typeof a === "object" ? a.debug : a); if (v === false || String(v).toLowerCase() === "false" || String(v) === "0") return false; } catch (e) {} return true; })();
function diag(stage, detail) { console.log("[jd-price] "+stage+" "+(detail||"")); }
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

function mmbPostOnce(url, params, ckParams) {
  return new Promise(resolve => {
    // 上游实现：请求体只有 t/c_appver/c_mmbDevId + 业务参数，整包CK参与签名会被服务端拒
    const bodyObj = Object.assign({}, ckParams, params, { t: String(Date.now()), c_appver: "4.8.3.1" }); delete bodyObj.token;
    bodyObj.token = md5hex(encodeURIComponent(SECRET + signStr(bodyObj) + SECRET)).toUpperCase();
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; resolve({ error: "请求超时" }); } }, 10000);
    try {
      $httpClient.post({
        url: url,
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
          "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 13_1_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios" },
        body: toQS(bodyObj), timeout: 10000, node: "DIRECT"
      }, (err, resp, data) => {
        if (settled) return; settled = true; clearTimeout(timer);
        if (err) return resolve({ error: String(err) });
        if (!data) return resolve({ error: "空响应" });
        let j; try { j = JSON.parse(data); } catch (e) { return resolve({ error: "响应非JSON" }); }
        if (j && j.code && j.code !== 2000 && j.code !== 6001) return resolve({ error: "code=" + j.code + " " + (j.msg || "") });
        resolve({ data: j });
      });
    } catch (e) { if (!settled) { settled = true; clearTimeout(timer); resolve({ error: String(e) }); } }
  });
}

async function mmbPost(url, params, ckParams) {
  let r = await mmbPostOnce(url, params, ckParams);
  if (r.error) { console.log("[jd-price] 慢慢买请求失败重试一次: " + r.error); r = await mmbPostOnce(url, params, ckParams); }
  return r;
}

function extractSku() {
  const texts = [];
  try { texts.push($request.url || ""); } catch (e) {}
  try { texts.push($request.body || ""); } catch (e) {}
  try { if (typeof $response !== "undefined" && $response.body) texts.push(String($response.body).slice(0, 200000)); } catch (e) {}
  const decoded=[]; for(const t of texts){ let d=String(t); try{d=decodeURIComponent(d.replace(/\+/g," "));}catch(e){} decoded.push(d); decoded.push(d.replace(/\\"/g,'"')); }
  const all=texts.concat(decoded);
  const pats = [/\/product\/(?:graphext\/)?(\d+)\.html/, /shareUrl[^0-9]*(\d{5,})/,/"skuId"\s*:\s*"?(\d{5,})"?/, /skuId=(\d{5,})/, /"wareId"\s*:\s*"?(\d{5,})"?/, /wareId=(\d{5,})/,
    /"productId"\s*:\s*"?(\d{5,})"?/, /item\.jd\.com\/(\d+)\.html/, /"sku"\s*:\s*"?(\d{5,})"?/];
  for (const t of all) for (const p of pats) { const m = String(t).match(p); if (m) return m[1]; }
  // wareBusiness body 里的 body=JSON 参数
  for (const t of all) {
    const q = parseQS(t);
    if (q.body) { try { const j = JSON.parse(q.body); const v = j.skuId || j.wareId || j.productId || j.sku || (j.body && (j.body.skuId||j.body.wareId)) || (j.param && (j.param.skuId||j.param.wareId)); if (v) return String(v); } catch (e) {} }
  }
  return null;
}

(async () => {
  try {
    const url = ($request && $request.url) || "";
    if (url.indexOf("apapia-sqk-weblogic.manmanbuy.com/baoliao/center/menu") !== -1) {
      const body = ($request && $request.body) || "";
      const devId = parseQS(body).c_mmbDevId;
      if (devId) {
        $persistentStore.write(body, CK_KEY); $persistentStore.write(body, "manmanbuy_val");
        notify("京东比价", "慢慢买CK捕获成功", "现在打开京东商品页即可看历史价格");
      } else diag("CK捕获失败", "请求体无c_mmbDevId");
      return done();
    }
    const sku = extractSku();
    if (!sku) { diag("未提取到SKU", url.slice(0, 120)); return done(); }
    const ckRaw = $persistentStore.read(CK_KEY) || $persistentStore.read("manmanbuy_val") || "";
    const ckParams = parseQS(ckRaw);
    if (!ckParams.c_mmbDevId || Object.keys(ckParams).length < 3) { diag("慢慢买CK不完整需重抓", "打开慢慢买App进「我的」页一次，再回京东商品页"); return done(); }
    const link = "https://item.jd.com/" + sku + ".html";
    const basicR = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/basic/getItemBasicInfo",
      { methodName: "getHistoryInfoJava", searchKey: link }, ckParams);
    if (basicR.error) { diag("慢慢买查商品失败", basicR.error); $persistentStore.write("", LAST_KEY); return done(); }
    const basic = basicR.data;
    const spbh = basic && basic.result && basic.result.spbh;
    const itemUrl = (basic && basic.result && basic.result.url) || link;
    if (!spbh) { diag("慢慢买无此商品", (basic && basic.msg) || ("SKU " + sku)); $persistentStore.write("", LAST_KEY); return done(); }
    const trendR = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/history/v2/getHistoryTrend",
      { methodName: "getHistoryTrend2021", url: itemUrl, spbh: String(spbh) }, ckParams);
    if (trendR.error) { diag("慢慢买查走势失败", trendR.error); $persistentStore.write("", LAST_KEY); return done(); }
    const yh = trendR.data && trendR.data.result && trendR.data.result.trend;
    if (!yh) { diag("慢慢买无走势数据", (trendR.data && trendR.data.msg) || ("SKU " + sku)); $persistentStore.write("", LAST_KEY); return done(); }
    const remarkR = await mmbPost("https://apapia-history-weblogic.manmanbuy.com/history/priceRemark",
      { methodName: "priceRemarkJava", jiagequshiyh: yh }, ckParams);
    if (remarkR.error) { diag("慢慢买查历史价失败", remarkR.error); $persistentStore.write("", LAST_KEY); return done(); }
    const list = remarkR.data && remarkR.data.remark && remarkR.data.remark.ListPriceDetail;
    if (!list || !list.length) { diag("慢慢买无历史价明细", "SKU " + sku); $persistentStore.write("", LAST_KEY); return done(); }
    const lines = list.map(i => {
        const name = i && (i.Name || i.ShowName);
        if (!name || /历史最高|常购/.test(name)) return null;
        return name + " " + (i.Price || "") + (i.Date ? " (" + i.Date + ")" : "") + (i.Difference ? " " + i.Difference : "");
      }).filter(Boolean);
    if (!lines.length) { diag("历史价明细为空", "SKU " + sku); return done(); }
    const esc = t => String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
    const rows = lines.map(l => "<tr><td style=\"padding:8px 12px;border-bottom:1px solid #eee;font-size:15px\">" + esc(l) + "</td></tr>").join("");
    const table = "<div style=\"margin:10px;background:#fff;border-radius:12px;padding:12px;box-shadow:0 1px 6px rgba(0,0,0,.08)\"><div style=\"font-size:17px;font-weight:700;color:#e1251b;padding:4px 12px\">历史价格（慢慢买）</div><table style=\"width:100%;border-collapse:collapse\">" + rows + "</table></div>";
    const body = (typeof $response !== "undefined" && $response.body) || "";
    if (url.indexOf("in.m.jd.com/product/") !== -1 && /<body[^>]*>/i.test(body)) {
      return $done({ body: body.replace(/<body[^>]*>/i, m => m + table) });
    }
    // wareBusiness: prepend to subtitle/adword fields if present, else leave untouched
    const summary = "【历史价】" + lines.join("；");
    let nb = body, hit = false;
    for (const f of ["adword","subtitle","subTitle","wareSubtitle","promotionTitle"]) {
      const re = new RegExp('("' + f + '"\\s*:\\s*")([^"]*)(")');
      if (re.test(nb)) { nb = nb.replace(re, (m,a,b,c) => a + summary.replace(/"/g,"") + (b ? " " + b : "") + c); hit = true; break; }
    }
    if (hit) return $done({ body: nb });
    diag("无可注入字段", url.slice(0,80));
  } catch (e) { diag("脚本异常", String(e && e.message || e)); try { $persistentStore.write("", LAST_KEY); } catch (_) {} }
  done();
})();
