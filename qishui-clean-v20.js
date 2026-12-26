// 汽水音乐广告清洗 v2.0：开屏/广告位/营销与VIP弹窗配置字段递归清洗
// 只处理 api/conf qishui 响应中的广告与弹窗配置键；不改会员权益/试听时长字段，不碰登录与播放地址。异常放行。
(function () {
  var body = $response && $response.body;
  if (!body || body.length > 2000000) { $done({}); return; }
  if (!/splash|advert|popup|pop_up|boot_?ad|open_?screen|launch_?ad|reward|watch_?ad|free_?vip|upsell|paywall|marketing|promotion/i.test(body)) { $done({}); return; }
  var obj;
  try { obj = JSON.parse(body); } catch (e) { $done({}); return; }
  if (!obj || typeof obj !== "object") { $done({}); return; }

  var BAD_KEY = /splash|advert|boot_?ad|open_?screen|launch_?ad|ad[_-]?(config|slot|placement|strategy|switch|enable|info|data|list|banner|card)|(?:vip|member|pay|trial|preview|subscribe|purchase|reward)[_-]?popup|popup[_-]?(config|info|data|list|switch|enable|show)|show[_-]?.*popup|upsell|paywall|watch[_-]?ad|free[_-]?vip|reward[_-]?(ad|config|info)|(?:marketing|promotion)[_-]?(popup|card|banner|config|info)/i;
  var BAD_TYPE = /^(?:ad|ads|splash|advert\w*|popup|pop_up|banner_ad|reward_ad|marketing|promotion|upsell)$/i;

  function zero(v) { return Array.isArray(v) ? [] : (v && typeof v === "object" ? {} : 0); }
  function clean(o) {
    if (!o || typeof o !== "object") return o;
    if (Array.isArray(o)) {
      return o.filter(function (e) {
        if (!e || typeof e !== "object" || Array.isArray(e)) return true;
        var t = e.type || e.kind || e.template || e.scene || e.card_type || e.cardType || "";
        return !(typeof t === "string" && BAD_TYPE.test(t));
      }).map(clean);
    }
    Object.keys(o).forEach(function (k) {
      if (BAD_KEY.test(k)) o[k] = zero(o[k]);
      else o[k] = clean(o[k]);
    });
    return o;
  }
  try { obj = clean(obj); } catch (e) { $done({}); return; }
  $done({ body: JSON.stringify(obj) });
})();
