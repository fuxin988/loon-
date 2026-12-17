/* 京东去广告 v2：去开屏 + 我的页面去掉为你推荐/潮流好货（全接口递归清理） */
(function () {
  var body = ($response && $response.body) || '';
  if (!body) return $done({});
  var obj;
  try { obj = JSON.parse(body); } catch (e) { return $done({}); }

  var DROP_MID = ['recommendfloor','recommendFloor','marketTNFloor','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','recommend','guessYouLike','forYouRecommend'];
  var DROP_TEXT = ['为你推荐','潮流好货'];
  var DROP_KEYS = ['images','imagesV2','splashImages','startImages','adImages','adList','splashAd','recommendList','recommendInfo','guessLike','forYouList'];

  function isDrop(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    if (o.mId && DROP_MID.indexOf(o.mId) > -1) return true;
    var t = o.title || o.name || o.tabName || o.floorName || '';
    if (DROP_TEXT.indexOf(t) > -1) return true;
    return false;
  }
  function clean(o) {
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) {
      var arr = o.filter(function(i){ return !isDrop(i); });
      arr.forEach(clean);
      return arr;
    }
    DROP_KEYS.forEach(function(k){ delete o[k]; });
    if ('showTimesDaily' in o) o.showTimesDaily = 0;
    if ('fixedDisplayTime' in o) o.fixedDisplayTime = 0;
    Object.keys(o).forEach(function(k){
      if (Array.isArray(o[k])) o[k] = clean(o[k]);
      else clean(o[k]);
    });
    return o;
  }
  obj = clean(obj);
  $done({ body: JSON.stringify(obj) });
})();
