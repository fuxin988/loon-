/* 京东去广告：去开屏 + 我的页面去掉为你推荐/潮流好货，上面正常显示 */
(function () {
  var url = ($request && $request.url) || '';
  var body = ($response && $response.body) || '';
  if (!body) return $done({});
  var obj;
  try { obj = JSON.parse(body); } catch (e) { return $done({}); }

  function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    ['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'].forEach(function(k){ delete o[k]; });
    if ('showTimesDaily' in o) o.showTimesDaily = 0;
    if ('fixedDisplayTime' in o) o.fixedDisplayTime = 0;
    Object.keys(o).forEach(function(k){ walk(o[k]); });
  }

  if (url.indexOf('personinfoBusiness') > -1) {
    if (obj.floors && obj.floors.length) {
      var drop = ['recommendfloor','recommendFloor','marketTNFloor','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor'];
      obj.floors = obj.floors.filter(function(f){ return drop.indexOf(f && f.mId) === -1; });
      obj.floors.forEach(function(f){
        if (f && f.mId === 'basefloorinfo' && f.data) {
          delete f.data.commonPopup; delete f.data.commonPopup_dynamic;
          delete f.data.floatLayer;
          if (f.data.commonWindows) f.data.commonWindows = [];
          if (f.data.commonTips) f.data.commonTips = [];
        }
      });
    }
  } else {
    walk(obj);
  }
  $done({ body: JSON.stringify(obj) });
})();
