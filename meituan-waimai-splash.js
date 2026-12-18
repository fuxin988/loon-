// 美团外卖去开屏：只清开屏广告数组，保留 loadInfo 其余必需配置
try {
  let obj = JSON.parse($response.body);
  const clean = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.ad)) o.ad = [];
    if (Array.isArray(o.mk)) o.mk = [];
    if (o.startpicture && typeof o.startpicture === 'object' && !Array.isArray(o.startpicture)) {
      if (Array.isArray(o.startpicture.ad)) o.startpicture.ad = [];
      if (Array.isArray(o.startpicture.mk)) o.startpicture.mk = [];
    }
  };
  clean(obj.data); clean(obj);
  if (obj.data && Array.isArray(obj.data.startpicture)) obj.data.startpicture = [];
  $done({ body: JSON.stringify(obj) });
} catch (e) { $done({}); }
