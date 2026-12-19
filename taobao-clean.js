// 淘宝去广告 v5.0：按杏九 xingjiu29/Taobao 首页语义自写实现。
// 定位（见 workspace/proactivity/淘宝杏九对照与v5研究报告.md）：
// 淘字不恢复不是删 section 本身，而是删得不一致——此前只挂首屏删卡，
// refresh/update/stream 的 delta 原样带回被删楼层与 bottomBar/ext 配置，
// 客户端合并与滚动锚点对不上。本版全首页接口一致清洗：直接删 section
// 不占位（无留白），bottomBar/pop/overlays 整删，ext BackHomeExtPop 置 false，
// categorytab/dxsearchbar 清洗，嵌套子卡 trim 合并进主脚本
// （Loon 首个匹配下第二脚本不跑，杏九 Global 在 Loon 实际不执行）。
// awesome.recommend 特判：只清非首页容器，首页容器原样放行。
(function () {
  var url = ($request && $request.url) ? $request.url.toLowerCase() : "";
  if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
  var rawBody = $response.body;

  // Argument 开关：顺序与插件 argument 数组严格对应，默认全开
  var ARG_KEYS = [
    "hide_home_icon_bar",
    "tab_hide_shangou", "tab_hide_guobu", "tab_hide_double12", "tab_hide_fliggy",
    "tab_hide_chuanda", "tab_hide_jujia", "tab_hide_meishi", "tab_hide_shuma",
    "tab_hide_xinpin", "tab_hide_yundong", "tab_hide_meizhuang", "tab_hide_huwai",
    "tab_hide_muying", "tab_hide_qiche", "tab_hide_yuanchandi", "tab_hide_shepin",
    "tab_hide_chaowan", "tab_hide_shuangdan"
  ];
  function toBool(v) {
    if (v === undefined || v === null || v === "") return true;
    if (typeof v === "boolean") return v;
    var s = String(v).toLowerCase().trim();
    return s === "true" || s === "1" || s === "yes" || s === "on";
  }
  var CFG = {};
  ARG_KEYS.forEach(function (k) { CFG[k] = true; });
  try {
    if (typeof $argument !== "undefined" && $argument !== null) {
      if (Array.isArray($argument)) {
        ARG_KEYS.forEach(function (k, i) {
          if (i < $argument.length) CFG[k] = toBool($argument[i]);
        });
      } else if (typeof $argument === "object") {
        ARG_KEYS.forEach(function (k) {
          if (k in $argument) CFG[k] = toBool($argument[k]);
        });
      } else if (typeof $argument === "string" && $argument.indexOf("=") >= 0) {
        $argument.split("&").forEach(function (pair) {
          var idx = pair.indexOf("=");
          if (idx > 0) {
            var k = decodeURIComponent(pair.slice(0, idx).trim());
            if (k in CFG) CFG[k] = toBool(decodeURIComponent(pair.slice(idx + 1).trim()));
          }
        });
      }
    }
  } catch (e) {}

  function collectText(node, limit) {
    var out = "";
    (function walk(obj, depth) {
      if (!obj || depth > 7 || out.length >= limit) return;
      if (typeof obj === "string") {
        if (obj.length > 0 && obj.length < 240) out += obj + " ";
      } else if (Array.isArray(obj)) {
        var n = Math.min(obj.length, 10);
        for (var i = 0; i < n; i++) {
          walk(obj[i], depth + 1);
          if (out.length >= limit) return;
        }
      } else if (typeof obj === "object") {
        for (var k in obj) {
          out += k + ":";
          walk(obj[k], depth + 1);
          if (out.length >= limit) return;
        }
      }
    })(node, 0);
    return out;
  }

  // 顶栏频道清洗：按 tabId/text 逐开关删，关注/推荐永留，删后重排下标
  var TAB_RULES = [
    ["tab_hide_shangou", ["eleme"], ["闪购"]],
    ["tab_hide_guobu", ["zhengfubutie"], []],
    ["tab_hide_double12", ["1000000100100614527"], ["双12", "双11", "大促"]],
    ["tab_hide_fliggy", ["fliggy"], []],
    ["tab_hide_chuanda", ["pindao_0005"], []],
    ["tab_hide_jujia", ["pindao_0002"], []],
    ["tab_hide_meishi", ["pindao_meishi"], []],
    ["tab_hide_shuma", ["pindao_0010"], []],
    ["tab_hide_xinpin", ["newarrival"], []],
    ["tab_hide_yundong", ["pindao_0004"], []],
    ["tab_hide_meizhuang", ["pindao_0006"], []],
    ["tab_hide_huwai", ["pindao_0003"], []],
    ["tab_hide_muying", ["pindao_0007"], []],
    ["tab_hide_qiche", ["pindao_car"], []],
    ["tab_hide_yuanchandi", ["pindao_yuanchandi"], []],
    ["tab_hide_shepin", ["pindao_luxury"], []],
    ["tab_hide_chaowan", ["pindao_chaowan"], []],
    ["tab_hide_shuangdan", [], ["双旦"]]
  ];
  var TAB_TEXT_EXACT = {
    tab_hide_guobu: "国补", tab_hide_fliggy: "飞猪", tab_hide_chuanda: "穿搭",
    tab_hide_jujia: "居家", tab_hide_meishi: "美食", tab_hide_shuma: "数码",
    tab_hide_xinpin: "新品", tab_hide_yundong: "运动", tab_hide_meizhuang: "美妆",
    tab_hide_huwai: "户外", tab_hide_muying: "母婴", tab_hide_qiche: "汽车",
    tab_hide_yuanchandi: "原产地", tab_hide_shepin: "奢品", tab_hide_chaowan: "潮玩"
  };
  function shouldHideTab(tab) {
    if (!tab || typeof tab !== "object") return false;
    var tid = String(tab.tabId || "").toLowerCase();
    var txt = String(tab.text || "").trim();
    if (tid === "subscribe" || tid === "recommend") return false;
    for (var i = 0; i < TAB_RULES.length; i++) {
      var rule = TAB_RULES[i];
      if (!CFG[rule[0]]) continue;
      if (rule[1].indexOf(tid) >= 0) return true;
      if (TAB_TEXT_EXACT[rule[0]] && txt === TAB_TEXT_EXACT[rule[0]]) return true;
      for (var j = 0; j < rule[2].length; j++) {
        if (txt.indexOf(rule[2][j]) >= 0) return true;
      }
    }
    return false;
  }
  function cleanCategoryTab(sec) {
    if (!sec || !sec.content || !sec.content.tabs || typeof sec.content.tabs !== "object") return false;
    var tabs = sec.content.tabs;
    var keys = Object.keys(tabs).sort(function (a, b) { return Number(a) - Number(b); });
    var kept = [], removed = false;
    keys.forEach(function (k) {
      if (shouldHideTab(tabs[k])) removed = true;
      else kept.push(tabs[k]);
    });
    if (!removed) return false;
    var next = {};
    kept.forEach(function (tb, i) { next[String(i)] = tb; });
    sec.content.tabs = next;
    return true;
  }

  // 搜索框热词清洗
  function cleanSearchBar(sec) {
    if (!sec || typeof sec !== "object") return false;
    var changed = false;
    if (sec.content && sec.content.searchText && typeof sec.content.searchText === "object") {
      var st = sec.content.searchText;
      for (var k in st) {
        var item = st[k];
        if (!item || typeof item !== "object") continue;
        if (typeof item.displayText === "string" && item.displayText) { item.displayText = ""; changed = true; }
        if (typeof item.searchText === "string" && item.searchText) { item.searchText = ""; changed = true; }
        if (typeof item.searchTextConfig === "string" && item.searchTextConfig.length > 2) {
          item.searchTextConfig = "{}"; changed = true;
        }
      }
    }
    (function walk(obj, depth) {
      if (!obj || depth > 7 || typeof obj !== "object") return;
      if (Array.isArray(obj)) {
        obj.forEach(function (el) { walk(el, depth + 1); });
        return;
      }
      for (var key in obj) {
        var lk = key.toLowerCase();
        if (lk === "displaytext" || lk === "defaultword" || lk === "placeholder" ||
            lk === "showtext" || lk === "hint" || lk === "shadeword" || lk === "tagtext") {
          if (typeof obj[key] === "string" && obj[key]) { obj[key] = ""; changed = true; }
        } else if (typeof obj[key] === "object") {
          walk(obj[key], depth + 1);
        }
      }
    })(sec, 0);
    return changed;
  }

  // 首页广告 section 判定全表（杏九同款名单）
  function isJunkSection(sec) {
    if (!sec || typeof sec !== "object") return false;
    var bc = String(sec.sectionBizCode || "").toLowerCase();
    if (bc === "categorytab" || bc === "dxsearchbar" || bc === "mainandsubseparator") return false;
    var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
    if (/wind_vane|rank_card|billboard|feedback_collection|item_common_ip_image|marketing_ip_card/.test(tpl)) return true;
    var feedsType = String(
      (sec.args && sec.args.utLogMapEdge && sec.args.utLogMapEdge.feedsType) || ""
    ).toUpperCase();
    if (feedsType === "MARKET_ACTIVITY") return true;
    if (/ad_|_ad|brand_banner|marketing_card|rank|billboard/.test(bc)) return true;
    if (CFG.hide_home_icon_bar && /icon_and_miniapp|kingkong|icon_slider/.test(bc)) return true;
    if (/recommend_gongge|gongge_uone|gongge|zhuhuichang|recommend_zhengshi|huichang|coupon|bottomfloat|poplayer|floatbar/.test(bc)) return true;
    var isGuess = bc.indexOf("home_") === 0 && bc.indexOf("guess") >= 0;
    var s = collectText(sec, isGuess ? 600 : 1200);
    if (s.indexOf("热销榜") >= 0 && s.indexOf("好评榜") >= 0) return true;
    if (s.indexOf("你可能喜欢：") >= 0 || s.indexOf("你可能喜欢:") >= 0) return true;
    if (isGuess) {
      return s.indexOf('"x_ad":"1"') >= 0 ||
        (s.indexOf("TMALL") >= 0 && s.indexOf("¥") < 0 && s.indexOf("￥") < 0 && s.indexOf("已售") < 0);
    }
    if (/已售|人付款|人收货/.test(s)) return false;
    if ((s.indexOf("淘宝直播") >= 0 && /淘宝秒杀|百亿补贴|直播有好价/.test(s)) ||
        s.indexOf("频道专享红包") >= 0 ||
        (s.indexOf("消费券") >= 0 && /去使用|立即使用|仅剩|待使用|叠加/.test(s)) ||
        (s.indexOf("立即使用") >= 0 && /¥|￥/.test(s)) ||
        s.indexOf("外卖红包") >= 0) return true;
    return false;
  }

  // 嵌套子卡 trim（杏九 Global 逻辑合并进主脚本；跳过底栏子树保淘字）
  var BLOCK_TITLES = [
    "神店榜", "TopPicks", "Top Picks", "淘金币", "飞猪旅行", "物流中心",
    "看短剧", "AI陪你逛", "Bonus", "短剧", "淘宝秒杀", "淘宝直播",
    "大牌补贴", "淘工厂", "芭芭农场"
  ];
  function titleOf(el) {
    try {
      if (el.smartContent && typeof el.smartContent.title === "string") return el.smartContent.title;
      if (typeof el.title === "string") return el.title;
      if (el["0"] && typeof el["0"].title === "string") return el["0"].title;
    } catch (e) {}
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
          walk(el, depth + 1);
        }
        return;
      }
      for (var k in o) {
        var lk = k.toLowerCase();
        if (lk === "bottombar" || lk === "tabbar" || lk === "navigationbar" || lk === "navbar") continue;
        walk(o[k], depth + 1);
      }
    })(root, 0);
    return removed;
  }

  function stripHomeSplash(node) {
    if (!node || typeof node !== "object") return false;
    var tvs = node.topViewSplashSection;
    if (!tvs || typeof tvs !== "object") return false;
    var changed = false;
    if (Array.isArray(tvs.sections) && tvs.sections.length) { tvs.sections = []; changed = true; }
    if (Array.isArray(tvs.sectionList) && tvs.sectionList.length) { tvs.sectionList = []; changed = true; }
    if (tvs.subSection && typeof tvs.subSection === "object" && Object.keys(tvs.subSection).length) {
      tvs.subSection = {}; changed = true;
    }
    return changed;
  }

  var POP_KEYS = ["popDatas", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"];
  var EXT_POP_KEYS = ["pop", "pops", "popData", "floatBar", "bottomBar", "couponFloat", "poplayer", "overlays"];

  // 首页清洗：base/delta 一致处理，删 section 不占位、不同步 structure
  function purifyHome(root) {
    if (!root || !root.data || typeof root.data !== "object") return false;
    var changed = false;
    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      for (var ck in conts) {
        var cobj = conts[ck];
        if (!cobj || typeof cobj !== "object") continue;
        ["base", "delta"].forEach(function (branch) {
          var b = cobj[branch];
          if (!b || typeof b !== "object") return;
          if (stripHomeSplash(b)) changed = true;
          if (Array.isArray(b.homePagePopDatas) && b.homePagePopDatas.length) {
            b.homePagePopDatas = []; changed = true;
          }
          POP_KEYS.forEach(function (pk) {
            if (b[pk]) { delete b[pk]; changed = true; }
          });
          if (b.ext && typeof b.ext === "object") {
            if (b.ext.hasCouponSectionBizCode) { delete b.ext.hasCouponSectionBizCode; changed = true; }
            for (var ek in b.ext) {
              if (/BackHomeExtPop$/.test(ek) && b.ext[ek] !== "false") {
                b.ext[ek] = "false"; changed = true;
              }
            }
          }
          if (!Array.isArray(b.sections)) return;
          var next = [];
          b.sections.forEach(function (sec) {
            var bc = String((sec && sec.sectionBizCode) || "").toLowerCase();
            if (bc === "categorytab") {
              if (cleanCategoryTab(sec)) changed = true;
              next.push(sec); return;
            }
            if (bc === "dxsearchbar" || bc.indexOf("searchbar") >= 0) {
              if (cleanSearchBar(sec)) changed = true;
              next.push(sec); return;
            }
            if (isJunkSection(sec)) { changed = true; return; }
            next.push(sec);
          });
          b.sections = next;
        });
        if (stripHomeSplash(cobj)) changed = true;
        if (cobj.ext && typeof cobj.ext === "object") {
          EXT_POP_KEYS.forEach(function (ek) {
            if (cobj.ext[ek]) { delete cobj.ext[ek]; changed = true; }
          });
        }
      }
    }
    if (stripHomeSplash(root.data)) changed = true;
    EXT_POP_KEYS.forEach(function (k) {
      if (root.data[k]) { delete root.data[k]; changed = true; }
    });
    if (trimNested(root) > 0) changed = true;
    return changed;
  }

  // awesome.recommend / relationrecommend：只清非首页容器，首页原样
  function clearNonHomeContainers(root) {
    if (!root || !root.data || !root.data.containers || typeof root.data.containers !== "object") return false;
    var changed = false;
    for (var ck in root.data.containers) {
      var lck = ck.toLowerCase();
      if (!/cart|orderlist|orderdetail|pay_success|collection|my_taobao|waitpay|order/.test(lck)) continue;
      var c = root.data.containers[ck];
      if (!c) continue;
      if (c.base) {
        c.base.sections = [];
        if (c.base.pageParams) c.base.pageParams.isLastPage = "y";
        changed = true;
      }
      if (c.delta) { c.delta.sections = []; changed = true; }
    }
    return changed;
  }
  function purifyRelationRecommend(root) {
    var changed = clearNonHomeContainers(root);
    if (root && root.data && root.data.containers && typeof root.data.containers === "object") {
      for (var ck in root.data.containers) {
        var c = root.data.containers[ck];
        if (!c) continue;
        ["base", "delta"].forEach(function (br) {
          if (c[br] && Array.isArray(c[br].sections)) {
            var before = c[br].sections.length;
            c[br].sections = c[br].sections.filter(function (sec) {
              var t = collectText(sec, 600);
              return t.indexOf("你可能喜欢：") < 0 && t.indexOf("你可能喜欢:") < 0;
            });
            if (c[br].sections.length !== before) changed = true;
          }
        });
      }
    }
    return changed;
  }

  function utf8Len(str) {
    try { return unescape(encodeURIComponent(str)).length; }
    catch (e) {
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
  }

  // SSE：单行 data 原位回写，trailer x-bin-length 重算，无改动不回写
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
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("data:") !== 0) continue;
        var jsonStr = lines[j].slice(5).trim();
        if (jsonStr.charAt(0) !== "{") continue;
        try {
          var obj = JSON.parse(jsonStr);
          if (handler(obj)) {
            lines[j] = "data: " + JSON.stringify(obj);
            anyChanged = true;
          }
        } catch (e) {}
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
  function isSSE(text) {
    return text.indexOf("id:") === 0 || text.indexOf("\nevent:") >= 0 || text.indexOf("\r\nevent:") >= 0;
  }
  function process(handler) {
    try {
      if (isSSE(rawBody)) {
        var out = handleSSE(rawBody, handler);
        if (out) { $done({ body: out }); return; }
      } else {
        var root = JSON.parse(rawBody);
        if (handler(root)) { $done({ body: JSON.stringify(root) }); return; }
      }
    } catch (e) {}
    $done({});
  }

  if (url.indexOf("mtop.taobao.wireless.home.awesome.recommend") >= 0) {
    process(clearNonHomeContainers);
    return;
  }
  if (url.indexOf("mtop.relationrecommend.newfacerecommend.recommend") >= 0) {
    process(purifyRelationRecommend);
    return;
  }
  if (url.indexOf("mtop.taobao.wireless.home.") >= 0 ||
      url.indexOf("newface.awesome") >= 0 || url.indexOf("newface.stream") >= 0) {
    process(purifyHome);
    return;
  }
  $done({});
})();
