// 千牛首页营销卡片清洗：只删含明确营销标记的数组项，其余原样放行
// 标记来自用户截图：必做/获流量/提转化 + 去设置/去投放/去使用/去诊断 + AI增长攻略横幅
const MARKERS = ["获流量", "提转化", "AI增长攻略", "营销助手", "去投放", "全站推广", "关键词推广"];
const PROTECT = ["消息", "订单", "待发货", "待付款", "退款", "客服"];

function isMarketingCard(item) {
  if (!item || typeof item !== "object") return false;
  const own = Object.values(item).filter((v) => typeof v === "string").join(" ");
  const s = own || JSON.stringify(item);
  if (!own) return false; // 纯容器不整删，靠递归进子项
  if (JSON.stringify(item).length > 4000) return false;
  if (PROTECT.some((p) => s.includes(p)) && !MARKERS.some((m) => s.includes(m))) return false;
  const hits = MARKERS.filter((m) => s.includes(m)).length;
  const hasCta = /去设置|去投放|去使用|去诊断/.test(s);
  const hasTag = /必做|获流量|提转化/.test(s);
  return hits >= 1 && (hasCta || hasTag);
}

function clean(node) {
  if (Array.isArray(node)) {
    const kept = node.filter((it) => !isMarketingCard(it));
    kept.forEach(clean);
    node.length = 0;
    node.push(...kept);
  } else if (node && typeof node === "object") {
    for (const k of Object.keys(node)) {
      if (!Array.isArray(node[k]) && isMarketingCard(node[k])) delete node[k];
      else clean(node[k]);
    }
  }
}

try {
  const url = $request.url || "";
  if (/message|order|login|trade|refund|wangwang|im\./i.test(url)) {
    $done({});
  } else {
    const body = $response.body || "";
    if (!MARKERS.some((m) => body.includes(m))) {
      $done({});
    } else {
      const obj = JSON.parse(body);
      clean(obj);
      $done({ body: JSON.stringify(obj) });
    }
  }
} catch (e) {
  $done({});
}
