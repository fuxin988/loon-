// 淘宝首页去广告 v3.0（推倒重做，只做首页上方广告卡片）
// 基于第一版已验证逻辑：只处理 guide-acs 首页接口，删直播/百亿补贴/秒杀三卡、活动会场楼层、
// 金刚区、红包浮条/弹窗，顶部频道只留关注/推荐，搜索框清滚动热词；商品流保留。交易流不碰。
// 淘宝首页净化（导购流版，自写实现）
// 只处理 guide-acs 首页接口：删直播/百亿补贴/秒杀三卡、活动会场楼层、金刚区、红包浮条/弹窗，
// 顶部频道只留关注/推荐，搜索框清滚动热词；商品流（guess/已售）保留。交易流不碰。
(function () {
  if (!/guide-acs\.m\.taobao\.com\/gw\/mtop\.(?:taobao\.wireless\.home|relationrecommend)/.test(($request&&$request.url)||"")) return;
  try {
    if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
    var body = $response.body;
    if (typeof body !== "string") { $done({}); return; }
    // 关键词预检：无目标标记零解析直通，避免拖慢商品流分页
    if (!/categorytab|dxsearchbar|淘宝直播|百亿补贴|淘宝秒杀|礼遇|红包|bottomfloat|poplayer|kingkong|gongge|huichang|homePagePop/.test(body)) { $done({}); return; }
    var root = JSON.parse(body);
    if (!root || !root.data || typeof root.data !== "object") { $done({}); return; }
    var changed = false;

    function collectText(node, limit) {
      var out = "";
      (function walk(o, d) {
        if (!o || d > 7 || out.length >= limit) return;
        if (typeof o === "string") { if (o.length < 240) out += o + " "; }
        else if (Array.isArray(o)) { for (var i = 0; i < Math.min(o.length, 10); i++) walk(o[i], d + 1); }
        else if (typeof o === "object") { for (var k in o) { out += k + ":"; walk(o[k], d + 1); if (out.length >= limit) return; } }
      })(node, 0);
      return out;
    }

    function cleanTabs(sec) {
      var tabs = sec && sec.content && sec.content.tabs;
      if (!tabs || typeof tabs !== "object") return;
      var keys = Object.keys(tabs).sort(function (a, b) { return Number(a) - Number(b); });
      var kept = keys.map(function (k) { return tabs[k]; }).filter(function (t) {
        if (!t || typeof t !== "object") return true;
        var tid = String(t.tabId || "").toLowerCase();
        var txt = String(t.text || "").trim();
        return tid === "subscribe" || tid === "recommend" || txt === "关注" || txt === "推荐";
      });
      if (kept.length && kept.length < keys.length) {
        var next = {};
        kept.forEach(function (t, i) { next[String(i)] = t; });
        sec.content.tabs = next;
        changed = true;
      }
    }

    function cleanSearchBar(sec) {
      (function walk(o, d) {
        if (!o || d > 8 || typeof o !== "object") return;
        if (Array.isArray(o)) { o.forEach(function (v) { walk(v, d + 1); }); return; }
        for (var k in o) {
          var lk = k.toLowerCase();
          if ((lk === "displaytext" || lk === "defaultword" || lk === "placeholder" || lk === "showtext" || lk === "hint" || lk === "shadeword" || lk === "tagtext" || lk === "searchtext") && typeof o[k] === "string" && o[k]) {
            o[k] = ""; changed = true;
          } else if (lk === "searchtextconfig" && typeof o[k] === "string" && o[k].length > 2) {
            o[k] = "{}"; changed = true;
          } else walk(o[k], d + 1);
        }
      })(sec, 0);
    }

    function isJunk(sec) {
      if (!sec || typeof sec !== "object") return false;
      var bc = String(sec.sectionBizCode || "").toLowerCase();
      if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
      var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
      if (/wind_vane|rank_card|billboard|feedback_collection|item_common_ip_image|marketing_ip_card/.test(tpl)) return true;
      var ft = String((sec.args && sec.args.utLogMapEdge && sec.args.utLogMapEdge.feedsType) || "").toUpperCase();
      if (ft === "MARKET_ACTIVITY") return true;
      if (/icon_and_miniapp|kingkong|icon_slider|gongge|zhuhuichang|huichang|coupon|bottomfloat|poplayer|floatbar|brand_banner|marketing_card|rank|billboard/.test(bc)) return true;
      if (/(^|_)ad(_|$)/.test(bc)) return true;
      var isGuess = bc.indexOf("home_") === 0 && bc.indexOf("guess") >= 0;
      var s = collectText(sec, 1200);
      if (isGuess) return s.indexOf('"x_ad":"1"') >= 0 || s.indexOf("x_ad:1") >= 0;
      if (/已售|人付款|人收货/.test(s)) return false;
      if (s.indexOf("淘宝直播") >= 0 && /淘宝秒杀|百亿补贴|直播有好价/.test(s)) return true;
      if (/双旦礼遇|礼遇季/.test(s) && /红包|购物金|待使用|惊喜/.test(s)) return true;
      if (s.indexOf("频道专享红包") >= 0 || s.indexOf("外卖红包") >= 0) return true;
      if (/无门槛.*红包|惊喜红包/.test(s) && /去使用|仅剩|待使用/.test(s)) return true;
      if (s.indexOf("消费券") >= 0 && /去使用|立即使用|仅剩|待使用|叠加/.test(s)) return true;
      return false;
    }

    var POP_KEYS = ["pop", "pops", "popData", "popDatas", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"];
    function stripPops(obj) {
      if (!obj || typeof obj !== "object") return;
      if (Array.isArray(obj.homePagePopDatas) && obj.homePagePopDatas.length) { obj.homePagePopDatas = []; changed = true; }
      POP_KEYS.forEach(function (k) { if (obj[k]) { delete obj[k]; changed = true; } });
      var tvs = obj.topViewSplashSection;
      if (tvs && typeof tvs === "object") {
        if (Array.isArray(tvs.sections) && tvs.sections.length) { tvs.sections = []; changed = true; }
        if (Array.isArray(tvs.sectionList) && tvs.sectionList.length) { tvs.sectionList = []; changed = true; }
      }
    }

    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      for (var ck in conts) {
        var cobj = conts[ck];
        if (!cobj || typeof cobj !== "object") continue;
        stripPops(cobj);
        ["base", "delta"].forEach(function (branch) {
          var b = cobj[branch];
          if (!b || typeof b !== "object") return;
          stripPops(b);
          if (!Array.isArray(b.sections) || !b.sections.length) return;
          var next = [];
          b.sections.forEach(function (sec) {
            var bc = String((sec && sec.sectionBizCode) || "").toLowerCase();
            if (bc === "categorytab") { cleanTabs(sec); next.push(sec); return; }
            if (bc === "dxsearchbar" || bc.indexOf("searchbar") >= 0) { cleanSearchBar(sec); next.push(sec); return; }
            if (isJunk(sec)) { changed = true; return; }
            next.push(sec);
          });
          if (next.length) b.sections = next; // 全删光守卫：结构对不上原样放行，防首页空白
        });
      }
    }
    stripPops(root.data);
    if (!changed) { $done({}); return; }
    $done({ body: JSON.stringify(root) });
  } catch (e) {
    $done({});
  }
})();

