// 千牛首页营销卡片清洗 v2：全 mtop 接口内容特征清洗（v1 只匹配含 qianniu/seller 等词的接口名，营销接口名不含这些词就挂不上）
// 只删含明确营销标记的卡片；无标记零解析直通；消息/订单/登录/退款接口永不碰
const MARKERS = ["获流量", "提转化", "AI增长攻略", "营销助手", "去投放", "全站推广", "关键词推广", "年末冲刺"];
const PROTECT_URL = /message|order|login|trade|refund|wangwang|im\.|chat|number\.get/i;

function isMarketingCard(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const strs = Object.values(item).filter((v) => typeof v === "string" && v.length <= 300 && !v.startsWith("{") && !v.startsWith("["));
  const own = strs.join(" ");
  if (!own) return false;
  if (JSON.stringify(item).length > 6000) return false;
  const hits = MARKERS.filter((m) => own.includes(m)).length;
  const hasCta = /去设置|去投放|去使用|去诊断/.test(own);
  const hasTag = /必做|获流量|提转化/.test(own);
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
      const v = node[k];
      if (typeof v === "string" && MARKERS.some((m) => v.includes(m)) && (v.startsWith("{") || v.startsWith("["))) {
        try { const inner = JSON.parse(v); clean(inner); node[k] = JSON.stringify(inner); continue; } catch (e) {}
      }
      if (!Array.isArray(v) && isMarketingCard(v)) delete node[k];
      else clean(v);
    }
  }
}

try {
  const url = $request.url || "";
  const body = $response.body || "";
  if (PROTECT_URL.test(url) || !MARKERS.some((m) => body.includes(m))) {
    $done({});
  } else {
    const jsonp = body.match(/^[\w$.]+\(([\s\S]*)\)\s*;?$/);
    const obj = JSON.parse(jsonp ? jsonp[1] : body);
    clean(obj);
    const out = JSON.stringify(obj);
    $done({ body: jsonp ? body.slice(0, body.indexOf("(") + 1) + out + ")" : out });
  }
} catch (e) {
  $done({});
}
