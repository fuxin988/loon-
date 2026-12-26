// 闲鱼我的页净化 v5.2
// 修复 v5.1 双条件打架：旧版 index∈{0,1,3} 且 biz∈{head,user,trade} 同时满足才保留，
// 工具区若 index=3 但 bizCode 不是 head/user/trade（如 tool/entry 变体）会被误杀；
// 反之营销区 index=3 也靠 biz 才拦得住。新版逻辑：
//   1) biz 命中营销黑名单（entry/recommend/guess/ad/marketing/banner）一律删（v5.1 实证 entry=营销入口区）；
//   2) 其余只要 biz∈{head,user,trade,tool} 或 index∈{0,1,3} 任一成立即保留；
//   3) 两者都不成立（未知新区）删，防新广告区漏网；无 index 且无 biz 的未知段保留（防误杀结构段）。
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
        var biz = String(s.sectionBizCode || '').toLowerCase();
        if (/entry|recommend|guess|marketing|banner/.test(biz)) return false;
        if (/(^|[^a-z])ad([^a-z]|$)/.test(biz)) return false;
        var bizOk = /head|user|trade|tool/.test(biz);
        var idxOk = s.index !== undefined && ['0', '1', '3'].indexOf(String(s.index)) >= 0;
        if (bizOk || idxOk) return true;
        if (biz === '' && s.index === undefined) return true;
        return false;
      });
    }
    return $done({ body: JSON.stringify(obj) });
  } catch (e) {
    return $done({});
  }
})();
