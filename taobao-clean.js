// 淘宝去广告 v3.4：只删显式广告 section，其余全保留（自写实现）
// 审计收窄（淘字变火箭、点火箭不刷新）：
// - 删除文本启发式、嵌套子卡递归、顶栏频道清洗、搜索热词清洗、悬空引用摘除
// - 删除 poplayer/bottomfloat/floatbar/coupon 等浮层类判定（皮肤可能挂浮层下发）
// - 只按 sectionBizCode 显式名单删首页上方卡片 section
// - 无删除时 $done({}) 原样放行，不回写响应
(function () {
  var url = ($request && $request.url) ? $request.url.toLowerCase() : "";
  if (typeof $response === "undefined" || !$response || !$response.body) { $done({}); return; }
  var rawBody = $response.body;

  // 显式广告 section 名单：金刚区 / 三卡宫格 / 活动会场楼层。
  // 只认 sectionBizCode 含以下 distinctive 标记，不看文本、不看模板、不递归。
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
  // ext、overlays、poplayer、bottomBar、皮肤、顶栏、搜索框、分页字段一律不碰。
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
        // 全删光守卫：删完为空则保留原样，防首页空白
        if (next.length && next.length !== b.sections.length) {
          b.sections = next;
          changed = true;
        }
      });
    }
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
    if (url.indexOf("mtop.taobao.wireless.home.") >= 0 ||
        url.indexOf("newface.awesome") >= 0 || url.indexOf("newface.stream") >= 0) {
      if (isSSE(rawBody)) {
        var out = handleSSE(rawBody, purifyHome);
        if (out) { $done({ body: out }); return; }
      } else {
        var root = JSON.parse(rawBody);
        if (purifyHome(root)) { $done({ body: JSON.stringify(root) }); return; }
      }
    }
  } catch (e) {}
  $done({});
})();
