// 美团外卖去开屏 v2：递归清开屏广告数组/字段，保留必需配置，异常放行
try {
  let obj = JSON.parse($response.body);
  const walk = (o, d) => {
    if (!o || typeof o !== 'object' || d > 6) return;
    for (const k of Object.keys(o)) {
      const v = o[k];
      if ((k === 'ad' || k === 'mk' || k === 'startpicture' || k === 'startupPicture' || k === 'openscreen') && Array.isArray(v)) o[k] = [];
      else if (v && typeof v === 'object') walk(v, d + 1);
    }
  };
  walk(obj, 0);
  $done({ body: JSON.stringify(obj) });
} catch (e) { $done({}); }
