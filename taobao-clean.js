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

  // 底栏全接口零接触：底栏配置（含左下角火箭首页按钮跳转配置）无论挂在
  // bottomBar/bottomBarConfig/mainFrame/frameTab/ext 等任何键下、bizCode 是
  // bottom_tab/home_bottom_float 等任何变体，一律不删、不递归、不摘引用、不改写。
  // 二次拉取（refresh/update/recommend delta）同样适用。红包浮条 section
  // （bizCode bottomfloat/floatbar）仍按广告删，但不靠删 floatBar 键实现。
  function isProtectedKey(k) {
    var lk = String(k).toLowerCase();
    if (lk === "ext" || lk === "frame" || lk === "mainframe" || lk === "main_frame") return true;
    return lk.indexOf("bottom") >= 0 || lk.indexOf("tabbar") >= 0 || lk.indexOf("tab_bar") >= 0 ||
      lk.indexOf("navigation") >= 0 || lk.indexOf("navbar") >= 0 || lk.indexOf("nav_bar") >= 0 ||
      lk.indexOf("footbar") >= 0 || lk.indexOf("foot_bar") >= 0 || lk.indexOf("maintab") >= 0 ||
      lk.indexOf("main_tab") >= 0 || lk.indexOf("frametab") >= 0 || lk.indexOf("frame_tab") >= 0 ||
      lk.indexOf("launchbar") >= 0 || lk.indexOf("home_tab") >= 0 || lk.indexOf("hometab") >= 0 ||
      lk.indexOf("skin") >= 0 || lk.indexOf("theme") >= 0 || lk.indexOf("atmosphere") >= 0 ||
      lk.indexOf("dressup") >= 0 || lk.indexOf("dress_up") >= 0 || lk.indexOf("tabicon") >= 0 ||
      lk.indexOf("tab_icon") >= 0;
  }
  // 底栏内容指纹：同时含购物车+我的淘宝的子树就是底栏，任何清洗都不进。
  function hasBottomMarkers(node) {
    var s = collectText(node, 1500);
    return s.indexOf("购物车") >= 0 && s.indexOf("我的淘宝") >= 0;
  }
  function isBottomBarBizCode(bc) {
    if (bc === "bottomfloat" || bc === "floatbar" || bc === "bottom_float" || bc === "float_bar") return false;
    return /(^|_)(bottom|tab|tabs|navigation|nav|foot|frame|launch)(_|$)/.test(bc) ||
      bc.indexOf("bottombar") >= 0 || bc.indexOf("tabbar") >= 0 || bc.indexOf("bottomtab") >= 0 ||
      bc.indexOf("maintab") >= 0 || bc.indexOf("frametab") >= 0 || bc.indexOf("navigation") >= 0 ||
      bc.indexOf("navbar") >= 0;
  }

  function isJunkSection(sec, explicitOnly) {
    if (!sec || typeof sec !== "object") return false;
    var bc = String(sec.sectionBizCode || "").toLowerCase();
    if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
    if (isBottomBarBizCode(bc)) return false;
    if (hasBottomMarkers(sec)) return false;
    var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
    // 底栏皮肤零接触：桃字活动皮肤/主题氛围配置若以 section 下发
    // （bizCode/模板名带 skin/theme/atmosphere/dress），整段保留，
    // 删了客户端回退默认火箭且刷新动作失效。
    if (/skin|theme|atmosphere|dress/.test(bc) || /skin|theme|atmosphere|dress/.test(tpl)) return false;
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

    // 二次拉取轻量模式：只认显式 bizCode/模板判定，不跑文本启发式，
    // 避免 delta 里底栏/框架 section 被文本共现误判删除。
    if (explicitOnly) return false;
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

  // 嵌套子卡递归删除：三卡常是保留 section 内部数组元素，顶层 sections 过滤够不到。
  // 按元素标题精确匹配（深度上限 12），商品卡标题不会恰好等于这些频道名。
  var BLOCK_TITLES = ["淘宝秒杀", "淘宝直播", "百亿补贴", "大牌补贴", "淘金币", "神店榜",
    "淘工厂", "芭芭农场", "飞猪旅行", "看短剧", "短剧", "AI陪你逛", "物流中心",
    "TopPicks", "Top Picks", "Bonus"];
  function titleOf(el) {
    if (!el || typeof el !== "object") return "";
    if (el.smartContent && typeof el.smartContent.title === "string") return el.smartContent.title;
    if (typeof el.title === "string") return el.title;
    if (el.content && typeof el.content.title === "string") return el.content.title;
    if (el["0"] && typeof el["0"] === "object" && typeof el["0"].title === "string") return el["0"].title;
    return "";
  }
  function trimNested(root) {
    var removed = 0;
    (function walk(o, depth) {
      if (!o || typeof o !== "object" || depth > 12) return;
      if (Array.isArray(o)) {
        for (var i = o.length - 1; i >= 0; i--) {
          var el = o[i];
          if (el && typeof el === "object" && BLOCK_TITLES.indexOf(titleOf(el)) >= 0) {
            o.splice(i, 1); removed++; continue;
          }
          if (el && typeof el === "object" && hasBottomMarkers(el)) continue;
          if (el && typeof el === "object" && Object.keys(el).some(function (k) { return /skin|atmosphere/i.test(k); })) continue;
          walk(el, depth + 1);
        }
        return;
      }
      for (var k in o) { if (isProtectedKey(k)) continue; walk(o[k], depth + 1); }
    })(root, 0);
    return removed;
  }

  // 顶栏频道：只留关注/推荐，其余活动频道删并重排下标
  function shouldHideTab(tab) {
    if (!tab || typeof tab !== "object") return false;
    var tid = String(tab.tabId || tab.bizCode || "").toLowerCase();
    var txt = String(tab.text || tab.title || "").trim();
    if (tid === "subscribe" || tid === "recommend" || txt === "关注" || txt === "推荐") return false;
    var hideIds = ["eleme", "zhengfubutie", "fliggy", "pindao_0005", "pindao_0002", "pindao_meishi",
      "pindao_0010", "newarrival", "pindao_0004", "pindao_0006", "pindao_0003", "pindao_0007",
      "pindao_car", "pindao_yuanchandi", "pindao_luxury", "pindao_chaowan", "1000000100100614527"];
    if (hideIds.indexOf(tid) >= 0) return true;
    var hideTxt = ["闪购", "国补", "飞猪", "穿搭", "居家", "美食", "数码", "新品", "运动",
      "美妆", "户外", "母婴", "汽车", "原产地", "奢品", "潮玩", "双12", "双11", "双旦", "大促", "超级立减", "礼遇"];
    for (var i = 0; i < hideTxt.length; i++) if (txt.indexOf(hideTxt[i]) >= 0) return true;
    return false;
  }
  function cleanCategoryTab(sec) {
    if (hasBottomMarkers(sec)) return false;
    var tabs = sec && sec.content && sec.content.tabs;
    if (!tabs || typeof tabs !== "object") return false;
    var isArr = Array.isArray(tabs);
    var keys = isArr ? tabs.map(function (_, i) { return String(i); })
                     : Object.keys(tabs).sort(function (a, b) { return Number(a) - Number(b); });
    var kept = [], removed = false;
    keys.forEach(function (k) {
      if (shouldHideTab(tabs[k])) removed = true; else kept.push(tabs[k]);
    });
    if (!removed || !kept.length) return false;
    if (isArr) { sec.content.tabs = kept; }
    else {
      var next = {};
      kept.forEach(function (t, i) { next[String(i)] = t; });
      sec.content.tabs = next;
    }
    return true;
  }

  // 搜索框热词：清空滚动词字段，保留搜索框结构
  function cleanSearchBar(sec) {
    var changed = false;
    var st = sec && sec.content && sec.content.searchText;
    if (st && typeof st === "object") {
      for (var k in st) {
        var item = st[k];
        if (!item || typeof item !== "object") continue;
        if (item.displayText) { item.displayText = ""; changed = true; }
        if (item.searchText) { item.searchText = ""; changed = true; }
        if (typeof item.searchTextConfig === "string" && item.searchTextConfig.length > 2) {
          item.searchTextConfig = "{}"; changed = true;
        }
      }
    }
    (function walk(o, depth) {
      if (!o || depth > 7 || typeof o !== "object") return;
      if (Array.isArray(o)) { o.forEach(function (v) { walk(v, depth + 1); }); return; }
      for (var key in o) {
        var lk = key.toLowerCase();
        if (["displaytext", "defaultword", "placeholder", "showtext", "hint", "shadeword", "tagtext", "searchtext"].indexOf(lk) >= 0) {
          if (typeof o[key] === "string" && o[key].length > 0) { o[key] = ""; changed = true; }
        } else if (typeof o[key] === "object") walk(o[key], depth + 1);
      }
    })(sec, 0);
    return changed;
  }

  // SSE 引用修复：删掉的 section 若被 structure/order 等数组以 id 字符串引用，
  // 一并摘除悬空引用，避免 delta 合并时渲染停滞。
  function stripDanglingRefs(root, removedIds) {
    if (!removedIds.length) return false;
    var set = {};
    removedIds.forEach(function (id) { set[id] = 1; });
    var changed = false;
    // 只摘 structure/order/layout 类引用数组里的悬空 id，不再全树删键，
    // 底栏配置里与被删 section 同名的键/引用一律不动。
    function isRefKey(k) {
      return /structure|order|layout|sort|section.*(list|ids|order)/i.test(String(k));
    }
    (function walk(o, depth) {
      if (!o || depth > 12 || typeof o !== "object") return;
      if (Array.isArray(o)) {
        for (var i = 0; i < o.length; i++) walk(o[i], depth + 1);
        return;
      }
      for (var k in o) {
        if (isProtectedKey(k)) continue;
        var v = o[k];
        if (isRefKey(k) && Array.isArray(v)) {
          for (var i = v.length - 1; i >= 0; i--) {
            if (typeof v[i] === "string" && set[v[i]]) { v.splice(i, 1); changed = true; }
          }
          continue;
        }
        walk(v, depth + 1);
      }
    })(root, 0);
    return changed;
  }
  function sectionIds(sec) {
    var ids = [];
    ["sectionId", "id", "sid"].forEach(function (f) {
      var v = sec && sec[f];
      if (typeof v === "string" && v.length >= 4) ids.push(v);
      else if (typeof v === "number") ids.push(String(v));
    });
    return ids;
  }

  // 弹窗/浮层键零接触：overlays/poplayer/homePagePopDatas 可能承载
  // 底栏活动皮肤（桃字按钮）下发，删了回退默认火箭且再点不刷新。
  // 只删首页上方卡片 section，不删任何浮层/弹窗键。

  // light=true 为二次拉取（refresh/update/recommend）：只删显式广告 section
  // 与嵌套子卡，ext/弹窗键/顶栏/热词/悬空引用一律零接触，防 delta 合并污染底栏。
  function purifyHome(root, light) {
    var changed = false;
    var removedIds = [];
    if (!root || typeof root !== "object") return false;
    if (!root.data || typeof root.data !== "object") return trimNested(root) > 0;
    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      for (var ck in conts) {
        var cobj = conts[ck];
        if (!cobj || typeof cobj !== "object") continue;
        ["base", "delta"].forEach(function (branch) {
          var b = cobj[branch];
          if (!b || typeof b !== "object") return;
          // ext 全接口零接触：底栏/返回首页配置可能挂在 ext 下，不再改写任何 ext 字段
          if (!Array.isArray(b.sections)) return;
          var next = [];
          b.sections.forEach(function (sec) {
            var bc = String((sec && sec.sectionBizCode) || "").toLowerCase();
            if (bc === "categorytab") { if (!light && cleanCategoryTab(sec)) changed = true; next.push(sec); return; }
            if (bc === "dxsearchbar" || bc.indexOf("searchbar") >= 0) {
              if (!light && cleanSearchBar(sec)) changed = true; next.push(sec); return;
            }
            if (isJunkSection(sec, light)) {
              changed = true;
              sectionIds(sec).forEach(function (id) { removedIds.push(id); });
              return;
            }
            next.push(sec);
          });
          if (next.length !== b.sections.length) b.sections = next;
          // pageParams / 分页游标一律不碰
        });
      }
    }
    if (trimNested(root.data) > 0) changed = true;
    if (!light && stripDanglingRefs(root.data, removedIds)) changed = true;
    return changed;
  }

  function utf8Len(str) {
    var n = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  function handleSSE(bodyText, handler) {
    var sep = bodyText.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
    var blockSep = sep + sep;
    var blocks = bodyText.split(blockSep);
    var anyChanged = false, trailerIdx = -1;
    for (var i = 0; i < blocks.length; i++) {
      var blk = blocks[i];
      if (!blk) continue;
      if (blk.indexOf("event: trailer") >= 0 || blk.indexOf("event:trailer") >= 0) { trailerIdx = i; continue; }
      var lines = blk.split(sep);
      // SSE 引用修复：JSON 可能拆在多条 data: 行，须合并后再解析；
      // 未改动的块逐字保留，只重写真正改过的块，id/event 行不动。
      var dataIdx = [], parts = [];
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("data:") === 0) {
          dataIdx.push(j);
          parts.push(lines[j].slice(5).replace(/^ /, ""));
        }
      }
      if (dataIdx.length) {
        var jsonStr = parts.join("\n").trim();
        if (jsonStr.charAt(0) === "{") {
          try {
            var obj;
            try { obj = JSON.parse(jsonStr); }
            catch (e1) { obj = JSON.parse(parts.join("").trim()); }
            if (handler(obj)) {
              var keep = [];
              for (var m = 0; m < lines.length; m++) {
                if (dataIdx.indexOf(m) < 0) keep.push(lines[m]);
              }
              keep.push("data: " + JSON.stringify(obj));
              blocks[i] = keep.join(sep);
              anyChanged = true;
            }
          } catch (e) {}
        }
      }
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

  function isSSE(text) {
    return text.indexOf("id:") === 0 || text.indexOf("\nevent:") >= 0 || text.indexOf("\r\nevent:") >= 0;
  }
  try {
    // 二次拉取（下拉刷新/返回首页/推荐分页）走轻量模式：底栏零接触，
    // 只删显式广告 section 与嵌套子卡；首屏 newface/awesome.get 走完整清洗。
    var isSecondary = /wireless\.home\.(refresh|awesome\.(update|recommend|homepage\.recommend))/.test(url);
    if (url.indexOf("mtop.taobao.wireless.home.") >= 0 ||
        url.indexOf("newface.awesome") >= 0 || url.indexOf("newface.stream") >= 0) {
      var handler = function (obj) { return purifyHome(obj, isSecondary); };
      if (isSSE(rawBody)) {
        var out = handleSSE(rawBody, handler);
        if (out) { $done({ body: out }); return; }
      } else {
        var root = JSON.parse(rawBody);
        if (handler(root)) { $done({ body: JSON.stringify(root) }); return; }
      }
    }
  } catch (e) {}
  $done({});
})();
