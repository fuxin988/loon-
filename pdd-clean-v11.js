// pdd-clean-v11.js v1.1（规则层收窄，清洗逻辑不变） — 拼多多去广告（自写，接口依据 Hey PDDPure v15/v19 开源实现逐行对照，适配 8.36.0）
// 优化点：商品流无显式广告角标时不解析大响应直接放行；固定默认配置不读持久化；只处理必要接口
(() => {
  const url = ($request && $request.url) || "";
  // 请求阶段本地秒回：全屏弹窗层、首页悬浮领券条、多多视频红点
  if (typeof $response === "undefined") {
    const LOCAL = [
      [/\/api\/growth\/nagato\/app\/index\/gather(?:\?|$)/, '{"newer_index_banner":{"valid_data":false},"push_banner":{"valid_data":false}}'],
      [/\/api\/light\/live_tab\/query\/live_red_dot(?:\?|$)/, '{"success":true,"error_code":1000000,"result":{"red_dot_result_list":[]}}'],
      [/\/api\/(?:aquarius|flow)\/hungary\/(?:window\/)?global\//, '{"result":{"list":[]},"list":[]}']
    ];
    for (const [re, b] of LOCAL) {
      if (re.test(url)) return $done({ response: { status: 200, headers: { "Content-Type": "application/json" }, body: b } });
    }
    return $done({});
  }
  if (!$response || typeof $response.body !== "string" || $response.body.length < 2) return $done({});
  const raw = $response.body;

  // 首页商品流：绝大多数页无显式广告角标，字符串预检后原样直通，不解析不重写（加载慢主因优化）
  if (url.includes("/api/alexa/cells/hub/")) {
    if (!raw.includes('"need_ad_logo":true')) return $done({});
  }
  // 商品页：无目标字段直接放行
  if (url.includes("/api/oak/integration/render") && !/"(?:bottom_section_list|bottom_section|float_info)"/.test(raw)) return $done({});

  const BI_RE = /"(?:\\.|[^"\\])*"|(-?\d{16,})(?!\s*[.eE\d])/g;
  const parseSafe = (s) => JSON.parse(s.replace(BI_RE, (m, n) => (n ? `"__BI_${n}__"` : m)));
  const stringifySafe = (o) => JSON.stringify(o).replace(/"__BI_(-?\d{16,})__"/g, "$1");
  const linkPage = (l) => String(l || "").split("?")[0].split("#")[0].replace(/^\/+/, "");

  try {
    const obj = parseSafe(raw);
    if (!obj || typeof obj !== "object") return $done({});
    let mod = false;

    if (url.includes("/api/alexa/homepage/hub")) {
      const res = obj.result || obj;
      if (res && typeof res === "object") {
        // 底栏：留首页/分类/聊天/个人中心，去多多视频/买菜/领券等，去换皮动图角标
        const keep = new Set(["index.html", "classification.html", "chat_list.html", "personal.html"]);
        for (const k of ["bottom_tabs", "buffer_bottom_tabs"]) {
          if (Array.isArray(res[k])) {
            const next = res[k].filter((t) => t && keep.has(linkPage(t.link))).map((t) => {
              const c = Object.assign({}, t);
              c.gif_image = ""; c.gif_image_selected = "";
              delete c.badge; delete c.red_spot; delete c.corner_flag;
              return c;
            });
            if (next.length >= 2) { res[k] = next; mod = true; }
          }
        }
        for (const k of ["bottom_skin", "selected_bottom_skin", "top_skin", "icon_set_skin", "home_screen_skin"]) {
          if (k in res) { delete res[k]; mod = true; }
        }
        res.is_default_skin = true;
        // 顶部分类栏只去大促图片图标，保留纯文字分类
        if (Array.isArray(res.all_top_opts)) {
          for (const it of res.all_top_opts) {
            if (it && ("image" in it || "selected_image" in it)) {
              delete it.image; delete it.selected_image; delete it.width; delete it.height; mod = true;
            }
          }
        }
        // 会场入口金刚区 + 活动横卡/专区
        for (const k of ["icon_set", "slide_icon_set", "icon_fold_zone",
          "recommend_fresh_info", "recommend_fresh_info_lite", "irregular_banner", "irregular_banner_dy",
          "new_user_zone", "new_user_zone_dy", "new_user_zone_v2",
          "old_user_zone", "old_user_zone_dy", "old_user_zone_v2",
          "ad_module", "timeline",
          "billion_subsidy_entrance", "billion_subsidy_entrance_dy", "billion_subsidy_entrance_lite"]) {
          if (k in res) { delete res[k]; mod = true; }
        }
        res.carousel_banner_visible = false;
        if (res.timeline_visible) { res.timeline_visible = false; mod = true; }
        if (res.dy_module && typeof res.dy_module === "object") {
          for (const dk of Object.keys(res.dy_module)) { delete res.dy_module[dk]; mod = true; }
        }
        if (Array.isArray(res.module_order)) {
          const drop = new Set(["irregular_banner_dy", "irregular_banner", "new_user_zone", "new_user_zone_dy",
            "new_user_zone_v2", "old_user_zone", "old_user_zone_dy", "old_user_zone_v2", "ad_module",
            "jiyun_entrance", "community_goods", "timeline", "recommend_fresh_info",
            "recommend_fresh_info_lite", "fresh_info", "maicai_entrance", "icon_set", "slide_icon_set",
            "icon_fold_zone", "billion_subsidy_entrance", "billion_subsidy_entrance_dy", "billion_subsidy_entrance_lite"]);
          const before = res.module_order.length;
          res.module_order = res.module_order.filter((m) => {
            if (!m || !m.module_name) return false;
            const mn = String(m.module_name);
            return !drop.has(mn) && !mn.includes("fresh_info") && !mn.includes("maicai") && !mn.includes("billion_subsidy");
          });
          if (res.module_order.length !== before) mod = true;
        }
        if (res.search_bar_hot_query && typeof res.search_bar_hot_query === "object") {
          res.search_bar_hot_query.hotqs = [];
          res.search_bar_hot_query.items = [];
          delete res.search_bar_hot_query.shade;
          res.search_bar_hot_query.title = "搜索商品";
          mod = true;
        }
      }
    } else if (url.includes("/api/alexa/cells/hub/")) {
      // 仅含显式广告角标时才进这里：删广告卡，正常商品全留（勿按 item.data.ad 删，会误杀正常商品）
      if (obj.data && Array.isArray(obj.data.goods_list)) {
        const before = obj.data.goods_list.length;
        obj.data.goods_list = obj.data.goods_list.filter((it) => {
          if (!it) return false;
          const d = it.data || {};
          if (it.need_ad_logo === true || d.need_ad_logo === true) return false;
          if (it.type !== undefined && it.type !== 0 && !d.goods_id) return false;
          return true;
        });
        if (obj.data.goods_list.length !== before) mod = true;
      }
    } else if (url.includes("/api/philo/personal/hub")) {
      for (const k of ["monthly_card_entrance", "activity_section", "floating_window",
        "marketing_banner_vo", "irregular_banner", "new_user_zone", "recommend_header", "personal_banner"]) {
        if (k in obj) { delete obj[k]; mod = true; }
        if (obj.result && k in obj.result) { delete obj.result[k]; mod = true; }
      }
      const t = obj.result || obj;
      if (t.icon_set && Array.isArray(t.icon_set.top_personal_icons)) {
        const junk = /(果园|牧场|视频|消消乐|短剧|火车票|买菜|抽奖|领现金|省钱月卡|大转盘|免单)/;
        t.icon_set.top_personal_icons = t.icon_set.top_personal_icons
          .filter((ic) => ic && !junk.test(String(ic.title || ic.name || "")))
          .map((ic) => { const c = Object.assign({}, ic); delete c.red_spot; delete c.corner_flag; delete c.sub_title; delete c.badge; return c; });
        mod = true;
      }
      if (t.order_section && typeof t.order_section === "object") {
        for (const k of ["banner", "order_banner", "promotion_banner", "marketing_tip", "foot_banner"]) {
          if (k in t.order_section) { delete t.order_section[k]; mod = true; }
        }
      }
    } else if (url.includes("/api/oak/integration/render")) {
      if ("bottom_section_list" in obj) { delete obj.bottom_section_list; mod = true; }
      if (obj.ui && typeof obj.ui === "object") {
        if ("bottom_section" in obj.ui) { delete obj.ui.bottom_section; mod = true; }
        if (obj.ui.live_section && "float_info" in obj.ui.live_section) { delete obj.ui.live_section.float_info; mod = true; }
      }
    }
    return $done(mod ? { body: stringifySafe(obj) } : {});
  } catch (_) {
    return $done({});
  }
})();
