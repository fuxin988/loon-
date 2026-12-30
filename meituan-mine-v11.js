// 美团我的页精简 v1.1：订单留着，订单往下全部不要（钱包/工具/推荐全删）
(function () {
  var url = (typeof $request !== "undefined" && $request && $request.url) || "";
  var body = typeof $response !== "undefined" && $response ? $response.body : "";
  if (!body || typeof body !== "string") return $done({});
  var isFeed = /\/lycoris\/scene\/personalcenter_2154(\?|$)/.test(url);
  var isDisplay = /\/usercenter\/display/.test(url);
  if (!isFeed && !isDisplay) return $done({});
  if (isDisplay && body.indexOf("children") < 0) return $done({});
  var obj;
  try { obj = JSON.parse(body); } catch (e) { return $done({}); }
  var changed = false;
  try {
    if (isFeed) {
      if (Array.isArray(obj.data) && obj.data.length) { obj.data = []; changed = true; }
      if (obj.bottom !== true) { obj.bottom = true; changed = true; }
      if (!obj.ext || typeof obj.ext !== "object") obj.ext = {};
      if (obj.ext.forbidByExp !== true) { obj.ext.forbidByExp = true; changed = true; }
    } else {
      var holders = [obj, obj.data];
      holders.forEach(function (h) {
        if (!h || !Array.isArray(h.children) || !h.children.length) return;
        // 找订单楼层：name 含 order，或楼层内容含全部订单/待评价/退款售后
        var idx = -1;
        for (var i = 0; i < h.children.length; i++) {
          var c = h.children[i];
          if (!c || typeof c !== "object") continue;
          var nm = String(c.name || c.moduleName || c.type || c.key || "");
          if (/order/i.test(nm)) { idx = i; break; }
          var s = "";
          try { s = JSON.stringify(c); } catch (e) { s = ""; }
          if (s.indexOf("全部订单") >= 0 || (s.indexOf("待评价") >= 0 && s.indexOf("退款") >= 0)) { idx = i; break; }
        }
        if (idx >= 0) {
          // 订单留着，订单往下全部删
          if (idx + 1 < h.children.length) { h.children = h.children.slice(0, idx + 1); changed = true; }
        } else {
          // 没找到订单楼层时不盲截，只删已知的推荐/钱包/工具楼层
          var kept = h.children.filter(function (c) {
            var nm = String((c && (c.name || c.moduleName || c.type || c.key)) || "");
            return !/(mine_cross_recommend|wallet|tool|recommend|finance|asset)/i.test(nm);
          });
          if (kept.length !== h.children.length) { h.children = kept; changed = true; }
        }
      });
    }
  } catch (e) { return $done({}); }
  return changed ? $done({ body: JSON.stringify(obj) }) : $done({});
})();
