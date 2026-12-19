// 淘宝首页净化 v5.0（导购流版，自写实现，判定对齐杏九 Loon 版）
// 删金刚区/直播·百亿补贴·秒杀卡/活动楼层/红包浮条，频道只留关注/推荐，搜索框清热词。
// 商品流与分页字段（pageParams 等）原样保留；SSE 逐块清洗并重算 trailer x-bin-length。
(function () {
  try {
    if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
    var rawBody = $response.body;
    if (typeof rawBody !== "string" || !rawBody) { $done({}); return; }

    function utf8Len(s) { try { return unescape(encodeURIComponent(s)).length; } catch (e) { return s.length; } }

    function collectText(node, limit) {
      var out = "";
      (function walk(o, d) {
        if (!o || d > 7 || out.length >= limit) return;
        if (typeof o === "string") { if (o.length > 0 && o.length < 240) out += o + " "; }
        else if (Array.isArray(o)) { for (var i = 0; i < Math.min(o.length, 10); i++) { walk(o[i], d + 1); if (out.length >= limit) return; } }
        else if (typeof o === "object") { for (var k in o) { out += k + ":"; walk(o[k], d + 1); if (out.length >= limit) return; } }
      })(node, 0);
      return out;
    }

    function cleanTabs(sec) {
      var tabs = sec && sec.content && sec.content.tabs;
      if (!tabs || typeof tabs !== "object") return false;
      var keys = Object.keys(tabs).sort(function (a, b) { return Number(a) - Number(b); });
      var kept = [], removed = false;
      keys.forEach(function (k) {
        var t = tabs[k];
        var tid = String((t && t.tabId) || "").toLowerCase();
        var txt = String((t && t.text) || "").trim();
        if (tid === "subscribe" || tid === "recommend" || txt === "关注" || txt === "推荐") kept.push(t);
        else removed = true;
      });
      if (!removed || !kept.length) return false;
      var next = {};
      kept.forEach(function (t, i) { next[String(i)] = t; });
      sec.content.tabs = next;
      return true;
    }

    function cleanSearchBar(sec) {
      var changed = false;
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
      return changed;
    }

    function isJunk(sec) {
      if (!sec || typeof sec !== "object") return false;
      var bc = String(sec.sectionBizCode || "").toLowerCase();
      if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
      var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
      if (tpl.indexOf("wind_vane") >= 0 || tpl.indexOf("rank_card") >= 0 || tpl.indexOf("billboard") >= 0 ||
          tpl.indexOf("feedback_collection") >= 0 || tpl.indexOf("item_common_ip_image") >= 0 ||
          tpl.indexOf("marketing_ip_card") >= 0) return true;
      var ft = String((sec.args && sec.args.utLogMapEdge && sec.args.utLogMapEdge.feedsType) || "").toUpperCase();
      if (ft === "MARKET_ACTIVITY") return true;
      if (bc.indexOf("ad_") >= 0 || bc.indexOf("_ad") >= 0 || bc.indexOf("brand_banner") >= 0 ||
          bc.indexOf("marketing_card") >= 0 || bc.indexOf("rank") >= 0 || bc.indexOf("billboard") >= 0) return true;
      if (bc.indexOf("icon_and_miniapp") >= 0 || bc.indexOf("kingkong") >= 0 || bc.indexOf("icon_slider") >= 0) return true;
      if (bc.indexOf("gongge") >= 0 || bc.indexOf("zhuhuichang") >= 0 || bc.indexOf("recommend_zhengshi") >= 0 ||
          bc.indexOf("huichang") >= 0 || bc.indexOf("coupon") >= 0 || bc.indexOf("bottomfloat") >= 0 ||
          bc.indexOf("poplayer") >= 0 || bc.indexOf("floatbar") >= 0) return true;
      var isGuess = bc.indexOf("home_") === 0 && bc.indexOf("guess") >= 0;
      var s = collectText(sec, isGuess ? 600 : 1200);
      if (s.indexOf("热销榜") >= 0 && s.indexOf("好评榜") >= 0) return true;
      if (s.indexOf("你可能喜欢：") >= 0 || s.indexOf("你可能喜欢:") >= 0) return true;
      if (isGuess) {
        if (s.indexOf('"x_ad":"1"') >= 0 || s.indexOf("x_ad:1") >= 0 ||
            (s.indexOf("TMALL") >= 0 && s.indexOf("¥") < 0 && s.indexOf("￥") < 0 && s.indexOf("已售") < 0)) return true;
        return false;
      }
      if (/已售|人付款|人收货/.test(s)) return false;
      if (s.indexOf("淘宝直播") >= 0 && /淘宝秒杀|百亿补贴|直播有好价/.test(s)) return true;
      if (/双旦礼遇|礼遇季/.test(s) && /红包|购物金|待使用|惊喜/.test(s)) return true;
      if (s.indexOf("频道专享红包") >= 0 || s.indexOf("外卖红包") >= 0) return true;
      if (s.indexOf("消费券") >= 0 && /去使用|立即使用|仅剩|待使用|叠加/.test(s)) return true;
      if (s.indexOf("立即使用") >= 0 && (s.indexOf("¥") >= 0 || s.indexOf("￥") >= 0)) return true;
      return false;
    }

    function stripSplash(node) {
      if (!node || typeof node !== "object") return false;
      var changed = false, tvs = node.topViewSplashSection;
      if (tvs && typeof tvs === "object") {
        if (Array.isArray(tvs.sections) && tvs.sections.length) { tvs.sections = []; changed = true; }
        if (Array.isArray(tvs.sectionList) && tvs.sectionList.length) { tvs.sectionList = []; changed = true; }
        if (tvs.subSection && typeof tvs.subSection === "object" && Object.keys(tvs.subSection).length) { tvs.subSection = {}; changed = true; }
      }
      return changed;
    }

    function purify(root) {
      var changed = false;
      if (!root || !root.data || typeof root.data !== "object") return false;
      var conts = root.data.containers;
      if (conts && typeof conts === "object") {
        for (var ck in conts) {
          var cobj = conts[ck];
          if (!cobj || typeof cobj !== "object") continue;
          ["base", "delta"].forEach(function (branch) {
            var b = cobj[branch];
            if (!b || typeof b !== "object") return;
            if (stripSplash(b)) changed = true;
            if (Array.isArray(b.homePagePopDatas) && b.homePagePopDatas.length) { b.homePagePopDatas = []; changed = true; }
            ["popDatas", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"].forEach(function (pk) {
              if (b[pk]) { delete b[pk]; changed = true; }
            });
            if (b.ext && typeof b.ext === "object") {
              if (b.ext.hasCouponSectionBizCode) { delete b.ext.hasCouponSectionBizCode; changed = true; }
              for (var ek in b.ext) {
                if (ek.slice(-13) === "BackHomeExtPop" && b.ext[ek] !== "false") { b.ext[ek] = "false"; changed = true; }
              }
            }
            if (!Array.isArray(b.sections)) return;
            var next = [];
            b.sections.forEach(function (sec) {
              var bc = String((sec && sec.sectionBizCode) || "").toLowerCase();
              if (bc === "categorytab") { if (cleanTabs(sec)) changed = true; next.push(sec); return; }
              if (bc === "dxsearchbar" || bc.indexOf("searchbar") >= 0) { if (cleanSearchBar(sec)) changed = true; next.push(sec); return; }
              if (isJunk(sec)) { changed = true; return; }
              next.push(sec);
            });
            b.sections = next;
          });
          if (stripSplash(cobj)) changed = true;
          if (cobj.ext && typeof cobj.ext === "object") {
            ["pop", "pops", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"].forEach(function (pk) {
              if (cobj.ext[pk]) { delete cobj.ext[pk]; changed = true; }
            });
          }
        }
      }
      if (stripSplash(root.data)) changed = true;
      ["pop", "pops", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"].forEach(function (pk) {
        if (root.data[pk]) { delete root.data[pk]; changed = true; }
      });
      return changed;
    }

    function handleSSE(bodyText) {
      var lineSep = bodyText.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
      var blockSep = lineSep + lineSep;
      var blocks = bodyText.split(blockSep);
      var anyChanged = false, trailerIdx = -1;
      for (var i = 0; i < blocks.length; i++) {
        var blk = blocks[i];
        if (!blk) continue;
        if (blk.indexOf("event: trailer") >= 0 || blk.indexOf("event:trailer") >= 0) { trailerIdx = i; continue; }
        var lines = blk.split(lineSep);
        for (var j = 0; j < lines.length; j++) {
          if (lines[j].indexOf("data:") === 0) {
            var jsonStr = lines[j].slice(5).trim();
            if (jsonStr.charAt(0) === "{") {
              try {
                var obj = JSON.parse(jsonStr);
                if (purify(obj)) { lines[j] = "data: " + JSON.stringify(obj); anyChanged = true; }
              } catch (e) {}
            }
          }
        }
        blocks[i] = lines.join(lineSep);
      }
      if (!anyChanged) return null;
      if (trailerIdx >= 0) {
        var before = blocks.slice(0, trailerIdx).join(blockSep) + blockSep;
        var newLen = utf8Len(before);
        var tLines = blocks[trailerIdx].split(lineSep);
        for (var t = 0; t < tLines.length; t++) {
          if (tLines[t].indexOf("data:") === 0) {
            try {
              var tObj = JSON.parse(tLines[t].slice(5).trim());
              if (tObj && typeof tObj["x-bin-length"] !== "undefined") {
                tObj["x-bin-length"] = String(newLen);
                tLines[t] = "data: " + JSON.stringify(tObj);
              }
            } catch (e2) {}
          }
        }
        blocks[trailerIdx] = tLines.join(lineSep);
      }
      return blocks.join(blockSep);
    }

    if (rawBody.indexOf("id:") === 0 || rawBody.indexOf("\nevent:") >= 0 || rawBody.indexOf("\r\nevent:") >= 0) {
      var out = handleSSE(rawBody);
      $done(out ? { body: out } : {});
      return;
    }
    try {
      var root = JSON.parse(rawBody);
      if (purify(root)) { $done({ body: JSON.stringify(root) }); return; }
    } catch (e3) {}
    $done({});
  } catch (e) {
    $done({});
  }
})();
