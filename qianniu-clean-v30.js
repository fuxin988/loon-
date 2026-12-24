// 千牛营销卡片清洗 v3.0：只清含营销标记的 mtop JSON，消息/订单/待办接口直通
(function(){
  var url=($request&&$request.url)||"";
  var body=($response&&$response.body)||"";
  var keep=/number\.get|order|trade|refund|complaint|msg|message|login|todo|waitFor|getTimestamp/i;
  if(keep.test(url)||!body){$done({});return;}
  var marks=["必做","获流量","提转化","降成本","必学","营销助手","年货节","活动报名","短视频新客","开通资金服务","立减降价"];
  var hit=false; for(var i=0;i<marks.length;i++){if(body.indexOf(marks[i])>=0){hit=true;break;}}
  if(!hit){$done({});return;}
  try{
    var obj=JSON.parse(body);
    function isAd(v){
      var s=""; try{s=JSON.stringify(v);}catch(e){return false;}
      if(!s) return false;
      var m=false; for(var i=0;i<marks.length;i++){if(s.indexOf(marks[i])>=0){m=true;break;}}
      if(!m) return false;
      // 保命：含待办/订单计数特征的不删
      if(/waitForSellerSendGoods|waitForBuyerPay|refundNum|todoTaskCnt/.test(s)) return false;
      return true;
    }
    function clean(v){
      if(Array.isArray(v)){
        var out=[];
        for(var i=0;i<v.length;i++){ if(!isAd(v[i])) out.push(clean(v[i])); }
        return out;
      }
      if(v&&typeof v==="object"){
        var o={};
        for(var k in v){
          if(/banner|advert|marketing|promotion|activityCard/i.test(k)&&isAd(v[k])) continue;
          o[k]=clean(v[k]);
        }
        return o;
      }
      return v;
    }
    $done({body:JSON.stringify(clean(obj))});
  }catch(e){ $done({}); }
})();
