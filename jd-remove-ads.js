/* 京东去广告（自写版）：开关由插件 Argument 传入，顺序 [去开屏, 我的页去推荐, 保留钱包, 去弹窗] */
(function () {
  var args = (typeof $argument !== 'undefined' && $argument) ? String($argument).split(',') : [];
  function on(i, dft) { return args[i] === undefined ? dft : (args[i] === 'true' || args[i] === '1'); }
  var opt = { splash: on(0,true), myRec: on(1,true), keepWallet: on(2,true), popup: on(3,true) };
  var url = ($request && $request.url) || '';
  var reqBody = ($request && $request.body) || '';
  var fid = '';
  var m = (url + '&' + reqBody).match(/functionId["'=:\s]+([A-Za-z0-9_]+)/);
  if (m) fid = m[1];
  var TARGETS = ['start','startup','personinfoBusiness','jdDiscoveryFloorWithList'];
  var respBody0 = ($response && $response.body) || '';
  var looksTarget = /recommendfloor|为你推荐|潮流好货|splashImages|personinfo/.test(respBody0);
  if (TARGETS.indexOf(fid) < 0 && fid.indexOf('uniformRecommend') !== 0 && !looksTarget) return $done({});
  var body = ($response && $response.body) || '';
  if (!body) return $done({});
  var obj; try { obj = JSON.parse(body); } catch (e) { return $done({}); }

  var DROP_MID = ['recommendfloor','recommendFloor','marketTNFloor','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard'];
  if (!opt.keepWallet) DROP_MID.push('newWalletIdFloor');
  var DROP_TEXT = ['为你推荐','潮流好货'];
  var DROP_KEYS = ['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'];
  if (opt.popup) DROP_KEYS = DROP_KEYS.concat(['commonPopup','commonPopup_dynamic','floatLayer','popupInfo','popWindow']);

  function isDrop(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    if (opt.myRec && o.mId && DROP_MID.indexOf(o.mId) > -1) return true;
    var t = o.title || o.name || o.tabName || o.floorName || '';
    if (opt.myRec && DROP_TEXT.indexOf(t) > -1) return true;
    return false;
  }
  function clean(o) {
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) { var a = o.filter(function(i){return !isDrop(i);}); a.forEach(clean); return a; }
    if (opt.splash) DROP_KEYS.forEach(function(k){ delete o[k]; });
    if (opt.splash && 'showTimesDaily' in o) o.showTimesDaily = 0;
    if (opt.splash && 'fixedDisplayTime' in o) o.fixedDisplayTime = 0;
    if (opt.popup && o.commonWindows) o.commonWindows = [];
    if (opt.popup && o.commonTips) o.commonTips = [];
    Object.keys(o).forEach(function(k){ if (Array.isArray(o[k])) o[k] = clean(o[k]); else clean(o[k]); });
    return o;
  }
  if ((fid==='jdDiscoveryFloorWithList'||fid.indexOf('uniformRecommend')===0) && opt.myRec) {
    return $done({ body: JSON.stringify({ code: '0', floors: [], data: { floors: [], list: [] } }) });
  }
  obj = clean(obj);
  $done({ body: JSON.stringify(obj) });
})();
