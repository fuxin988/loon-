/* 京东去广告自写版 v9：按 functionId 分发，异常放行 */
(function(){
try{
var args=(typeof $argument!=='undefined'&&$argument)?String($argument).split(','):[];
function on(i,d){return args[i]===undefined?d:(args[i]==='true'||args[i]==='1');}
var opt={splash:on(0,true),myRec:on(1,true),keepWallet:on(2,true),popup:on(3,true)};
var url=($request&&$request.url)||'';
var m=url.match(/[?&]functionId=([^&#]+)/); var fid=m?decodeURIComponent(m[1]):'';
var body=($response&&$response.body)||'';
if(!body||body.charAt(0)!=='{')return $done({});
var obj; try{obj=JSON.parse(body);}catch(e){return $done({});}
var changed=false;
if(fid==='personinfoBusiness'&&opt.myRec){
 var DROP=['recommendfloor','recommendFloor','recommendFloorTN','bigSaleFloor','newBigSaleFloor','buyOften','newsFloor','noticeFloor','newAttentionCard','newStyleAttentionCard','joyFloor','gameFloor','loanFloor','financeFloor'];
 function cleanFloors(fl){if(!Array.isArray(fl))return fl;var out=fl.filter(function(f){return f&&DROP.indexOf(String(f.mId||''))<0&&DROP.indexOf(String(f.refId||''))<0;});if(out.length!==fl.length)changed=true;return out;}
 if(Array.isArray(obj.floors))obj.floors=cleanFloors(obj.floors);
 if(obj.others&&Array.isArray(obj.others.floors))obj.others.floors=cleanFloors(obj.others.floors);
}
else if(fid==='basicConfig'){
 (function walk(o){if(!o||typeof o!=='object')return;if(o.JDCronet&&typeof o.JDCronet==='object'){delete o.JDCronet.enc_switch;delete o.JDCronet.enc_businessTask;changed=true;}Object.keys(o).forEach(function(k){walk(o[k]);});})(obj);
}
else if((fid==='start'||fid==='startup'||fid==='welcomeHome')&&opt.splash){
 (function walk(o){if(!o||typeof o!=='object')return;['images','imagesV2','splashImages','startImages','adImages','adList','splashAd'].forEach(function(k){if(k in o){delete o[k];changed=true;}});if('showTimesDaily' in o){o.showTimesDaily=0;changed=true;}Object.keys(o).forEach(function(k){walk(o[k]);});})(obj);
}
else if(/^uniformRecommend/.test(fid)&&opt.myRec){
 return $done({body:JSON.stringify({code:'0',data:{list:[]},floors:[]})});
}
return $done(changed?{body:JSON.stringify(obj)}:{});
}catch(e){return $done({});}
})();
