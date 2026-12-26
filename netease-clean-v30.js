// netease-clean-v30.js v3.0 自写（不依赖可莉远程脚本）：只清洗 JSON 响应中的广告字段/推广块，
// 非 JSON（加密/二进制）原样直通不破坏播放；开关参数与插件 Argument 一致。
(() => {
  try {
    const url = ($request && $request.url) || "";
    if (!$response || typeof $response.body !== "string" || $response.body.length < 2) return $done({});
    const raw = $response.body;
    // 关键词预检：无广告/块/标签标记零解析直通
    if (!/ad|banner|promotion|block|tab|漫游|笔记|发现/i.test(raw)) return $done({});
    let obj; try { obj = JSON.parse(raw); } catch (_) { return $done({}); }
    if (!obj || typeof obj !== "object") return $done({});
    let arg = {};
    try { arg = typeof $argument === "object" && $argument ? $argument : JSON.parse($argument || "{}"); } catch (_) {}
    const on = (k) => arg[k] === true || arg[k] === "true" || arg[k] === 1;
    let mod = false;
    const AD_KEY = /^(ad|ads|adInfo|ad_info|adList|advert|advertisement|advertInfo|promotionInfo|adBanner|bannerAd|ocpc|adPosition|adResource)$/i;
    const isAdItem = (it) => it && typeof it === "object" && (it.isAd === true || it.isAd === 1 || it.adFlag === true || it.adFlag === 1 || it.adInfo || it.advertInfo);
    const walk = (o) => {
      if (!o || typeof o !== "object") return;
      if (Array.isArray(o)) {
        for (let i = o.length - 1; i >= 0; i--) { if (isAdItem(o[i])) { o.splice(i, 1); mod = true; } else walk(o[i]); }
        return;
      }
      for (const k of Object.keys(o)) {
        if (AD_KEY.test(k)) { delete o[k]; mod = true; } else walk(o[k]);
      }
    };
    // 首页块开关：按块标题/编码关键词删块（仅开关打开时）
    if (/homepage\/block\/page|link\/page\/rcmd/.test(url)) {
      const rules = [["PRGG", /问候|greeting/i], ["PRRK", /排行榜|toplist|ranking/i], ["PRDRD", /每日推荐|daily/i],
        ["PRSCVPT", /推荐歌单/i], ["PRST", /最近常听|recent/i], ["PRRR", /雷达|radar/i],
        ["HMPR", /音乐合伙人/i], ["PRMST", /推荐专属歌单/i], ["PRCN", /你的专属|专属歌单/i]];
      const active = rules.filter(([k]) => on(k));
      if (active.length) {
        const scan = (o) => {
          if (!o || typeof o !== "object") return;
          if (Array.isArray(o)) {
            for (let i = o.length - 1; i >= 0; i--) {
              const it = o[i];
              const label = it && typeof it === "object" ? String(it.title || it.name || it.blockCode || it.showType || "") : "";
              if (label && active.some(([, re]) => re.test(label))) { o.splice(i, 1); mod = true; } else scan(it);
            }
            return;
          }
          Object.values(o).forEach(scan);
        };
        scan(obj);
      }
    }
    // 底栏标签开关
    if (/link\/home\/framework\/tab/.test(url)) {
      const hide = [["MY", /漫游/], ["DT", /笔记/], ["FX", /发现/]].filter(([k]) => on(k));
      if (hide.length) {
        const scan = (o) => {
          if (!o || typeof o !== "object") return;
          if (Array.isArray(o)) {
            for (let i = o.length - 1; i >= 0; i--) {
              const it = o[i];
              const label = it && typeof it === "object" ? String(it.title || it.name || it.tabName || "") : "";
              if (label && hide.some(([, re]) => re.test(label))) { o.splice(i, 1); mod = true; } else scan(it);
            }
            return;
          }
          Object.values(o).forEach(scan);
        };
        scan(obj);
      }
    }
    walk(obj);
    return $done(mod ? { body: JSON.stringify(obj) } : {});
  } catch (_) { return $done({}); }
})();
