// 淘宝闪购去开屏 v3.0：bootup 本地回空 + o2o 广告网关 appkey 门控回空 + 启动配置删开屏/图片预推命名空间
// 抓包173实证：alsc-config 95个命名空间含 lmagex_prepush_config{,_home,_other,_retail,_waimai} 与 eleme_iOS_H3，
// 无 bootup_screen_config/eleme_splash_config。v3.0 不删 eleme_iOS_H3（网络配置，旧版删它疑致页面异常），
// 只删开屏与图片预推命名空间（过0点预下载入口）；其余命名空间（含 eleme_tabbar/订单/购物车配置）原样保留。
(function () {
  var url = ($request && $request.url) || "";
  var headers = ($request && $request.headers) || {};
  var appkey = String(headers["x-appkey"] || headers["X-Appkey"] || headers["x-appKey"] || "");
  var OK = '"ret":["SUCCESS::调用成功"]';

  function reply(body) {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: body } });
  }

  if (/\/gw\/mtop\.alsc\.eleme\.bootup\.screen\.data\.get\//.test(url)) {
    return reply('{"data":{"code":0,"data":{"fields":{"cacheStrategy":1,"items":[],"ext":{},"content":{"compareThresholdValue":0}},"items":[]},"message":"SUCCESS"},' + OK + ',"v":"1.0"}');
  }
  if (/\/gw\/mtop\.o2o\.ad\.gateway\.get\//.test(url)) {
    if (appkey === "24894833") return reply('{"data":{},' + OK + '}');
    return $done({});
  }

  if (typeof $response !== "undefined" && $response && typeof $response.body === "string") {
    try {
      var obj = JSON.parse($response.body);
      if (!obj || !obj.data || !Array.isArray(obj.data.allNamespaces)) return $done({});
      var before = obj.data.allNamespaces.length;
      obj.data.allNamespaces = obj.data.allNamespaces.filter(function (it) {
        var ns = String((it && it.namespace) || "");
        if (ns === "bootup_screen_config" || ns === "eleme_splash_config") return false;
        if (ns.indexOf("lmagex_prepush_config") === 0) return false;
        return true;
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
