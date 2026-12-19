// 淘宝去广告：首页上方卡片清洗（自写实现，接口与判定依据杏九 xingjiu29/Taobao 国内版公开研究）
// 只处理首页接口响应：删金刚区/直播补贴秒杀卡/活动楼层/红包浮条，保留商品流与分页字段。
// 无改动时原样放行（$done({})），不回写响应，保护下拉刷新与分页。
(function () {
  var url = ($request && $request.url) ? $request.url.toLowerCase() : "";
  if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
  var rawBody = $response.body;

  function collectText(node, limit) {
    var out = "";
    (function walk(obj, depth) {
      if (!obj || depth > 7 || out.length >= limit) return;
      if (typeof obj === "string") {
        if (obj.length > 0 && obj.length < 240) out += obj + " ";
      } else if (Array.isArray(obj)) {
        for (var i = 0; i < Math.min(obj.length, 10); i++) { walk(obj[i], depth + 1); if (out.length >= limit) return; }
      } else if (typeof obj === "object") {
        for (var k in obj) { out += k + ":"; walk(obj[k], depth + 1); if (out.length >= limit) return; }
      }
    })(node, 0);
    return out;
  }

  function isJunkSection(sec) {
    if (!sec || typeof sec !== "object") return false;
    var bc = String(sec.sectionBizCode || "").toLowerCase();
    if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
    var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
    if (tpl.indexOf("wind_vane") >= 0 || tpl.indexOf("rank_card") >= 0 ||
        tpl.indexOf("billboard") >= 0 || tpl.indexOf("feedback_collection") >= 0 ||
        tpl.indexOf("item_common_ip_image") >= 0 || tpl.indexOf("marketing_ip_card") >= 0) return true;
    var feedsType = String((sec.args && sec.args.utLogMapEdge && sec.args.utLogMapEdge.feedsType) || "").toUpperCase();
    if (feedsType === "MARKET_ACTIVITY") return true;
    if (bc.indexOf("ad_") >= 0 || bc.indexOf("_ad") >= 0 || bc.indexOf("brand_banner") >= 0 ||
        bc.indexOf("marketing_card") >= 0 || bc.indexOf("rank") >= 0 || bc.indexOf("billboard") >= 0) return true;
    if (bc.indexOf("icon_and_miniapp") >= 0 || bc.indexOf("kingkong") >= 0 || bc.indexOf("icon_slider") >= 0) return true;
    if (bc.indexOf("gongge") >= 0 || bc.indexOf("zhuhuichang") >= 0 || bc.indexOf("huichang") >= 0 ||
        bc.indexOf("recommend_zhengshi") >= 0 || bc.indexOf("coupon") >= 0 ||
        bc.indexOf("bottomfloat") >= 0 || bc.indexOf("poplayer") >= 0 || bc.indexOf("floatbar") >= 0) return true;

    var isGuess = bc.indexOf("home_") === 0 && bc.indexOf("guess") >= 0;
    var s = collectText(sec, isGuess ? 600 : 1200);
    if (s.indexOf("热销榜") >= 0 && s.indexOf("好评榜") >= 0) return true;
    if (s.indexOf("你可能喜欢：") >= 0 || s.indexOf("你可能喜欢:") >= 0) return true;
    if (isGuess) {
      if (s.indexOf('"x_ad":"1"') >= 0) return true;
      if (s.indexOf("TMALL") >= 0 && s.indexOf("¥") < 0 && s.indexOf("￥") < 0 && s.indexOf("已售") < 0) return true;
      return false;
    }
    // 商品卡保命：带已售/付款字样的一律保留
    if (s.indexOf("已售") >= 0 || s.indexOf("人付款") >= 0 || s.indexOf("人收货") >= 0) return false;
    if ((s.indexOf("淘宝直播") >= 0 && (s.indexOf("淘宝秒杀") >= 0 || s.indexOf("百亿补贴") >= 0 || s.indexOf("直播有好价") >= 0)) ||
        s.indexOf("频道专享红包") >= 0 ||
        (s.indexOf("消费券") >= 0 && (s.indexOf("去使用") >= 0 || s.indexOf("立即使用") >= 0 || s.indexOf("仅剩") >= 0 || s.indexOf("待使用") >= 0 || s.indexOf("叠加") >= 0)) ||
        (s.indexOf("立即使用") >= 0 && (s.indexOf("¥") >= 0 || s.indexOf("￥") >= 0)) ||
        s.indexOf("外卖红包") >= 0) return true;
    return false;
  }

  function stripSplash(node) {
    if (!node || typeof node !== "object") return false;
    var tvs = node.topViewSplashSection, changed = false;
    if (tvs && typeof tvs === "object") {
      if (Array.isArray(tvs.sections) && tvs.sections.length) { tvs.sections = []; changed = true; }
      if (Array.isArray(tvs.sectionList) && tvs.sectionList.length) { tvs.sectionList = []; changed = true; }
      if (tvs.subSection && typeof tvs.subSection === "object" && Object.keys(tvs.subSection).length) { tvs.subSection = {}; changed = true; }
    }
    return changed;
  }

  var POP_KEYS = ["popDatas", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"];

  function purifyHome(root) {
    var changed = false;
    if (!root || !root.data || typeof root.data !== "object") return false;
    if (stripSplash(root.data)) changed = true;
    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      for (var ck in conts) {
        var cobj = conts[ck];
        if (!cobj || typeof cobj !== "object") continue;
        if (stripSplash(cobj)) changed = true;
        ["base", "delta"].forEach(function (branch) {
          var b = cobj[branch];
          if (!b || typeof b !== "object") return;
          if (stripSplash(b)) changed = true;
          if (Array.isArray(b.homePagePopDatas) && b.homePagePopDatas.length) { b.homePagePopDatas = []; changed = true; }
          POP_KEYS.forEach(function (pk) { if (b[pk]) { delete b[pk]; changed = true; } });
          if (b.ext && typeof b.ext === "object") {
            if (b.ext.hasCouponSectionBizCode) { delete b.ext.hasCouponSectionBizCode; changed = true; }
            for (var ek in b.ext) {
              if (ek.slice(-14) === "BackHomeExtPop" && b.ext[ek] !== "false") { b.ext[ek] = "false"; changed = true; }
            }
          }
          if (!Array.isArray(b.sections)) return;
          var next = b.sections.filter(function (sec) { return !isJunkSection(sec); });
          if (next.length !== b.sections.length) { b.sections = next; changed = true; }
          // pageParams / 分页游标一律不碰
        });
        if (cobj.ext && typeof cobj.ext === "object") {
          ["pop", "pops"].concat(POP_KEYS).forEach(function (ek) {
            if (cobj.ext[ek]) { delete cobj.ext[ek]; changed = true; }
          });
        }
      }
    }
    ["pop", "pops"].concat(POP_KEYS).forEach(function (k) {
      if (root.data[k]) { delete root.data[k]; changed = true; }
    });
    return changed;
  }

  function utf8Len(str) {
    try { return unescape(encodeURIComponent(str)).length; } catch (e) { return str.length; }
  }

  function handleSSE(bodyText) {
    var sep = bodyText.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
    var blockSep = sep + sep;
    var blocks = bodyText.split(blockSep);
    var anyChanged = false, trailerIdx = -1;
    for (var i = 0; i < blocks.length; i++) {
      var blk = blocks[i];
      if (!blk) continue;
      if (blk.indexOf("event: trailer") >= 0 || blk.indexOf("event:trailer") >= 0) { trailerIdx = i; continue; }
      var lines = blk.split(sep);
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("data:") === 0) {
          var jsonStr = lines[j].slice(5).trim();
          if (jsonStr.charAt(0) === "{") {
            try {
              var obj = JSON.parse(jsonStr);
              if (purifyHome(obj)) { lines[j] = "data: " + JSON.stringify(obj); anyChanged = true; }
            } catch (e) {}
          }
        }
      }
      blocks[i] = lines.join(sep);
    }
    if (!anyChanged) return null;
    if (trailerIdx >= 0) {
      var before = blocks.slice(0, trailerIdx).join(blockSep) + blockSep;
      var newLen = utf8Len(before);
      var tLines = blocks[trailerIdx].split(sep);
      for (var t = 0; t < tLines.length; t++) {
        if (tLines[t].indexOf("data:") === 0) {
          try {
            var tObj = JSON.parse(tLines[t].slice(5).trim());
            if (tObj && typeof tObj["x-bin-length"] !== "undefined") {
              tObj["x-bin-length"] = String(newLen);
              tLines[t] = "data: " + JSON.stringify(tObj);
            }
          } catch (e) {}
        }
      }
      blocks[trailerIdx] = tLines.join(sep);
    }
    return blocks.join(blockSep);
  }

  try {
    if (url.indexOf("mtop.taobao.wireless.home.") >= 0 ||
        url.indexOf("newface.awesome") >= 0 || url.indexOf("newface.stream") >= 0) {
      if (rawBody.indexOf("id:") === 0 || rawBody.indexOf("\nevent:") >= 0 || rawBody.indexOf("\r\nevent:") >= 0) {
        var out = handleSSE(rawBody);
        if (out) { $done({ body: out }); return; }
      } else {
        var root = JSON.parse(rawBody);
        if (purifyHome(root)) { $done({ body: JSON.stringify(root) }); return; }
      }
    }
  } catch (e) {}
  $done({});
})();
