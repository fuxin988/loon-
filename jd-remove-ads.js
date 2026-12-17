(function(){
try{
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/);var fid=m?decodeURIComponent(m[1]):'';
var body=($response&&$response.body)||'';
if(body.length<10||body.trimStart().charAt(0)!=='{')return $done({});
if(fid==='basicConfig'){
  var o2;try{o2=JSON.parse(body);}catch(e){return $done({});}
  var ch2=false;(function w(o){if(!o||typeof o!=='object')return;if(o.JDCronet&&typeof o.JDCronet==='object'){if('enc_switch' in o.JDCronet){delete o.JDCronet.enc_switch;ch2=true;}if('enc_businessTask' in o.JDCronet){delete o.JDCronet.enc_businessTask;ch2=true;}}Object.keys(o).forEach(function(k){w(o[k]);});})(o2);
  return $done(ch2?{body:JSON.stringify(o2)}:{});
}
var obj;try{obj=JSON.parse(body);}catch(e){return $done({});}
var changed=false;
if(fid==='personinfoBusiness'){
 var DROP=['recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor'];
 function clean(fl){if(!Array.isArray(fl))return fl;var o=fl.filter(function(f){return f&&DROP.indexOf(String(f.mId||''))<0&&DROP.indexOf(String(f.refId||''))<0;});if(o.length!==fl.length)changed=true;return o;}
 if(Array.isArray(obj.floors)){obj.floors=clean(obj.floors);obj.floors.forEach(function(f){if(f&&(f.mId==='recommendfloor'||f.mId==='recommendFloor')&&f.data){f.data.tabs=[];changed=true;}});}
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=clean(obj.others.floors);
}else if(fid==='start'||fid==='startup'||fid==='welcomeHome'){
 (function w(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd','futureFloorList'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){w(o[k]);});})(obj);
}else if(/^uniformRecommend/.test(fid)){
 return $done({body:JSON.stringify({code:'0',data:{list:[]},floors:[]})});
}else return $done({});
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
