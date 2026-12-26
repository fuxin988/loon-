// 酷安去广告清洗 v2.3（开屏修复：init广告策略清洗+api2覆盖；速度优化：无广告标记时零解析直通，不重序列化大响应体）
// 只清洗广告卡片/赞助字段，正常动态、配置、登录相关内容原样保留；异常放行。
(function () {
  var url = ($request && $request.url) || "";
  var body = $response && $response.body;
  if (!body) { $done({}); return; }
  // 快速直通：按接口查广告标记，没有就原样放行，避免大 JSON 解析+重写拖慢加载
  var marker = null;
  if (/\/v6\/main\/init/.test(url)) marker = /sponsorCard|splash|advert|adConfig|adStrategy|openAd|bootAd|"entityId":\s*(?:944|945)\b|酷品/i;
  else if (/\/v6\/main\/indexV8/.test(url)) marker = /sponsorCard|"entityId":\s*(?:8639|29349|33006|32557)\b|值得买|红包/;
  else if (/\/v6\/(?:main|page)\/dataList/.test(url)) marker = /sponsorCard|imageScaleCard|酷安热搜|精选配件/;
  if (marker && !marker.test(body)) { $done({}); return; }
  var obj;
  try { obj = JSON.parse(body); } catch (e) { $done({}); return; }
  if (!obj || typeof obj !== "object") { $done({}); return; }

  function isAdCard(e) {
    if (!e || typeof e !== "object") return false;
    if (e.entityTemplate === "sponsorCard") return true;
    return false;
  }
  function cleanEntities(arr) {
    if (!Array.isArray(arr)) return arr;
    return arr.filter(function (e) { return !isAdCard(e); }).map(function (e) {
      if (e && Array.isArray(e.entities)) e.entities = cleanEntities(e.entities);
      return e;
    });
  }

  function cleanAdFields(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { o.forEach(cleanAdFields); return; }
    Object.keys(o).forEach(function (k) {
      if (/splash|advert|openAd|bootAd|ad[_-]?(config|strategy|switch|enable|slot|placement)/i.test(k)) {
        o[k] = Array.isArray(o[k]) ? [] : (o[k] && typeof o[k] === "object" ? {} : 0);
      } else cleanAdFields(o[k]);
    });
  }
  try {
    if (/\/v6\/main\/init/.test(url)) {
      cleanAdFields(obj.data);
      if (Array.isArray(obj.data)) {
        obj.data = obj.data.filter(function (e) {
          // 6390 在当前版本是「首页」tab 配置（抓包实证），不能删
          return [944, 945].indexOf(e && e.entityId) === -1 && !isAdCard(e);
        });
        obj.data.forEach(function (e) {
          if (e && e.entityId === 20131 && Array.isArray(e.entities)) {
            e.entities = e.entities.filter(function (x) { return x && x.title !== "酷品"; });
          }
          if (e && Array.isArray(e.entities)) e.entities = cleanEntities(e.entities);
        });
      }
    } else if (/\/v6\/main\/indexV8/.test(url)) {
      if (Array.isArray(obj.data)) {
        obj.data = obj.data.filter(function (e) {
          if (!e || typeof e !== "object") return true;
          if (isAdCard(e)) return false;
          if ([8639, 29349, 33006, 32557].indexOf(e.entityId) !== -1) return false;
          if (e.entityType === "card" && /值得买|红包/.test(e.title || "")) return false;
          return true;
        });
        obj.data.forEach(function (e) {
          if (e && Array.isArray(e.entities)) e.entities = cleanEntities(e.entities);
        });
      }
    } else if (/\/v6\/(main|page)\/dataList/.test(url)) {
      if (Array.isArray(obj.data)) {
        obj.data = obj.data.filter(function (e) {
          if (!e || typeof e !== "object") return true;
          if (isAdCard(e)) return false;
          if (e.entityTemplate === "imageScaleCard") return false;
          if (e.title === "酷安热搜" || e.title === "精选配件") return false;
          return true;
        });
        obj.data.forEach(function (e) {
          if (e && Array.isArray(e.entities)) e.entities = cleanEntities(e.entities);
        });
      }
    } else if (/\/v6\/feed\/detail/.test(url)) {
      if (obj.data && typeof obj.data === "object") {
        ["hotReplyRows", "topReplyRows"].forEach(function (k) {
          if (Array.isArray(obj.data[k])) {
            obj.data[k] = obj.data[k].filter(function (x) { return x && x.id; });
          }
        });
        ["detailSponsorCard", "include_goods", "include_goods_ids"].forEach(function (k) {
          if (k in obj.data) obj.data[k] = [];
        });
      }
    } else if (/\/v6\/feed\/replyList/.test(url)) {
      if (Array.isArray(obj.data) && obj.data.length) {
        obj.data = obj.data.filter(function (x) { return x && x.id; });
      }
    } else {
      $done({}); return;
    }
  } catch (e) { $done({}); return; }
  $done({ body: JSON.stringify(obj) });
})();
