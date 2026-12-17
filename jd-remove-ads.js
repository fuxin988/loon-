(function(){
try{
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/);var fid=m?decodeURIComponent(m[1]):'';
var body=($response&&$response.body)||'';
if(!body||body.trimStart().charAt(0)!=='{')return $done({});
var obj;try{obj=JSON.parse(body);}catch(e){return $done({});}
var changed=false;
if(fid==='basicConfig'){
 (function w(o){if(!o||typeof o!=='object')return;
  if(o.JDCronet&&typeof o.JDCronet==='object'){['enc_switch','enc_businessTask'].forEach(function(k){if(k in o.JDCronet){delete o.JDCronet[k];changed=true;}});}
  Object.keys(o).forEach(function(k){w(o[k]);});})(obj);
}else if(fid==='personinfoBusiness'){
 var DROP=['recommendfloor','recommendFloor','recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor','simpleCardFloorTN'];
 function clean(fl){if(!Array.isArray(fl))return fl;var o=fl.filter(function(f){return f&&DROP.indexOf(String(f.mId||''))<0&&DROP.indexOf(String(f.refId||''))<0;});if(o.length!==fl.length)changed=true;return o;}
 if(Array.isArray(obj.floors))obj.floors=clean(obj.floors);
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=clean(obj.others.floors);
}else if(fid==='start'||fid==='startup'||fid==='welcomeHome'){
 (function w2(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){w2(o[k]);});})(obj);
}else if(/^uniformRecommend/.test(fid)){
 return $done({body:JSON.stringify({code:'0',data:{list:[]}})});
}else return $done({});
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
