// 红旗智联签到 v2.0 — 只处理 hqapp.faw.cn 签到相关接口，不碰车辆网关
const STORE = 'hqzl_cred_v20';
const SIGNED = 'hqzl_signed_date_v20';
const HOST = 'https://hqapp.faw.cn';

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function header(headers, name) {
  if (!headers) return '';
  for (const k in headers) if (k.toLowerCase() === name) return headers[k];
  return '';
}
function bytes(s) { return new Uint8Array([...s].map(c => c.charCodeAt(0))); }
function b64(u8) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < u8.length; i += 3) {
    const a = u8[i], b = i + 1 < u8.length ? u8[i + 1] : 0, c = i + 2 < u8.length ? u8[i + 2] : 0;
    out += chars[a >> 2] + chars[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < u8.length ? chars[((b & 15) << 2) | (c >> 6)] : '=') +
      (i + 2 < u8.length ? chars[c & 63] : '=');
  }
  return out;
}
function signHeaders(body, cred) {
  const timestamp = Date.now();
  const nonce = (Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2) +
                 Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)).slice(0, 64);
  const sorted = {};
  Object.keys(body).sort().forEach(k => sorted[k] = body[k]);
  const plain = JSON.stringify(sorted) + timestamp + nonce;
  const enc = $crypto.aes.encrypt(bytes(plain), {
    mode: 'cbc', key: bytes('rnt69xfvwktr7yss'), iv: bytes('do78coatrjrtzqvs'), padding: 'pkcs7'
  });
  return {
    'Authorization': cred.token, 'aid': cred.aid, 'platform': '2',
    'o35xzbbp': 'qjzsuioa', 'version': '5.0.3', 'X-Feature': 'sprint3-demo',
    'tenantId': '03001001', 'timestamp': String(timestamp), 'nonce': nonce,
    'signature': b64(enc.ciphertext), 'Content-Type': 'application/json'
  };
}
function post(path, body, cred) {
  return new Promise(resolve => {
    $httpClient.post({
      url: HOST + path, headers: signHeaders(body, cred),
      body: JSON.stringify(body), node: 'DIRECT', timeout: 15000
    }, (err, resp, data) => {
      if (err) return resolve({ error: String(err) });
      try { resolve(JSON.parse(data)); } catch (e) { resolve({ error: 'bad json' }); }
    });
  });
}

if (typeof $request !== 'undefined' && $request && $request.url) {
  // 抓 Token：仅签到相关接口触发，只存手机本地，不外发
  try {
    const token = header($request.headers, 'authorization');
    const aid = header($request.headers, 'aid');
    if (token && aid) {
      let old = null;
      try { old = JSON.parse($persistentStore.read(STORE) || 'null'); } catch (e) {}
      if (!old || old.token !== token || String(old.aid) !== String(aid)) {
        $persistentStore.write(JSON.stringify({ token: token, aid: String(aid), ts: Date.now() }), STORE);
        $notification.post('红旗智联签到', 'Token 已更新', '每天 09:30 自动签到，16:30 补跑');
      }
    }
  } catch (e) {}
  $done({});
} else {
  (async () => {
    try {
      if ($persistentStore.read(SIGNED) === today()) { $done({}); return; }
      let cred = null;
      try { cred = JSON.parse($persistentStore.read(STORE) || 'null'); } catch (e) {}
      if (!cred || !cred.token || !cred.aid) {
        $notification.post('红旗智联签到', '还没有 Token', '打开一次红旗智联 App 进签到页即可自动抓取');
        $done({}); return;
      }
      const info = await post('/fawcshop/mall/v1/apiCus/getUserInfo', { userId: cred.aid }, cred);
      if (info && info.data && String(info.data.isSignIn) === '1') {
        $persistentStore.write(today(), SIGNED);
        $done({}); return;
      }
      const sign = await post('/fawcshop/collect-public/v1/score/addScore', { scoreType: '2' }, cred);
      if (sign && (sign.code === '000000' || /已签|重复/.test(sign.msg || ''))) {
        $persistentStore.write(today(), SIGNED);
        const score = sign.data && sign.data.score != null ? sign.data.score : '';
        $notification.post('红旗智联签到', '签到成功' + (score !== '' ? '，获得 ' + score + ' 积分' : ''), '');
      } else {
        $notification.post('红旗智联签到', '签到失败', (sign && (sign.msg || sign.error)) || '未知错误，16:30 会补跑');
      }
    } catch (e) {
      $notification.post('红旗智联签到', '签到异常', String(e));
    }
    $done({});
  })();
}
