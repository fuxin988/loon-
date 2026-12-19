// 淘宝闪购去开屏 v2.0：bootup 本地回空 + o2o 广告网关 appkey 门控回空 + 启动配置删开屏命名空间
// 独占归属：不碰淘宝 splash、不碰 1688 getadv；o2o 网关只认闪购 x-appkey=24894833，其余放行。
(function () {
  var url = ($request && $request.url) || "";
  var headers = ($request && $request.headers) || {};
  var appkey = String(headers["x-appkey"] || headers["X-Appkey"] || headers["x-appKey"] || "");
  var OK = '"ret":["SUCCESS::调用成功"]';

  function reply(body) {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: body } });
  }

  // 开屏数据接口：本地回空 items（Hey 同款回空体），App 直接进首页
  if (/\/gw\/mtop\.alsc\.eleme\.bootup\.screen\.data\.get\//.test(url)) {
    return reply('{"data":{"code":0,"data":{"fields":{"cacheStrategy":1,"items":[],"ext":{},"content":{"compareThresholdValue":0}},"items":[]},"message":"SUCCESS"},' + OK + ',"v":"1.0"}');
  }
  // o2o 广告网关：只认闪购 App，淘宝/1688 等其他 App 放行，互不干扰
  if (/\/gw\/mtop\.o2o\.ad\.gateway\.get\//.test(url)) {
    if (appkey === "24894833") return reply('{"data":{},' + OK + '}');
    return $done({});
  }

  // 启动配置：删开屏/H3/图片预推命名空间精确名单（Hey 名单开屏子集，不动底栏/弹窗整页精简项）
  if (typeof $response !== "undefined" && $response && typeof $response.body === "string") {
    var raw = $response.body;
    var DROP_NS = {
      "bootup_screen_config": 1,
      "eleme_splash_config": 1,
      "eleme_iOS_H3": 1,
      "lmagex_prepush_config": 1,
      "lmagex_prepush_config_home": 1
    };
    try {
      var obj = JSON.parse(raw);
      if (!obj || !obj.data || !Array.isArray(obj.data.allNamespaces)) return $done({});
      var before = obj.data.allNamespaces.length;
      obj.data.allNamespaces = obj.data.allNamespaces.filter(function (it) {
        return !DROP_NS[String((it && it.namespace) || "")];
      });
      if (obj.data.allNamespaces.length === before) return $done({});
      var outHeaders = {};
      var src = $response.headers || {};
      Object.keys(src).forEach(function (k) {
        if (!/^(content-length|etag)$/i.test(k)) outHeaders[k] = src[k];
      });
      return $done({ headers: outHeaders, body: JSON.stringify(obj) });
    } catch (e) {
      return $done({});
    }
  }
  return $done({});
})();
