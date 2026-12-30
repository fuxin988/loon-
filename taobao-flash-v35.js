// 淘宝闪购 v3.5：v3.4 开屏四层原样 + 「我的」页底部推荐清洗（只删 eat_personal_feeds，其他节点不动）
// 我的页接口实证(2026-12-30请求记录)：waimai-guide.ele.me/gw/mtop.alsc.personal.queryminecenter / queryminecenterfeeds / collectminecenterfeeds
// 对照 Hey v29 我的页处理学方法：推荐流节点 eat_personal_feeds；翻页接口保留空节点+hasMore/hasNext=false 防重试，口味档案卡 tasteProfileCard 在 feeds 内一并清。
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
    // 「我的」页底部推荐：只处理 eat_personal_feeds，钱包/会员/功能区/订单等其他节点一律不动
    if (/\/gw\/mtop\.alsc\.personal\.(?:queryminecenter(?:feeds)?|collectminecenterfeeds)\//.test(url)) {
      if ($response.body.indexOf("eat_personal_feeds") < 0) return $done({});
      try {
        var mObj = JSON.parse($response.body);
        var pd = mObj && mObj.data;
        if (!pd || typeof pd !== "object") return $done({});
        var dm = (pd.data && typeof pd.data === "object") ? pd.data : null;
        var isFeed = /minecenterfeeds\//.test(url);
        var changed = false;
        function filtRoot(node) {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node.root)) {
            var before = node.root.length;
            node.root = node.root.filter(function (n) {
              var c = String((n && n.code) || "");
              return c !== "eat_personal_feeds" || isFeed;
            });
            if (node.root.length !== before) changed = true;
            node.root.forEach(filtRoot);
          }
          if (Array.isArray(node.children)) node.children.forEach(filtRoot);
        }
        if (pd.structure) filtRoot(pd.structure);
        if (dm) {
          if (isFeed) {
            var fd = dm.eat_personal_feeds;
            if (fd && typeof fd === "object") {
              if (fd.fields && Array.isArray(fd.fields.items) && fd.fields.items.length) { fd.fields.items = []; changed = true; }
              if (fd.extendBlock && typeof fd.extendBlock === "object") {
                if (fd.extendBlock.hasMore !== false) { fd.extendBlock.hasMore = false; changed = true; }
                if ("tasteProfileCard" in fd.extendBlock) { delete fd.extendBlock.tasteProfileCard; changed = true; }
              }
              if (fd.customized && fd.customized.hasNext !== false) { fd.customized.hasNext = false; changed = true; }
            }
          } else if ("eat_personal_feeds" in dm) { delete dm.eat_personal_feeds; changed = true; }
        }
        if (!changed) return $done({});
        var mHeaders = {};
        var mSrc = $response.headers || {};
        Object.keys(mSrc).forEach(function (k) {
          if (!/^(content-length|etag)$/i.test(k)) mHeaders[k] = mSrc[k];
        });
        return $done({ headers: mHeaders, body: JSON.stringify(mObj) });
      } catch (e) { return $done({}); }
    }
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
