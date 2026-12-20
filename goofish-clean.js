// 闲鱼我的页净化 v5.0：ability 清空 + sections 只留 head/user/trade/entry
// 底部推荐/广告 section 在此被删；正常头部、用户信息、交易、入口保留。
(function () {
  try {
    var url = ($request && $request.url) || '';
    if (url.indexOf('mtop.idle.user.page.my.adapter') < 0) return $done({});
    var obj = JSON.parse($response.body);
    if (!obj || !obj.data) return $done({});
    obj.data.ability = [];
    var c = obj.data.container;
    if (c && Array.isArray(c.sections)) {
      c.sections = c.sections.filter(function (s) {
        return s && /head|user|trade|entry/.test(String(s.sectionBizCode || ''));
      });
    }
    return $done({ body: JSON.stringify(obj) });
  } catch (e) {
    return $done({});
  }
})();
