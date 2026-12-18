// 淘宝闪购去开屏：请求阶段本地回空开屏接口；启动配置只删开屏命名空间，其余原样放行。
(function () {
  var url = ($request && $request.url) || "";
  var OK = '"ret":["SUCCESS::调用成功"]';

  function reply(body) {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: body } });
  }

  // 开屏数据接口：本地回空 items，App 直接进首页，不等服务器
  if (/\/gw\/mtop\.alsc\.eleme\.bootup\.screen\.data\.get\//.test(url)) {
    return reply('{"data":{"code":0,"data":{"fields":{"cacheStrategy":1,"items":[],"ext":{},"content":{"compareThresholdValue":0}},"items":[]},"message":"SUCCESS"},' + OK + ',"v":"1.0"}');
  }
  // 阿里系共用开屏接口（淘宝闪购频道/启动位）
  if (/\/gw\/mtop\.(o2o\.ad\.gateway\.get|alibaba\.advertisementservice\.getadv|taobao\.wireless\.home\.splash)/.test(url)) {
    return reply('{"data":{},' + OK + '}');
  }

  // 启动配置下发：只删开屏相关命名空间，解析失败或无命中一律原样放行
  if (typeof $response !== "undefined" && $response && typeof $response.body === "string") {
    var raw = $response.body;
    if (raw.indexOf("bootup_screen_config") < 0 && raw.indexOf("eleme_splash_config") < 0) return $done({});
    try {
      var obj = JSON.parse(raw);
      if (!obj || !obj.data || !Array.isArray(obj.data.allNamespaces)) return $done({});
      var before = obj.data.allNamespaces.length;
      obj.data.allNamespaces = obj.data.allNamespaces.filter(function (it) {
        var ns = String((it && it.namespace) || "");
        return ns !== "bootup_screen_config" && ns !== "eleme_splash_config";
      });
      if (obj.data.allNamespaces.length === before) return $done({});
      var headers = {};
      var src = $response.headers || {};
      Object.keys(src).forEach(function (k) {
        if (!/^(content-length|etag)$/i.test(k)) headers[k] = src[k];
      });
      return $done({ headers: headers, body: JSON.stringify(obj) });
    } catch (e) {
      return $done({});
    }
  }
  return $done({});
})();
