// jd-remove-ads-v187.js v18.7：我的页只删订单往下（钱包/服务/游戏/推荐），订单往上券/京豆楼层保护恢复，其余与 v18.6 一致
(function(){
try{
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/);var fid=m?decodeURIComponent(m[1]):'';
// 搜索框推广词（对照 Hey JDPure v23）：searchBoxWord 请求阶段本地回空，搜索框本身保留
if(typeof $response==='undefined'&&fid==='searchBoxWord')return $done({response:{status:200,headers:{'Content-Type':'application/json'},body:'{"code":"0","data":[],"list":[]}'}});
if(typeof $response==='undefined'&&fid==='search_recommendRanking')return $done({response:{status:200,headers:{'Content-Type':'application/json'},body:'{"code":"0","result":[]}'}});
var body=($response&&$response.body)||'';
if(!body||body.trimStart().charAt(0)!=='{')return $done({});
// 关键词预检：无广告/开关标记的大响应零解析直通（对照 Hey 大响应预检方法自写）
var MARK=null;
if(fid==='basicConfig')MARK=['enc_switch','enc_businessTask','encryptTransmission','httpdns','dnsvip','isRequestBodyEncrypt','shouldOpenEncrypt','isEncryptBody','cacheCardCount','recommendPreloadSwitch','threeInOneFloorCacheOpt','socketmonitor','pushguide','TejiaTabTip','xviewLaunchReqOpt','JDReactDNS','phcEngineConfig'];
else if(fid==='personinfoBusiness')MARK=['floors','待付款','钱包','threeInOne','recommendfloor','recommendFloor','bigSaleFloor','buyOften','newsFloor','noticeFloor','AttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor','simpleCardFloorTN'];
else if(fid==='start'||fid==='startup')MARK=['images','splash','startImages','adList','showTimesDaily'];
else if(fid==='welcomeHome')MARK=['promotionTabs','calender','floatLayer','topBgImgBig','pullDownFloor','skinConfig','searchIcon','webViewFloorList','futureFloorList','searchWords','kingkong','dynamicIcon','appcenter','categoryTab','multiTab','hybrid','photoCeiling','popWindow','isAd','adFlag','ad_info','advertInfo','特价','新品'];
else if(fid==='hotWords')MARK=['hotwords','hotWords','abver'];
else if(fid==='hotSearchTerms')MARK=['topData','hotSearch'];
else if(/^uniformRecommend/.test(fid)&&!/[?&]appid=MessageCenter(?:&|$)/i.test(url))MARK=['isAd','adFlag','ad_info','advertInfo','adInfo','adSource','isMonetized','recommend_ad','recommend_survey','recommend_JDUR','jzt.jd.com','img-x.jd.com','c-nfa.jd.com','bdsp','dsp-x','ad.3.cn','rec_mini','interactiveTab','tabTnInfo','isStoreGoods'];
if(MARK&&!MARK.some(function(k){return body.indexOf(k)>=0;}))return $done({});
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
 if(d.JDUniformRecommend&&d.JDUniformRecommend.cacheCardCount&&d.JDUniformRecommend.cacheCardCount.value&&typeof d.JDUniformRecommend.cacheCardCount.value==='object'&&d.JDUniformRecommend.cacheCardCount.value['101']!=='0'){d.JDUniformRecommend.cacheCardCount.value['101']='0';changed=true;}
 if(d.JDMyJd&&d.JDMyJd.recommendPreloadSwitchV15110)set(d.JDMyJd.recommendPreloadSwitchV15110,'value','0');
 var ptn=d.JDPersonalTN;
 if(ptn&&ptn.TNOtherFloorPerfOptKeys&&typeof ptn.TNOtherFloorPerfOptKeys==='object')set(ptn.TNOtherFloorPerfOptKeys,'threeInOneFloorCacheOpt','0');
 if(d.JDMessage&&d.JDMessage.socketmonitor){set(d.JDMessage.socketmonitor,'isSocketEstablishedAhead',0);set(d.JDMessage.socketmonitor,'isSocketReport',0);}
 if(d.JDMessage&&d.JDMessage.pushguide){set(d.JDMessage.pushguide,'popUpTimes','0');set(d.JDMessage.pushguide,'requestTimes','0');set(d.JDMessage.pushguide,'pushDialogStyle4','0');}
 if(d.JDXView&&d.JDXView.TejiaTabTip&&d.JDXView.TejiaTabTip.config)set(d.JDXView.TejiaTabTip.config,'disable',true);
 if(d.JDXView&&d.JDXView.xviewLaunchReqOptA2)set(d.JDXView.xviewLaunchReqOptA2,'close',1);
 if(d.JDCronet){['enc_switch','enc_businessTask'].forEach(function(k){if(k in d.JDCronet){delete d.JDCronet[k];changed=true;}});}
}else if(fid==='personinfoBusiness'){
 // v18.7 修复：v18.6 按 floors 数组位置截断误伤订单往上券/京豆楼层
 // （数组顺序不等于页面上下顺序，且上面楼层可能命中 threeInOne 等名字）。
 // 改为只按内容删订单往下：钱包/京东服务/互动游戏三栏与推荐类楼层；
 // 订单往上（优惠券+京豆资产楼层、足迹收藏+订单楼层）一律保护不删。
 var DROP=['recommendfloor','recommendFloor','recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor','simpleCardFloorTN'];
 function txt(f){try{return JSON.stringify(f);}catch(e){return '';}}
 function isKeep(f){
  var t=txt(f);
  if(t.indexOf('待付款')>=0&&t.indexOf('待收货')>=0)return true;
  if(t.indexOf('优惠券')>=0&&t.indexOf('京豆')>=0)return true;
  if(t.indexOf('PLUS会员专享')>=0)return true;
  if(t.indexOf('足迹')>=0&&t.indexOf('收藏')>=0)return true;
  return false;
 }
 function isBelow(f){
  var t=txt(f);
  if(t.indexOf('互动游戏')>=0)return true;
  if(t.indexOf('京东服务')>=0&&t.indexOf('钱包')>=0)return true;
  if(t.indexOf('白条')>=0&&t.indexOf('金条借款')>=0)return true;
  if(t.indexOf('东东农场')>=0||t.indexOf('扭蛋商店')>=0)return true;
  if(t.indexOf('钱包')>=0&&t.indexOf('我的黄金')>=0)return true;
  return false;
 }
 function clean(fl){
  if(!Array.isArray(fl))return fl;
  var o=fl.filter(function(f){
   if(!f)return false;
   if(isKeep(f))return true;
   if(isBelow(f))return false;
   var id=String(f.mId||f.refId||'');
   if(DROP.indexOf(id)>=0)return false;
   return true;
  });
  if(o.length!==fl.length)changed=true;
  return o;
 }
 if(Array.isArray(obj.floors))obj.floors=clean(obj.floors);
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=clean(obj.others.floors);
 if(obj.data&&Array.isArray(obj.data.floors))obj.data.floors=clean(obj.data.floors);
}else if(fid==='start'||fid==='startup'){
 (function w2(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){w2(o[k]);});})(obj);
}else if(fid==='welcomeHome'){
 // 首页楼层净化（对照 Hey JDPure v23 welcomeHome）：只留搜索框与商品流
 // 删：频道标签行(categoryTab/category/subTab/navTab/topTab/headTab/multiTab)、
 // 金刚区(kingkong/dynamicIcon/appcenter)、活动楼层(hybrid)、横幅/浮层/皮肤等
 var mt=obj.multipleTabs&&obj.multipleTabs.content;
 if(mt&&Array.isArray(mt.data)){
  var keptTabs=mt.data.filter(function(tb){return tb&&['首页','秒送'].indexOf(String(tb.tabName||'').trim())>=0;});
  if(keptTabs.length&&keptTabs.length!==mt.data.length){mt.data=keptTabs;changed=true;}
 }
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
 // 搜索框热词字段 searchWords（Hey 在秒送/外卖搜索楼层同名字段删除），只删词不删搜索框
 (function w3(o){if(!o||typeof o!=='object')return;if('searchWords' in o){delete o.searchWords;changed=true;}Object.keys(o).forEach(function(k){w3(o[k]);});})(obj);
}else if(fid==='hotWords'||fid==='hotSearchTerms'){
 // 搜索页：hotWords=搜索发现（ddgksf/chxm1023 京东搜索页优化：hotwords/tabs 清空删 abver），
 // hotSearchTerms=京东热榜（Hey 清 data；ddgksf 另清 topData.data）。保留原类型防搜索页卡住。
 function clr(o,k){if(!o||typeof o!=='object'||!(k in o))return;var v=o[k];
  if(Array.isArray(v)&&v.length){o[k]=[];changed=true;}
  else if(v&&typeof v==='object'&&Object.keys(v).length){o[k]={};changed=true;}
  else if(typeof v==='string'&&v){o[k]='';changed=true;}}
 if(fid==='hotWords'){clr(obj,'hotwords');clr(obj,'hotWords');clr(obj,'tabs');clr(obj,'data');clr(obj,'list');if('abver' in obj){delete obj.abver;changed=true;}}
 else{clr(obj,'data');clr(obj,'list');if(obj.topData)clr(obj.topData,'data');}
}else if(/^uniformRecommend/.test(fid)){
 // 推荐接口分发（对照 Hey JDPure v23 recommend）：首页商品流 uniformRecommend9c
 // 是下拉刷新/分页的本体，绝不能回空，只清广告卡保留 wareInfoList 与 hasNext
 function isAdIt(it){
  if(!it||typeof it!=='object')return false;
  if(it.isAd===1||it.isAd===true||it.isAd==='1'||it.adFlag===1||it.adFlag===true||it.adFlag==='1')return true;
  if(it.ad_info||it.advertInfo||it.adInfo||it.adSource)return true;
  if(typeof it.clickUrl==='string'&&/(?:jzt|img-x|c-nfa|cm|bdsp(?:-x)?|dsp-x)\.jd\.com|ad\.3\.cn/i.test(it.clickUrl))return true;
  return /^(?:recommend_surveyPositive|recommend_surveyProfile|recommend_JDUR_interactive|recommend_ad_\w+)$/i.test(String(it.templateId||it.mId||it.refId||it.floorType||it.moduleId||''));
 }
 if(/[?&]appid=MessageCenter(?:&|$)/i.test(url)){
  Object.keys(obj).forEach(function(k){delete obj[k];});
  obj.code='0';obj.hasNext=false;obj.wareInfoList=[];obj.floors=[];obj.data=[];obj.list=[];changed=true;
 }else if(fid==='uniformRecommend'){
  // 消息页抽屉才回空，商品卡片流原样放行
  var isMsg=(obj.tabTnInfo&&JSON.stringify(obj.tabTnInfo).indexOf('recommend_message_tab')>=0)||('userFlagInfo' in obj&&'isRetry' in obj&&'title' in obj);
  if(!isMsg)return $done({});
  obj.wareInfoList=[];obj.tabs=[];obj.hasNext=false;delete obj.interactiveTab;changed=true;
 }else if(fid==='uniformRecommend6'){
  // 购物车底部推荐回空
  if(Array.isArray(obj.wareInfoList)){obj.wareInfoList=[];obj.hasNext=false;changed=true;}
 }else if(/^uniformRecommend9[a-z]?$/.test(fid)||fid==='uniformRecommend93'){
  var home=fid!=='uniformRecommend93';
  if(!home&&Array.isArray(obj.tabs)&&obj.tabs.length){obj.tabs=[];delete obj.tabTnInfo;changed=true;}
  var list=obj.wareInfoList;
  if(Array.isArray(list)&&list.length){
   var kept2=list.filter(function(it){
    if(!it||isAdIt(it))return false;
    if(it.isMonetized===true||it.isMonetized==='true'||it.isMonetized==='True')return false;
    if(String(it.itemType)==='66')return false;
    if(home&&String(it.isStoreGoods)==='1')return false;
    return true;
   });
   if(kept2.length&&kept2.length!==list.length){obj.wareInfoList=kept2;changed=true;}
   if(home&&Array.isArray(obj.wareInfoList))obj.wareInfoList.forEach(function(it){if(it&&it.jumpUrlType==='rec_mini'){delete it.jumpUrlType;delete it.jumpDesUrl;delete it.isJumpApp;changed=true;}});
  }
 }else return $done({});
}else return $done({});
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
