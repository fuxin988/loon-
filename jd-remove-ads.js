(function(){
try{
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/);var fid=m?decodeURIComponent(m[1]):'';
var body=($response&&$response.body)||'';
if(body.length<10||body.trimStart().charAt(0)!=='{')return $done({});
if(fid==='basicConfig'){
  var out=body.replace(/"enc_switch"\s*:\s*("[^"]*"|\{[^}]*\}|\d+|true|false)\s*,?/g,'').replace(/"enc_businessTask"\s*:\s*("[^"]*"|\[[^\]]*\]|\{[^}]*\})\s*,?/g,'');
  return $done(out===body?{}:{body:out});
}
var obj;try{obj=JSON.parse(body);}catch(e){return $done({});}
var changed=false;
if(fid==='personinfoBusiness'){
 var DROP=['recommendfloor','recommendFloor','recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor','actionTNFloor'];
 function clean(fl){if(!Array.isArray(fl))return fl;var o=fl.filter(function(f){return f&&DROP.indexOf(String(f.mId||''))<0&&DROP.indexOf(String(f.refId||''))<0;});if(o.length!==fl.length)changed=true;return o;}
 if(Array.isArray(obj.floors))obj.floors=clean(obj.floors);
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=clean(obj.others.floors);
}else if(fid==='start'||fid==='startup'||fid==='welcomeHome'){
 (function w(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd','futureFloorList'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){w(o[k]);});})(obj);
}else if(/^uniformRecommend/.test(fid)){
 return $done({body:JSON.stringify({code:'0',data:{list:[]},floors:[]})});
}else return $done({});
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
