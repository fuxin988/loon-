// 淘宝闪购去开屏 v3.3：bootup 本地回空 + o2o 广告网关 appkey 门控回空 + 启动配置删开屏/图片预推命名空间
// 与杏久淘宝/1688 共存：acs 域上只处理闪购 appkey(24894833) 的请求，非闪购原样放行，不抢淘宝/1688 脚本的活。
// 抓包178实证：AMDC 调度走裸IP http://106.11.226.226/amdc/mobileDispatch 成功拿到调度表（China.lsr 直连放行），
// 无 bootup 请求=开屏素材已落本地/预下载；插件侧堵 AMDC 三形态后逼回域名通道，本地素材需卸载重装清一次。
(function () {
  var url = ($request && $request.url) || "";
  var headers = ($request && $request.headers) || {};
  var appkey = String(headers["x-appkey"] || headers["X-Appkey"] || headers["x-appKey"] || "");
  var onAcs = /^https?:\/\/(acs|guide-acs)\.m\.taobao\.com/.test(url);
  var OK = '"ret":["SUCCESS::调用成功"]';
  function reply(body) {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: body } });
  }
  if (/\/gw\/mtop\.alsc\.eleme\.bootup\.screen\.data\.get\//.test(url)) {
    if (onAcs && appkey !== "24894833") return $done({});
    return reply('{"data":{"code":0,"data":{"fields":{"cacheStrategy":1,"items":[],"ext":{},"content":{"compareThresholdValue":0}},"items":[]},"message":"SUCCESS"},' + OK + ',"v":"1.0"}');
  }
  if (/\/gw\/mtop\.o2o\.ad\.gateway\.get\//.test(url)) {
    if (appkey === "24894833") return reply('{"data":{},' + OK + '}');
    return $done({});
  }
  if (typeof $response !== "undefined" && $response && typeof $response.body === "string") {
    if ($response.body.indexOf("prepush") < 0 && $response.body.indexOf("splash") < 0 && $response.body.indexOf("bootup") < 0) return $done({});
    try {
      var obj = JSON.parse($response.body);
      if (!obj || !obj.data || !Array.isArray(obj.data.allNamespaces)) return $done({});
      var before = obj.data.allNamespaces.length;
      obj.data.allNamespaces = obj.data.allNamespaces.filter(function (it) {
        var ns = String((it && it.namespace) || "");
        if (ns === "bootup_screen_config" || ns === "eleme_splash_config") return false;
        if (ns.indexOf("lmagex_prepush_config") === 0) return false;
        if (ns.indexOf("imagex_prepush_config") === 0) return false;
        return true;
      });
      if (obj.data.allNamespaces.length === before) return $done({});
      var outHeaders = {};
      var src = $response.headers || {};
      Object.keys(src).forEach(function (k) {
        if (!/^(content-length|etag)$/i.test(k)) outHeaders[k] = src[k];
      });
      return $done({ headers: outHeaders, body: JSON.stringify(obj) });
    } catch (e) { return $done({}); }
  }
  return $done({});
})();
