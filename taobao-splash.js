// 淘宝开屏视频清洗 v4.0：cloudvideo 响应清洗保留结构（fmz200 myBlockAds 同款手法，自写实现）
// 不整拒：duration 置 0、resources/caches 清空、respTime 推到 2090 年，客户端直接跳过开屏视频。
(function () {
  if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
  try {
    var obj = JSON.parse($response.body);
    if (!obj || !obj.data || typeof obj.data !== "object") { $done({}); return; }
    var d = obj.data;
    var changed = false;
    if (d.duration !== "0") { d.duration = "0"; changed = true; }
    if (!Array.isArray(d.resources) || d.resources.length) { d.resources = []; changed = true; }
    if (!Array.isArray(d.caches) || d.caches.length) { d.caches = []; changed = true; }
    if (d.respTimeInMs !== "3818332800000") { d.respTimeInMs = "3818332800000"; changed = true; }
    if (!changed) { $done({}); return; }
    $done({ body: JSON.stringify(obj) });
  } catch (e) {
    $done({});
  }
})();
