// 闲鱼我的页净化 v5.1
// sections 双重过滤：index 只留 0(会员/收藏) 1(我的交易) 3(工具)，
// 且 sectionBizCode 只留 head/user/trade（去掉 entry 营销入口区与底部猜你喜欢）。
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
        if (!s) return false;
        var idxOk = s.index === undefined || ['0', '1', '3'].indexOf(String(s.index)) >= 0;
        var biz = String(s.sectionBizCode || '');
        var bizOk = biz === '' || /head|user|trade/.test(biz);
        return idxOk && bizOk;
      });
    }
    return $done({ body: JSON.stringify(obj) });
  } catch (e) {
    return $done({});
  }
})();
