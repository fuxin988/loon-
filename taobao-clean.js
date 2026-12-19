// 淘宝去广告 v4.2：占位高度全字段清零，消除 v4.1 一大片留白（自写实现）
// v4.1 淘字恢复、广告不显示，但占位留白：template/layout 被整段保留，
// 且 h/aspectRatio/rows 等非 height 命名的数值未清，模板仍按原高度占屏。
// v4.2：template 只留 name/id、layout 只留 type/name/id，其余数值一律置 0，
// 尺寸类字符串置 "0"，sectionHeight/cardHeight 等高度别名显式置 0。
// 淘字/火箭确诊：A 只通道正常、B 只删卡不恢复——删 section 本身破坏回顶状态机
// （section 数量/顺序/引用被改，点火箭回顶后不恢复淘字、再点不刷新）。
// v4.1 改占位删法：广告 section 原位保留（数量、顺序、id、sectionBizCode、
// 模板/类型等结构字段全不动），只把内容值清空、高度置 0，状态机看到的
// 结构与未清洗时一致。脚本仍只挂首屏接口，refresh/update/recommend 零接触。
// SSE 按杏九同款：单行 data 原位回写，trailer x-bin-length 重算，无改动不回写。
(function () {
  var url = ($request && $request.url) ? $request.url.toLowerCase() : "";
  if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
  // 双保险：非首屏接口一律放行（pattern 已限定，此处防 pattern 被改宽）
  if (!/mtop\.taobao\.wireless\.home\.(newface\.(awesome|stream)\.(get|newget)|awesome\.get)\//.test(url)) {
    $done({}); return;
  }
  var rawBody = $response.body;

  // 显式广告 section 名单：金刚区 / 三卡宫格 / 活动会场楼层（v3.4 已验证能去掉卡片）
  var JUNK_BIZ = ["icon_and_miniapp", "kingkong", "icon_slider",
    "gongge", "zhuhuichang", "huichang"];
  function isJunkSection(sec) {
    if (!sec || typeof sec !== "object") return false;
    var bc = String(sec.sectionBizCode || "").toLowerCase();
    if (!bc) return false;
    for (var i = 0; i < JUNK_BIZ.length; i++) {
      if (bc.indexOf(JUNK_BIZ[i]) >= 0) return true;
    }
    return false;
  }

  // 占位清空：保留 section 本体与全部键，只清空内容值。
  // 结构/身份字段原样保留（id、bizCode、模板、类型、顺序等），
  // 客户端按 section 数量/下标/引用驱动的回顶状态机不受影响；
  // 其余值按原类型清空（数组→[]、对象→{}、字符串→""），
  // 高度类数值置 0，可见类布尔置 false，占位不占屏、不渲染卡片。
  // 只保留标量身份/顺序字段；template/layout 是对象，绝不整段保留
  // （里面常带 height/style，整段保留正是 v4.1 留白主因）
  var KEEP_KEYS = {
    id: 1, sectionId: 1, sectionBizCode: 1, bizCode: 1, key: 1,
    uniqueId: 1, instanceId: 1, floorId: 1, moduleId: 1,
    templateId: 1, templateName: 1, component: 1,
    type: 1, sectionType: 1, componentType: 1,
    position: 1, index: 1, order: 1, sort: 1, sortOrder: 1
  };
  // template/layout/style/frame 等布局对象内只留身份子字段，其余全清
  var LAYOUT_KEEP = { name: 1, id: 1, type: 1, version: 1 };
  function isLayoutKey(lk) {
    return /^(template|layout|style|frame|bounds|size|dimension|dimensions|rect|box|containerstyle|sectionstyle|cardstyle)$/.test(lk);
  }
  function emptyValue(key, val, depth) {
    var lk = String(key).toLowerCase();
    if (Array.isArray(val)) return [];
    if (val && typeof val === "object") {
      if (depth > 8) return {};
      var layoutObj = isLayoutKey(lk);
      var out = {};
      for (var k in val) {
        if (!Object.prototype.hasOwnProperty.call(val, k)) continue;
        if (layoutObj) {
          out[k] = LAYOUT_KEEP[String(k).toLowerCase()] ? val[k] : emptyValue(k, val[k], depth + 1);
        } else {
          out[k] = KEEP_KEYS[k] ? val[k] : emptyValue(k, val[k], depth + 1);
        }
      }
      return out;
    }
    if (typeof val === "string") {
      // 尺寸/比例类字符串置 "0"（置 "" 客户端可能回退默认高度）
      if (/height|margin|padding|width|size|ratio|aspect|top|bottom|left|right|gap|spacing|radius/.test(lk)) return "0";
      if (/^-?\d+(\.\d+)?\s*(px|rpx|pt|%|dp)?$/.test(val.trim())) return "0";
      if (/^\d+\s*[:x×]\s*\d+$/.test(val.trim())) return "0";
      if (lk === "display") return "none";
      if (lk === "visibility") return "hidden";
      return "";
    }
    if (typeof val === "number") {
      // 占位内一切数值置 0：h/aspectRatio/rows/span/flex/opacity 等全覆盖，
      // 身份/顺序数值已由 KEEP_KEYS 在上层保留，不会进到这里
      return 0;
    }
    if (typeof val === "boolean") {
      if (/hidden|hide|gone|invisible|collapsed/.test(lk)) return true;
      if (/visible|show|display|enable|render|expanded/.test(lk)) return false;
      return val;
    }
    return val;
  }
  // 高度别名全表：已有按原类型置 0，没有的补数值 0（未知字段客户端忽略，
  // 但若客户端读 sectionHeight 等字段给默认高度，补 0 正好压住）
  var HEIGHT_ALIASES = ["height", "sectionHeight", "cardHeight", "itemHeight",
    "cellHeight", "floorHeight", "moduleHeight", "containerHeight",
    "contentHeight", "bannerHeight", "imageHeight", "picHeight",
    "minHeight", "maxHeight", "viewHeight", "totalHeight", "h"];
  function placeholderSection(sec) {
    var changed = false;
    for (var k in sec) {
      if (!Object.prototype.hasOwnProperty.call(sec, k)) continue;
      if (KEEP_KEYS[k]) continue;
      var next = emptyValue(k, sec[k], 0);
      if (next !== sec[k]) { sec[k] = next; changed = true; }
    }
    for (var i = 0; i < HEIGHT_ALIASES.length; i++) {
      var hk = HEIGHT_ALIASES[i];
      if (typeof sec[hk] === "string") {
        if (sec[hk] !== "0") { sec[hk] = "0"; changed = true; }
      } else if (sec[hk] !== 0) { sec[hk] = 0; changed = true; }
    }
    if (sec.display !== "none") { sec.display = "none"; changed = true; }
    return changed;
  }

  // 只处理 containers.*.base/delta.sections 顶层数组，原位占位不删元素。
  // bottomBar、浮层、皮肤、顶栏、搜索框、分页字段一律不碰。
  function purifyHome(root) {
    if (!root || typeof root !== "object") return false;
    if (!root.data || typeof root.data !== "object") return false;
    var conts = root.data.containers;
    if (!conts || typeof conts !== "object") return false;
    var changed = false;
    for (var ck in conts) {
      var cobj = conts[ck];
      if (!cobj || typeof cobj !== "object") continue;
      ["base", "delta"].forEach(function (branch) {
        var b = cobj[branch];
        if (!b || typeof b !== "object" || !Array.isArray(b.sections)) return;
        for (var i = 0; i < b.sections.length; i++) {
          if (isJunkSection(b.sections[i]) && placeholderSection(b.sections[i])) {
            changed = true;
          }
        }
      });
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

  // SSE：逐块处理，单行 data 原位回写（杏九同款），不合并多行、不移动行序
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
      var changedBlock = false;
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("data:") !== 0) continue;
        var jsonStr = lines[j].slice(5).replace(/^ /, "").trim();
        if (jsonStr.charAt(0) !== "{") continue;
        try {
          var obj = JSON.parse(jsonStr);
          if (handler(obj)) {
            lines[j] = "data: " + JSON.stringify(obj);
            changedBlock = true;
          }
        } catch (e) {}
      }
      if (changedBlock) { blocks[i] = lines.join(sep); anyChanged = true; }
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
    if (isSSE(rawBody)) {
      var out = handleSSE(rawBody, purifyHome);
      if (out) { $done({ body: out }); return; }
    } else {
      var root = JSON.parse(rawBody);
      if (purifyHome(root)) { $done({ body: JSON.stringify(root) }); return; }
    }
  } catch (e) {}
  $done({});
})();
