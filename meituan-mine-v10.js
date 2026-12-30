// 美团我的页去推荐 v1.0：只删底部推荐，其他不动
(function () {
  var url = (typeof $request !== "undefined" && $request && $request.url) || "";
  var body = typeof $response !== "undefined" && $response ? $response.body : "";
  if (!body || typeof body !== "string") return $done({});
  // 关键词预检，无标记零解析直通
  if (body.indexOf("mine_cross_recommend") < 0 && url.indexOf("personalcenter_2154") < 0) return $done({});
  var obj;
  try { obj = JSON.parse(body); } catch (e) { return $done({}); }
  var changed = false;
  try {
    if (/\/lycoris\/scene\/personalcenter_2154(\?|$)/.test(url)) {
      if (Array.isArray(obj.data) && obj.data.length) { obj.data = []; changed = true; }
      if (obj.bottom !== true) { obj.bottom = true; changed = true; }
      if (!obj.ext || typeof obj.ext !== "object") obj.ext = {};
      if (obj.ext.forbidByExp !== true) { obj.ext.forbidByExp = true; changed = true; }
    } else if (/\/usercenter\/display/.test(url)) {
      var holders = [obj, obj.data];
      holders.forEach(function (h) {
        if (h && Array.isArray(h.children)) {
          var kept = h.children.filter(function (c) { return !(c && c.name === "mine_cross_recommend"); });
          if (kept.length !== h.children.length) { h.children = kept; changed = true; }
        }
      });
    }
  } catch (e) { return $done({}); }
  return changed ? $done({ body: JSON.stringify(obj) }) : $done({});
})();
