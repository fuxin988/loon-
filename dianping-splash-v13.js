// 大众点评仅去开屏 v1.3 清洗脚本（自写，逻辑同 v7.4 已验证版）
// img dpmobile/goodsawardpic：带广告追踪头且无业务头的请求回404，gif/无损图回1x1透明图，正常图片放行
// ddplus picassovc：停用推广卡片组件 WedgetCard，其余原样
(function () {
  var url = ($request && $request.url) || "";
  var headers = ($request && $request.headers) || {};
  if (url.indexOf("/picassovc") >= 0) {
    if (!$response || typeof $response.body !== "string" || $response.body.indexOf("function WedgetCard") < 0) return $done({});
    return $done({ body: $response.body.replace(/function WedgetCard/g, "function WedgetCard0") });
  }
  if (url.indexOf("/dpmobile") >= 0 || url.indexOf("/goodsawardpic") >= 0) {
    var hasTrace = false, hasBiz = false;
    Object.keys(headers).forEach(function (k) {
      if (/^m-(shark-)?traceid$/i.test(k)) hasTrace = true;
      if (/^(ai|dt|al|u)$/i.test(k)) hasBiz = true;
    });
    if (hasTrace && !hasBiz) return $done({ response: { status: 404, headers: {}, body: "" } });
    if (url.indexOf(".gif") >= 0 || url.indexOf("&lossless=1") >= 0) {
      var hex = "47494638396101000100800000000000ffffff21f90401000000002c000000000100010000020144003b";
      var bytes = new Uint8Array(hex.length / 2);
      for (var i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
      return $done({ response: { status: 200, headers: { "Content-Type": "image/gif" }, body: bytes.buffer } });
    }
  }
  return $done({});
})();
