/*
 * 红旗智联每日签到（Loon 抓 Token 版，不需要账号密码）
 * 一个脚本两用：
 *  - http-request 触发（打开红旗智联 App 时）：抓 Authorization + aid 存本地
 *  - cron 触发（每天 09:30 / 16:30）：读 token 签到 + 查积分 + 通知
 * Token 只存在手机 Loon 本地，不上传任何服务器。
 * 接口逻辑参考 xzxxn777/Surge HQZL.js 审查后自写；AES 为内嵌纯 JS 实现，
 * 不依赖 $crypto（无 Loon Build 版本门槛）。
 */
(function () {
  var STORE_KEY = 'hqzl_token_aid';
  var API = 'https://hqapp.faw.cn';
  var APP_VER = '5.0.3';

  function notify(title, sub, body) {
    console.log('[HQZL] '+title+' | '+(sub||'')+' | '+(body||'')); try { $notification.post(title, sub || '', body || ''); } catch (e) {}
  }
  function done() { try { $done({}); } catch (e) {} }

  /* ---------- 纯 JS AES-128-CBC 加密（PKCS7，输出 base64） ---------- */
  var SBOX = [
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
  ];
  var RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];
  function xtime(a) { return ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff; }
  function mul(a, b) { var r = 0; while (b) { if (b & 1) r ^= a; a = xtime(a); b >>= 1; } return r; }
  function expandKey(key) {
    var w = key.slice();
    for (var i = 4; i < 44; i++) {
      var t = w.slice((i - 1) * 4, i * 4);
      if (i % 4 === 0) {
        t = [SBOX[t[1]] ^ RCON[i / 4 - 1], SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
      }
      for (var j = 0; j < 4; j++) w.push(w[(i - 4) * 4 + j] ^ t[j]);
    }
    return w;
  }
  function encryptBlock(block, w) {
    var s = [];
    for (var i = 0; i < 16; i++) s.push(block[i] ^ w[i]);
    for (var round = 1; round <= 10; round++) {
      // SubBytes + ShiftRows (state 按列存储: s[col*4+row])
      var t = [];
      for (var c = 0; c < 4; c++)
        for (var r = 0; r < 4; r++)
          t[c * 4 + r] = SBOX[s[((c + r) % 4) * 4 + r]];
      s = t;
      if (round < 10) { // MixColumns
        for (var c2 = 0; c2 < 4; c2++) {
          var a0 = s[c2*4], a1 = s[c2*4+1], a2 = s[c2*4+2], a3 = s[c2*4+3];
          s[c2*4]   = mul(a0,2) ^ mul(a1,3) ^ a2 ^ a3;
          s[c2*4+1] = a0 ^ mul(a1,2) ^ mul(a2,3) ^ a3;
          s[c2*4+2] = a0 ^ a1 ^ mul(a2,2) ^ mul(a3,3);
          s[c2*4+3] = mul(a0,3) ^ a1 ^ a2 ^ mul(a3,2);
        }
      }
      for (var k = 0; k < 16; k++) s[k] ^= w[round * 16 + k];
    }
    return s;
  }
  function utf8Bytes(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) { bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f)); }
      else { bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f)); }
    }
    return bytes;
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function base64(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i], b1 = bytes[i+1], b2 = bytes[i+2];
      out += B64[b0 >> 2] + B64[((b0 & 3) << 4) | ((b1 || 0) >> 4)];
      out += (b1 === undefined) ? '=' : B64[((b1 & 15) << 2) | ((b2 || 0) >> 6)];
      out += (b2 === undefined) ? '=' : B64[b2 & 63];
    }
    return out;
  }
  function aesEncrypt(keyStr, ivStr, plain) {
    var w = expandKey(utf8Bytes(keyStr));
    var prev = utf8Bytes(ivStr);
    var data = utf8Bytes(plain);
    var pad = 16 - (data.length % 16);
    for (var p = 0; p < pad; p++) data.push(pad);
    var out = [];
    for (var i = 0; i < data.length; i += 16) {
      var block = [];
      for (var j = 0; j < 16; j++) block.push(data[i + j] ^ prev[j]);
      prev = encryptBlock(block, w);
      out = out.concat(prev);
    }
    return base64(out);
  }

  function uuid() {
    return 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  /* ---------- 抓 Token ---------- */
  function capture() {
    var headers = ($request && $request.headers) || {};
    var token = '', aid = '';
    for (var k in headers) {
      var lk = k.toLowerCase();
      if (lk === 'authorization') token = headers[k];
      if (lk === 'aid') aid = headers[k];
    }
    if (token && aid) {
      var old = null;
      try { old = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
      if (!old || old.token !== token || String(old.aid) !== String(aid)) {
        $persistentStore.write(JSON.stringify({ token: token, aid: String(aid), ts: Date.now() }), STORE_KEY);
        notify('红旗智联签到', 'Token 抓取成功', '之后每天 09:30 自动签到，16:30 补跑一次。');
      }
    }
    done();
  }

  /* ---------- 签到 ---------- */
  function apiPostOnce(path, body, cred, cb) {
    var timestamp = Date.now();
    var nonce = uuid() + uuid();
    var sorted = {};
    Object.keys(body).sort().forEach(function (k) { sorted[k] = body[k]; });
    var signature = aesEncrypt('rnt69xfvwktr7yss', 'do78coatrjrtzqvs',
      JSON.stringify(sorted) + timestamp + nonce);
    $httpClient.post({
      url: API + path,
      node: 'DIRECT',
      timeout: 15000,
      headers: {
        'Authorization': cred.token,
        'aid': String(cred.aid),
        'platform': '2',
        'o35xzbbp': 'qjzsuioa',
        'version': APP_VER,
        'X-Feature': 'sprint3-demo',
        'anonymousId': 'f33b8c0033deea93',
        'timestamp': String(timestamp),
        'nonce': nonce,
        'signature': signature,
        'tenantId': '03001001',
        'Content-Type': 'application/json',
        'User-Agent': 'okhttp/4.9.2'
      },
      body: JSON.stringify(body)
    }, function (err, resp, data) {
      if (err) return cb(err);
      try { cb(null, JSON.parse(data)); } catch (e) { cb(new Error('返回非 JSON')); }
    });
  }


  function apiPost(path, body, cred, cb) {
    apiPostOnce(path, body, cred, function (err, data) {
      if (!err) return cb(null, data);
      // 失败重试一次（直连国内接口，偶发超时）
      apiPostOnce(path, body, cred, cb);
    });
  }

  var SIGNED_KEY = 'hqzl_signed_date';
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); }
  function signin() {
    // 今天已签到成功过：补跑直接跳过，不再请求、不报错、不重复通知
    var last = null;
    try { last = $persistentStore.read(SIGNED_KEY); } catch (e) {}
    if (last === todayStr()) {
      console.log('[HQZL] 今天已签到，跳过本次补跑');
      return done();
    }
    var cred = null;
    try { cred = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
    if (!cred || !cred.token || !cred.aid) {
      notify('红旗智联签到', '还没有 Token', '打开一次红旗智联 App（保持 Loon 开启）即可自动抓取。');
      return done();
    }
    apiPost('/fawcshop/collect-public/v1/score/addScore', { scoreType: '2' }, cred, function (err, sign) {
      if (err) {
        var h = new Date().getHours(); notify('红旗智联签到', '签到请求失败', String(err && err.message || err) + (h < 12 ? '，16:30 会再补跑。' : '，今天补跑也失败，明天 09:30 再试，或打开红旗智联手动签到。'));
        return done();
      }
      var msg;
      if (sign.code === '000000' || /已签|重复|already/i.test(sign.msg || '')) { try { $persistentStore.write(todayStr(), SIGNED_KEY); } catch (e) {} }
      if (sign.code === '000000') {
        msg = '签到成功，获得 ' + (sign.data && sign.data.score) + ' 积分';
      } else if (/已签|重复|already/i.test(sign.msg || '')) {
        msg = '今天已经签过了';
      } else {
        msg = '签到返回：' + (sign.msg || sign.code) + '。若是登录过期，打开一次红旗智联 App 重新抓 Token。';
        notify('红旗智联签到', '可能需要重新抓 Token', msg);
        return done();
      }
      apiPost('/fawcshop/mall/v1/apiCus/getUserInfo', { userId: cred.aid }, cred, function (e2, info) {
        if (!e2 && info && info.data && info.data.scoreCount != null) {
          msg += '，当前积分 ' + info.data.scoreCount;
        }
        notify('红旗智联签到', '', msg);
        done();
      });
    });
  }

  if (typeof $request !== 'undefined' && $request && $request.headers) capture();
  else signin();
})();
