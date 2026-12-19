(function(){
try{
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/);var fid=m?decodeURIComponent(m[1]):'';
var body=($response&&$response.body)||'';
if(!body||body.trimStart().charAt(0)!=='{')return $done({});
var obj;try{obj=JSON.parse(body);}catch(e){return $done({});}
var changed=false;
if(fid==='basicConfig'){
 var d=obj.data||{};
 function set(o,k,v){if(o&&typeof o==='object'&&k in o&&o[k]!==v){o[k]=v;changed=true;}}
 if(d.JDHttpToolKit&&d.JDHttpToolKit.httpdns){set(d.JDHttpToolKit.httpdns,'httpdns','0');set(d.JDHttpToolKit.httpdns,'dnsvip','');}
 if(d.JDHttpToolKit&&d.JDHttpToolKit.dnsvipV6)set(d.JDHttpToolKit.dnsvipV6,'dnsvip_v6','');
 var fc=d.JDFoundationConfig;
 if(fc&&fc.NetworkConfig){set(fc.NetworkConfig,'encryptTransmission','0');set(fc.NetworkConfig,'encryptFailedThreshold',1);}
 if(fc&&fc.PhcEngineConfig)set(fc.PhcEngineConfig,'phcEngineConfig','0');
 if(d.JDReact&&d.JDReact.JDReactDNS)set(d.JDReact.JDReactDNS,'switch','0');
 if(d.JDCart&&d.JDCart.requestEncryption)set(d.JDCart.requestEncryption,'isRequestBodyEncrypt','0');
 var sr=d.JDSearch;
 if(sr&&sr.couponEncryptBodySwitcher)set(sr.couponEncryptBodySwitcher,'shouldOpenEncrypt','0');
 if(sr&&sr.searchRequest)set(sr.searchRequest,'isEncryptBody','0');
 if(d.JDMyJd&&d.JDMyJd.recommendPreloadSwitchV15110)set(d.JDMyJd.recommendPreloadSwitchV15110,'value','0');
 if(d.JDCronet){['enc_switch','enc_businessTask'].forEach(function(k){if(k in d.JDCronet){delete d.JDCronet[k];changed=true;}});}
}else if(fid==='personinfoBusiness'){
 var DROP=['recommendfloor','recommendFloor','recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor','simpleCardFloorTN'];
 function clean(fl){if(!Array.isArray(fl))return fl;var o=fl.filter(function(f){return f&&DROP.indexOf(String(f.mId||''))<0&&DROP.indexOf(String(f.refId||''))<0;});if(o.length!==fl.length)changed=true;return o;}
 if(Array.isArray(obj.floors))obj.floors=clean(obj.floors);
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=clean(obj.others.floors);
}else if(fid==='start'||fid==='startup'){
 (function w2(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){w2(o[k]);});})(obj);
}else if(fid==='welcomeHome'){
 // 首页楼层净化（对照 Hey JDPure v23 welcomeHome）：只留搜索框与商品流
 // 删：频道标签行(categoryTab/category/subTab/navTab/topTab/headTab/multiTab)、
 // 金刚区(kingkong/dynamicIcon/appcenter)、活动楼层(hybrid)、横幅/浮层/皮肤等
 ['promotionTabs','calender','floatLayer','topBgImgBig','pullDownFloor','skinConfig','searchIcon'].forEach(function(k){if(k in obj){delete obj[k];changed=true;}});
 if(Array.isArray(obj.webViewFloorList)&&obj.webViewFloorList.length){obj.webViewFloorList=[];changed=true;}
 if(Array.isArray(obj.futureFloorList)&&obj.futureFloorList.length){obj.futureFloorList=[];changed=true;}
 var DROP2=['hybrid','dynamicIcon','bottomXview','float','photoCeiling','ruleFloat','searchIcon','topRotate','tabBarAtmosphere','xview','popWindow','appcenter','kingkong','categoryTab','category','subTab','navTab','topTab','headTab','multiTab'];
 function isAdFloor(fl){
  if(!fl||typeof fl!=='object')return true;
  if(DROP2.indexOf(String(fl.type||''))>=0)return true;
  if(fl.isAd===1||fl.isAd===true||fl.isAd==='1'||fl.adFlag===1||fl.adFlag===true||fl.adFlag==='1')return true;
  if(fl.ad_info||fl.advertInfo||fl.adInfo||fl.adSource)return true;
  return false;
 }
 if(Array.isArray(obj.floorList)){
  var kept=obj.floorList.filter(function(fl){return !isAdFloor(fl);});
  // 全删光说明结构对不上，宁可原样放行不让首页空白
  if(kept.length&&kept.length!==obj.floorList.length){obj.floorList=kept;changed=true;}
 }
}else if(/^uniformRecommend/.test(fid)){
 return $done({body:JSON.stringify({code:'0',data:{list:[]}})});
}else return $done({});
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
