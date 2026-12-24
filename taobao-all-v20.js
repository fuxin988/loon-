// 淘宝去广告合并版 v2.0（自写）
 // 抓包实证 2026-12-24 capture155：首页 newface.awesome.get 中
 // recommend_zhengshi_zhuhuichang_1111(campaign_card)=双旦红色横幅，
 // homePagePopDatas Page_Home@float_banner=底部消费券条，
 // topViewSplashSection awesome_splash_0=开屏营销段；
 // 我的页猜你喜欢走 relationrecommend recommend_my_taobao 容器，
 // 领券中心/猜你喜欢/社区广场标题在 mclaren/volvo 我的页结构（v1.2真机证实）。
 // 首页活动卡不删 section：原位换成分隔条 section（保 index/数量/结构，
 // 不破坏淘字火箭回顶状态机），不动 categoryTab/搜索框/图标行/商品流/
 // 底栏/分页/refresh。
// 目标：去掉我的页 芭芭农场/领淘金币/红包签到/试用领取/游戏中心 图标行、
//       领券中心、猜你喜欢/社区广场。
// 接口证据（成熟实现 xingjiu29/Taobao 逐行核对，2026-12-19）：
//   我的页走 mtop.taobao.reborn.mclaren(.async/.stream/.pageback.stream)、
//   mtop.taobao.mclaren.menue(.get/.general.view)、mtop.taobao.volvo.mytaobao；
//   响应结构 data.hierarchy（模块名数组）+ data.hierarchyData（模块字典）
//   + data.pagebackContext.components + data.global + data.data（另一形态）；
//   猜你喜欢另有 awesome.recommend 的 my_taobao 容器与
//   relationrecommend 的 recommend_my_taobao 容器。
// 手法：混排接口只删目标模块并同步 hierarchy 引用；保命：含我的订单/
//   待付款/待收货、快递+收藏+足迹的模块永不删；解析失败原样放行；
//   无改动 $done({})。不碰登录/支付/订单接口，不碰首页底栏（淘字状态机）。
(function () {
  var url = ($request && $request.url) ? $request.url.toLowerCase() : "";
  // 请求阶段：猜你喜欢推荐流 my_taobao 容器直接回空（杏九同法，自写实现）
  if (typeof $response === "undefined" || !$response) {
    if (url.indexOf("mtop.relationrecommend.newfacerecommend.recommend") >= 0) {
      var reqBody = ($request && typeof $request.body === "string") ? $request.body : "";
      var decoded = reqBody;
      try { if (decoded.indexOf("%") >= 0) decoded = decodeURIComponent(decoded); } catch (e) {}
      var m = decoded.match(/recommend_my_taobao[a-z0-9_]*/gi);
      if (m && m.length > 0) {
        var containers = {};
        m.forEach(function (cid) {
          containers[cid] = { base: { sections: [], pageParams: { isLastPage: "y" } } };
        });
        $done({ response: { status: 200,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
          body: JSON.stringify({ api: "mtop.relationrecommend.newfacerecommend.recommend",
            data: { containers: containers }, ret: ["SUCCESS::调用成功"], v: "1.0" }) } });
        return;
      }
    }
    $done({}); return;
  }
  if (!$response.body) { $done({}); return; }
  var rawBody = $response.body;

  var ARG_KEYS = ["hide_mine_icons", "hide_mine_coupon", "hide_mine_guess", "hide_home_campaign"];
  function toBool(v) {
    if (v === undefined || v === null || v === "") return true;
    if (typeof v === "boolean") return v;
    var s = String(v).toLowerCase().trim();
    return s === "true" || s === "1" || s === "yes" || s === "on";
  }
  var CFG = {};
  ARG_KEYS.forEach(function (k) { CFG[k] = (k !== "hide_mine_icons"); });
  try {
    if (typeof $argument !== "undefined" && $argument !== null) {
      if (Array.isArray($argument)) {
        ARG_KEYS.forEach(function (k, i) { if (i < $argument.length) CFG[k] = toBool($argument[i]); });
      } else if (typeof $argument === "object") {
        ARG_KEYS.forEach(function (k) { if (k in $argument) CFG[k] = toBool($argument[k]); });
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
        for (var i = 0; i < Math.min(obj.length, 12); i++) {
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

  // 模块名判定：gameepoch/gamemodule=游戏中心行，couponcard=领券中心，
  // recommend/guessyoulike/community=猜你喜欢/社区广场（成熟实现同款名单）
  function blockedModuleName(name) {
    if (!name) return false;
    var ln = String(name).toLowerCase();
    if (CFG.hide_mine_icons && (ln.indexOf("gameepoch") >= 0 || ln === "gamemodule")) return true;
    if (CFG.hide_mine_coupon && ln.indexOf("couponcard") >= 0) return true;
    if (CFG.hide_mine_guess && (ln.indexOf("recommend") >= 0 || ln.indexOf("guessyoulike") >= 0 || ln.indexOf("community") >= 0)) return true;
    if (ln.indexOf("basementtip") >= 0) return true;
    return false;
  }

  // 文本判定：用户截图逐项 + 成熟实现同款词
  function blockedText(txt) {
    if (CFG.hide_mine_icons &&
        (txt.indexOf("芭芭农场") >= 0 || txt.indexOf("游戏中心") >= 0 ||
         txt.indexOf("试用领取") >= 0 || txt.indexOf("天天领现金") >= 0 ||
         txt.indexOf("成就中心") >= 0)) return true;
    // 领淘金币/红包签到与上行同属一个图标行模块，单独出现也删；
    // 但要求与图标行其他词共现，避免误伤含淘金币的正常资产模块
    if (CFG.hide_mine_icons &&
        (txt.indexOf("领淘金币") >= 0 || txt.indexOf("红包签到") >= 0) &&
        (txt.indexOf("芭芭农场") >= 0 || txt.indexOf("游戏中心") >= 0 ||
         txt.indexOf("试用领取") >= 0)) return true;
    if (CFG.hide_mine_coupon &&
        (txt.indexOf("领券中心") >= 0 || txt.indexOf("店铺优惠券") >= 0 ||
         txt.indexOf("百亿补贴红包") >= 0 || txt.indexOf("去领取") >= 0 || txt.indexOf("消费券待使用") >= 0)) return true;
    if (CFG.hide_mine_guess &&
        (txt.indexOf("猜你喜欢") >= 0 || txt.indexOf("社区广场") >= 0)) return true;
    return false;
  }

  function isProtected(txt) {
    if (txt.indexOf("我的订单") >= 0 || txt.indexOf("待付款") >= 0 || txt.indexOf("待收货") >= 0) return true;
    if (txt.indexOf("快递") >= 0 && txt.indexOf("收藏") >= 0 && txt.indexOf("足迹") >= 0) return true;
    return false;
  }

  // 同步 hierarchy.structure 里对已删模块的引用
  function stripRefs(node, removed) {
    if (Array.isArray(node)) {
      var out = [];
      node.forEach(function (el) {
        if (typeof el === "string" && removed[el]) return;
        out.push(stripRefs(el, removed));
      });
      return out;
    }
    if (node && typeof node === "object") {
      var res = {};
      for (var k in node) {
        if (removed[k]) continue;
        res[k] = stripRefs(node[k], removed);
      }
      return res;
    }
    return node;
  }

  // 图标行/红包提示行藏在 header/benefit 模块 fields 的 guideBars/bottomGuide
  // 里。v1.2 学杏九把数组清空为 []，真机证实资产卡下方仍留白占位：
  // 客户端按 guide 键存在/同级高度与显隐字段预留容器高度，空数组不塌。
  // v1.3 整删 guide/notice 键 + 同级 guide/notice 配置键（高度/显隐/开关），
  // 并删掉含 guide 的对象里及模块/fields/style 浅层的 height 字段，
  // 让客户端按剩余内容（资产数字行）自适应高度。
  function isGuideKey(lk) {
    return lk === "guidebars" || lk === "topguide" || lk === "bottomguide" ||
      lk === "guidebar" || lk === "noticebar" || lk === "noticebars";
  }
  function stripGuideBars(node, depth) {
    if (!node || depth > 6 || typeof node !== "object") return false;
    var changed = false;
    if (Array.isArray(node)) {
      node.forEach(function (el) { if (stripGuideBars(el, depth + 1)) changed = true; });
      return changed;
    }
    var hadGuide = false;
    Object.keys(node).forEach(function (k) {
      var lk = k.toLowerCase();
      if (isGuideKey(lk)) {
        delete node[k]; changed = true; hadGuide = true;
      } else if (lk.indexOf("guide") >= 0 || lk.indexOf("notice") >= 0) {
        // 同级配置：guideBarHeight/showGuideBar/hasBottomGuide/noticeConfig 等
        delete node[k]; changed = true; hadGuide = true;
      } else if (typeof node[k] === "object") {
        if (stripGuideBars(node[k], depth + 1)) changed = true;
      }
    });
    if (hadGuide) {
      Object.keys(node).forEach(function (k) {
        if (k.toLowerCase().indexOf("height") >= 0) { delete node[k]; changed = true; }
      });
    }
    return changed;
  }
  // guide 已删时，模块/fields/style 浅层 height 是含提示行的整卡预留高度，
  // 一并删掉走自适应；只删浅层，不动资产数字等子项自身尺寸
  function stripShallowHeight(mod) {
    var changed = false;
    [mod, mod && mod.fields, mod && mod.style, mod && mod.fields && mod.fields.style]
      .forEach(function (o) {
        if (!o || typeof o !== "object" || Array.isArray(o)) return;
        Object.keys(o).forEach(function (k) {
          if (k.toLowerCase().indexOf("height") >= 0) { delete o[k]; changed = true; }
        });
      });
    return changed;
  }
  function cleanHeaderBenefit(mod) {
    if (!mod || typeof mod !== "object") return false;
    var changed = stripGuideBars(mod, 0);
    if (changed && stripShallowHeight(mod)) changed = true;
    return changed;
  }

  function cleanMine(root) {
    if (!root || !root.data || typeof root.data !== "object") return false;
    var d = root.data, changed = false, removed = {};

    if (d.pagebackContext && Array.isArray(d.pagebackContext.components)) {
      var before = d.pagebackContext.components.length;
      d.pagebackContext.components = d.pagebackContext.components.filter(function (c) {
        return !blockedModuleName(c);
      });
      if (d.pagebackContext.components.length !== before) changed = true;
    }

    if (Array.isArray(d.hierarchy)) {
      var nextH = [];
      d.hierarchy.forEach(function (group) {
        if (Array.isArray(group)) {
          var kept = group.filter(function (m) {
            var mn = typeof m === "string" ? m : ((m && (m.moduleName || m.name)) || "");
            if (blockedModuleName(mn)) { removed[mn] = true; return false; }
            return true;
          });
          if (kept.length !== group.length) changed = true;
          if (kept.length > 0) nextH.push(kept);
        } else {
          var mn2 = typeof group === "string" ? group : ((group && (group.moduleName || group.name)) || "");
          if (blockedModuleName(mn2)) { removed[mn2] = true; changed = true; }
          else nextH.push(group);
        }
      });
      if (nextH.length !== d.hierarchy.length) changed = true;
      d.hierarchy = nextH;
    }

    if (d.hierarchyData && typeof d.hierarchyData === "object") {
      var hd = d.hierarchyData;
      Object.keys(hd).forEach(function (k) {
        var lk = k.toLowerCase();
        if (blockedModuleName(k)) { delete hd[k]; removed[k] = true; changed = true; return; }
        if ((lk === "headermodule" || lk.indexOf("benefitmodule") >= 0) && hd[k]) {
          if (CFG.hide_mine_icons && cleanHeaderBenefit(hd[k])) changed = true;
          return;
        }
        var txt = collectText(hd[k], 900);
        if (isProtected(txt)) return;
        if (blockedText(txt)) { delete hd[k]; removed[k] = true; changed = true; }
      });
      if (hd.basementTip && hd.basementTip.fields && hd.basementTip.fields.nativeBasementData &&
          Array.isArray(hd.basementTip.fields.nativeBasementData.dataList) &&
          hd.basementTip.fields.nativeBasementData.dataList.length > 0) {
        hd.basementTip.fields.nativeBasementData.dataList = [];
        changed = true;
      }
    }

    if (d.global && typeof d.global === "object") {
      ["secScreen", "secondFloor", "basement", "basementConfig"].forEach(function (k) {
        if (d.global[k]) { delete d.global[k]; changed = true; }
      });
      if (CFG.hide_mine_guess && d.global.recommend) { delete d.global.recommend; changed = true; }
    }

    if (d.data && typeof d.data === "object" && !Array.isArray(d.data)) {
      Object.keys(d.data).forEach(function (k) {
        var lk = k.toLowerCase();
        if (lk.indexOf("benefit") >= 0 || lk === "headermodule") {
          if (CFG.hide_mine_icons && cleanHeaderBenefit(d.data[k])) changed = true;
          return;
        }
        if (lk.indexOf("order") >= 0 || lk.indexOf("header") >= 0 ||
            lk.indexOf("user") >= 0 || lk.indexOf("tool") >= 0) return;
        if (blockedModuleName(k)) { delete d.data[k]; removed[k] = true; changed = true; return; }
        var txt = collectText(d.data[k], 700);
        if (isProtected(txt)) return;
        if (blockedText(txt)) { delete d.data[k]; removed[k] = true; changed = true; }
      });
    }

    if (changed && Object.keys(removed).length > 0 && d.hierarchy) {
      if (Array.isArray(d.hierarchy)) {
        d.hierarchy = d.hierarchy.map(function (group) {
          if (!Array.isArray(group)) return group;
          return group.filter(function (m) {
            var mn = typeof m === "string" ? m : ((m && (m.moduleName || m.name)) || "");
            return !removed[mn];
          });
        }).filter(function (g) { return !Array.isArray(g) || g.length > 0; });
      } else if (d.hierarchy.structure) {
        d.hierarchy.structure = stripRefs(d.hierarchy.structure, removed);
      }
    }
    return changed;
  }

  // 猜你喜欢推荐容器：只清 my_taobao 容器，首页容器不动（保淘字/首页）
  function cleanRecommend(root) {
    if (!CFG.hide_mine_guess) return false;
    if (!root || !root.data || !root.data.containers) return false;
    var changed = false;
    Object.keys(root.data.containers).forEach(function (ck) {
      if (ck.toLowerCase().indexOf("my_taobao") < 0) return;
      var c = root.data.containers[ck];
      if (!c) return;
      ["base", "delta"].forEach(function (br) {
        if (c[br] && Array.isArray(c[br].sections) && c[br].sections.length > 0) {
          c[br].sections = [];
          changed = true;
        }
      });
      if (c.base && c.base.pageParams && c.base.pageParams.isLastPage !== "y") {
        c.base.pageParams.isLastPage = "y";
        changed = true;
      }
    });
    return changed;
  }


  // 首页：活动卡原位换分隔条 + 清底部券条弹窗 + 清开屏段
  function isCampaignSection(sec) {
    if (!sec || typeof sec !== "object") return false;
    var bc = String(sec.sectionBizCode || "").toLowerCase();
    var tpl = String((sec.template && sec.template.name) || "").toLowerCase();
    if (bc.indexOf("zhuhuichang") >= 0) return true;
    if (tpl.indexOf("campaign_card") >= 0) return true;
    return false;
  }
  function toSeparator(sec) {
    var idx = sec.index;
    sec.sectionBizCode = "mainAndSubSeparator";
    sec.template = { name: "recommend_newface_main_sub_separator", provider: "", url: "", version: "1" };
    sec.item = {}; sec.itemListMap = {}; sec.subSection = {};
    sec.content = {}; sec.bizData = {}; sec.categoryData = {}; sec.edgeContent = {};
    sec.args = {}; sec.ext = {}; sec.exposureParam = { args: {} };
    sec.valid = "true"; sec.invalidType = "error"; sec.detal = "false";
    sec.secondLoad = "false"; sec.slimSection = "false";
    sec.style = { styleData: {}, template: {} }; sec.track = {};
    sec.updateGroup = "false"; sec.updateRule = "false";
    if (typeof idx !== "undefined") sec.index = idx;
  }
  function cleanHome(root) {
    if (!CFG.hide_home_campaign) return false;
    if (!root || !root.data || typeof root.data !== "object") return false;
    var changed = false;
    var conts = root.data.containers;
    if (conts && typeof conts === "object") {
      Object.keys(conts).forEach(function (ck) {
        var c = conts[ck];
        if (!c || typeof c !== "object") return;
        ["base", "delta"].forEach(function (br) {
          var b = c[br];
          if (!b || typeof b !== "object") return;
          if (Array.isArray(b.homePagePopDatas) && b.homePagePopDatas.length) {
            b.homePagePopDatas = []; changed = true;
          }
          if (b.topViewSplashSection && Array.isArray(b.topViewSplashSection.sections) &&
              b.topViewSplashSection.sections.length) {
            b.topViewSplashSection.sections = []; changed = true;
          }
          if (b.ext && typeof b.ext === "object") {
            ["updateMarketingSplash", "updateCommercialSplash", "updateLauncherSplash",
             "updateHomeSplash", "enableGeneralSplash"].forEach(function (k) {
              if (b.ext[k] === "true") { b.ext[k] = "false"; changed = true; }
            });
            if (typeof b.ext.taskList === "string" && b.ext.taskList.indexOf("zhuhuichang") >= 0) {
              try {
                var tasks = JSON.parse(b.ext.taskList).filter(function (t) {
                  return String((t && t.sectionBizCode) || "").indexOf("zhuhuichang") < 0;
                });
                b.ext.taskList = JSON.stringify(tasks); changed = true;
              } catch (e) {}
            }
          }
          if (Array.isArray(b.sections)) {
            b.sections.forEach(function (sec) {
              if (isCampaignSection(sec)) { toSeparator(sec); changed = true; }
            });
          }
        });
      });
    }
    return changed;
  }
  // 开屏视频：只清开屏类，逛逛/内容视频放行（抓包实证 cloudvideo 含 guangguang）
  function cleanCloudVideo(root) {
    if (!root || !root.data || typeof root.data !== "object") return false;
    var d = root.data;
    var biz = String(d.bizLine || "") + " " + String(d.bizCode || "");
    if (/guangguang|content_video|daren/.test(biz)) return false;
    var changed = false;
    if (d.duration !== "0") { d.duration = "0"; changed = true; }
    if (!Array.isArray(d.resources) || d.resources.length) { d.resources = []; changed = true; }
    if (!Array.isArray(d.caches) || d.caches.length) { d.caches = []; changed = true; }
    if (d.respTimeInMs !== "3818332800000") { d.respTimeInMs = "3818332800000"; changed = true; }
    return changed;
  }

  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c < 0xdc00) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  function handleSSE(body, handler) {
    var sep = body.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
    var blockSep = sep + sep;
    var blocks = body.split(blockSep);
    var any = false, trailerIdx = -1;
    for (var i = 0; i < blocks.length; i++) {
      var blk = blocks[i];
      if (!blk) continue;
      if (blk.indexOf("event: trailer") >= 0 || blk.indexOf("event:trailer") >= 0) { trailerIdx = i; continue; }
      var lines = blk.split(sep);
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("data:") === 0) {
          var js = lines[j].slice(5).trim();
          if (js.charAt(0) === "{") {
            try {
              var obj = JSON.parse(js);
              if (handler(obj)) { lines[j] = "data: " + JSON.stringify(obj); any = true; }
            } catch (e) {}
          }
        }
      }
      blocks[i] = lines.join(sep);
    }
    if (!any) return null;
    if (trailerIdx >= 0) {
      var before = blocks.slice(0, trailerIdx).join(blockSep) + blockSep;
      var tLines = blocks[trailerIdx].split(sep);
      for (var t = 0; t < tLines.length; t++) {
        if (tLines[t].indexOf("data:") === 0) {
          try {
            var tObj = JSON.parse(tLines[t].slice(5).trim());
            if (tObj && typeof tObj["x-bin-length"] !== "undefined") {
              tObj["x-bin-length"] = String(utf8Len(before));
              tLines[t] = "data: " + JSON.stringify(tObj);
            }
          } catch (e) {}
        }
      }
      blocks[trailerIdx] = tLines.join(sep);
    }
    return blocks.join(blockSep);
  }

  function run(handler) {
    if (rawBody.indexOf("id:") === 0 || rawBody.indexOf("\nevent:") >= 0 || rawBody.indexOf("\r\nevent:") >= 0) {
      var out = handleSSE(rawBody, handler);
      if (out) { $done({ body: out }); return; }
    } else {
      try {
        var root = JSON.parse(rawBody);
        if (handler(root)) { $done({ body: JSON.stringify(root) }); return; }
      } catch (e) {}
    }
    $done({});
  }

  if (url.indexOf("mtop.taobao.reborn.mclaren") >= 0 ||
      url.indexOf("mtop.taobao.mclaren.menue") >= 0 ||
      url.indexOf("mtop.taobao.volvo.mytaobao") >= 0) {
    run(cleanMine);
    return;
  }
  if (url.indexOf("mtop.taobao.cloudvideo.video.query") >= 0) {
    run(cleanCloudVideo);
    return;
  }
  if (url.indexOf("mtop.taobao.wireless.home.newface") >= 0 ||
      url.indexOf("newface.awesome") >= 0 || url.indexOf("newface.stream") >= 0) {
    run(cleanHome);
    return;
  }
  if (url.indexOf("mtop.taobao.wireless.home.awesome.recommend") >= 0 ||
      url.indexOf("mtop.relationrecommend.newfacerecommend.recommend") >= 0) {
    run(cleanRecommend);
    return;
  }
  $done({});
})();
