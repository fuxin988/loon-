// 淘宝去广告 v4.0：只删首屏上方卡片 section，其余全保留（自写实现）
// 淘字/火箭修复：脚本只挂首屏接口（newface awesome/stream get/newget、awesome.get），
// refresh/update/recommend 的 delta/SSE 响应零接触，刷新与回顶状态机不被改写。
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

  // 只处理 containers.*.base/delta.sections 顶层数组。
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
        var next = b.sections.filter(function (sec) { return !isJunkSection(sec); });
        if (next.length && next.length !== b.sections.length) {
          b.sections = next;
          changed = true;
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
