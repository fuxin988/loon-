// v2.3: logic unchanged from v2.2 (verified), new filename anti-cache
// 中国移动聚合/导航清洗：AI灵犀入口软隐藏、右下角悬浮与灵犀条清空，保留正常内容
(function () {
  "use strict";
  try {
    if (!$response || !$response.body || !$request || !$request.url) { $done({}); return; }
    var KEY = "RYV0hCV1lV25KYVJ", IV = "VjFSQ1ZtVkQxRTlQ";
    function u8(s) { var a = []; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 128) a.push(c); else if (c < 2048) { a.push(192 | c >> 6, 128 | c & 63); } else { a.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63); } } return a; }
    function s8(a) { var s = "", i = 0; while (i < a.length) { var c = a[i++]; if (c < 128) s += String.fromCharCode(c); else if (c > 191 && c < 224) s += String.fromCharCode((c & 31) << 6 | a[i++] & 63); else if (c > 239) { var cp = (c & 7) << 18 | (a[i++] & 63) << 12 | (a[i++] & 63) << 6 | a[i++] & 63; cp -= 65536; s += String.fromCharCode(55296 | cp >> 10, 56320 | cp & 1023); } else s += String.fromCharCode((c & 15) << 12 | (a[i++] & 63) << 6 | a[i++] & 63); } return s; }
    var B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    function bdec(t) { t = t.replace(/[^A-Za-z0-9+/]/g, ""); var a = []; for (var i = 0; i < t.length; i += 4) { var n = B.indexOf(t[i]) << 18 | B.indexOf(t[i + 1]) << 12 | (t[i + 2] ? B.indexOf(t[i + 2]) : 0) << 6 | (t[i + 3] ? B.indexOf(t[i + 3]) : 0); a.push(n >> 16 & 255); if (t[i + 2]) a.push(n >> 8 & 255); if (t[i + 3]) a.push(n & 255); } return a; }
    function benc(a) { var s = ""; for (var i = 0; i < a.length; i += 3) { var n = a[i] << 16 | (a[i + 1] || 0) << 8 | (a[i + 2] || 0); s += B[n >> 18 & 63] + B[n >> 12 & 63] + (i + 1 < a.length ? B[n >> 6 & 63] : "=") + (i + 2 < a.length ? B[n & 63] : "="); } return s; }
    function md5(input) {
      var x = u8(input), orig = x.length * 8; x.push(128); while (x.length % 64 !== 56) x.push(0);
      for (var i = 0; i < 8; i++) x.push(i < 4 ? orig >>> 8 * i & 255 : 0);
      var S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
      var a0 = 1732584193, b0 = -271733879, c0 = -1732584194, d0 = 271733878;
      for (var o = 0; o < x.length; o += 64) {
        var w = []; for (i = 0; i < 16; i++) w[i] = x[o + 4*i] | x[o + 4*i + 1] << 8 | x[o + 4*i + 2] << 16 | x[o + 4*i + 3] << 24;
        var a = a0, b = b0, c = c0, d = d0;
        for (i = 0; i < 64; i++) {
          var f, g;
          if (i < 16) { f = b & c | ~b & d; g = i; } else if (i < 32) { f = d & b | ~d & c; g = 5*i + 1 & 15; }
          else if (i < 48) { f = b ^ c ^ d; g = 3*i + 5 & 15; } else { f = c ^ (b | ~d); g = 7*i & 15; }
          var k = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
          var tmp = d; d = c; c = b;
          var sum = (a + f + k + w[g]) >>> 0;
          b = (b + ((sum << S[i]) | (sum >>> (32 - S[i])))) >>> 0; a = tmp;
        }
        a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
      }
      return [a0, b0, c0, d0].map(function (v) { var s = ""; for (var i = 0; i < 4; i++) s += ("0" + (v >>> 8*i & 255).toString(16)).slice(-2); return s; }).join("");
    }
    var plain = s8($crypto.aes.decrypt(new Uint8Array(bdec(String($response.body).replace(/\s+/g, ""))), { mode: "cbc", key: new Uint8Array(u8(KEY)), iv: new Uint8Array(u8(IV)), padding: "pkcs7" }));
    var data = JSON.parse(plain), r = data.rspBody || {}, changed = false;
    if (/aggregationData/.test($request.url)) {
      ["popUpList"].forEach(function (k) { if (r[k] && r[k].length) { r[k] = []; changed = true; } });
      var s = r.suspensionAdver;
      if (s) ["pageList", "suspensionList", "liveSuspensionList", "lingXiPageList", "floatingWindow"].forEach(function (k) { if (s[k] && s[k].length) { s[k] = []; changed = true; } });
      if (r.cardAdvers && r.cardAdvers.dataList && r.cardAdvers.dataList.length) { r.cardAdvers.dataList = []; changed = true; }
      if (r.lingxiEpiphany && Object.keys(r.lingxiEpiphany).length) { r.lingxiEpiphany = {}; changed = true; }
    } else {
      (function walk(o) {
        if (!o || typeof o !== "object") return;
        if (o.navigationId === "qw2305190519") {
          ["lingxiPicture", "lingxiPictureGlobal", "bubble", "navigationUrl", "imgSelected", "imgUnSelected"].forEach(function (k) { if (o[k]) { o[k] = ""; changed = true; } });
          if (o.lingxiFlag !== "0") { o.lingxiFlag = "0"; changed = true; }
        }
        for (var k in o) walk(o[k]);
      })(data);
    }
    if (!changed) { $done({}); return; }
    var body = benc($crypto.aes.encrypt(new Uint8Array(u8(JSON.stringify(data))), { mode: "cbc", key: new Uint8Array(u8(KEY)), iv: new Uint8Array(u8(IV)), padding: "pkcs7" }).ciphertext);
    var headers = {}, oh = $response.headers || {}, nonce = "";
    for (var h in oh) { headers[h] = oh[h]; if (h.toLowerCase() === "content-length" || h.toLowerCase() === "content-encoding") delete headers[h]; }
    var rh = $request.headers || {};
    for (var q in rh) if (q.toLowerCase() === "x-nonce") nonce = rh[q];
    if (nonce) headers["r-token"] = md5(String(nonce) + "+" + body);
    $done({ body: body, headers: headers });
  } catch (e) { $done({}); }
})();
