// 淘宝 v1.0 从0自写：仅去开屏 + 我的页去猜你喜欢/社区广场
// 抓包181实证(2026-12-26): 我的页 mclaren.stream basementTip.dataList
//   feeds=猜你喜欢, xProject=社区广场; 推荐流 relationrecommend
//   recommend_my_taobao容器; cloudvideo本批为guangguang逛逛视频须放行;
//   无splash.awesome.get请求=素材已落本地/预下载, 配置接口回空堵过0点。
(function(){
 var url=($request&&$request.url)?$request.url.toLowerCase():"";
 if(typeof $response==="undefined"||!$response){
   if(url.indexOf("mtop.relationrecommend.newfacerecommend.recommend")>=0){
     var b=($request&&typeof $request.body==="string")?$request.body:"",d=b;
     try{if(d.indexOf("%")>=0)d=decodeURIComponent(d);}catch(e){}
     if(d.indexOf("recommend_my_taobao")>=0){
       $done({response:{status:200,headers:{"Content-Type":"application/json;charset=UTF-8"},
         body:JSON.stringify({api:"mtop.relationrecommend.newfacerecommend.recommend",
         data:{containers:{recommend_my_taobao:{base:{sections:[],pageParams:{isLastPage:"y"}}}}},
         ret:["SUCCESS::调用成功"],v:"1.0"})}});return;
     }
   }
   $done({});return;
 }
 if(!$response.body){$done({});return;}
 var raw=$response.body;
 function isGuessSquare(o){
   if(!o||typeof o!=="object")return false;
   var id=String(o.id||""),name=String(o.name||"");
   return id==="feeds"||id==="xProject"||name==="猜你喜欢"||name==="社区广场";
 }
 function cleanMine(root){
   if(!root||!root.data)return false;var d=root.data,ch=false,removed={};
   function walkDataList(node,depth){
     if(!node||depth>8||typeof node!=="object")return;
     if(Array.isArray(node)){node.forEach(function(x){walkDataList(x,depth+1);});return;}
     Object.keys(node).forEach(function(k){
       if(k==="dataList"&&Array.isArray(node[k])){
         var before=node[k].length;
         node[k]=node[k].filter(function(x){return !isGuessSquare(x);});
         if(node[k].length!==before)ch=true;
       }else walkDataList(node[k],depth+1);
     });
   }
   if(d.hierarchyData)walkDataList(d.hierarchyData,0);
   // hierarchy/hierarchyData 里 recommend/community 模块删, 订单资产保命
   function blockedName(n){n=String(n||"").toLowerCase();
     return n.indexOf("recommend")>=0||n.indexOf("guessyoulike")>=0||n.indexOf("community")>=0;}
   if(Array.isArray(d.hierarchy)){
     d.hierarchy=d.hierarchy.map(function(g){
       if(!Array.isArray(g))return g;
       return g.filter(function(m){var mn=typeof m==="string"?m:((m&&(m.moduleName||m.name))||"");
         if(blockedName(mn)){removed[mn]=true;ch=true;return false;}return true;});
     }).filter(function(g){return !Array.isArray(g)||g.length>0;});
   }
   if(d.hierarchyData&&typeof d.hierarchyData==="object"){
     Object.keys(d.hierarchyData).forEach(function(k){
       if(blockedName(k)){delete d.hierarchyData[k];removed[k]=true;ch=true;}
     });
   }
   if(d.global&&d.global.recommend){delete d.global.recommend;ch=true;}
   return ch;
 }
 function cleanRecommend(root){
   if(!root||!root.data||!root.data.containers)return false;var ch=false;
   Object.keys(root.data.containers).forEach(function(ck){
     if(ck.toLowerCase().indexOf("my_taobao")<0)return;var c=root.data.containers[ck];if(!c)return;
     ["base","delta"].forEach(function(br){
       if(c[br]&&Array.isArray(c[br].sections)&&c[br].sections.length){c[br].sections=[];ch=true;}
     });
     if(c.base&&c.base.pageParams&&c.base.pageParams.isLastPage!=="y"){c.base.pageParams.isLastPage="y";ch=true;}
   });return ch;
 }
 function cleanHomeSplash(root){ // 只清开屏段, 不动活动卡/图标/商品流/底栏
   if(!root||!root.data||!root.data.containers)return false;var ch=false;
   Object.keys(root.data.containers).forEach(function(ck){
     var c=root.data.containers[ck];if(!c)return;
     ["base","delta"].forEach(function(br){var b=c[br];if(!b)return;
       if(b.topViewSplashSection&&Array.isArray(b.topViewSplashSection.sections)&&b.topViewSplashSection.sections.length){
         b.topViewSplashSection.sections=[];ch=true;}
       if(b.ext&&typeof b.ext==="object"){
         ["updateMarketingSplash","updateCommercialSplash","updateLauncherSplash","updateHomeSplash","enableGeneralSplash"]
         .forEach(function(k){if(b.ext[k]==="true"){b.ext[k]="false";ch=true;}});
       }
     });
   });return ch;
 }
 function cleanCloudVideo(root){
   if(!root||!root.data)return false;var d=root.data;
   var biz=String(d.bizLine||"")+" "+String(d.bizCode||"");
   if(/guangguang|content_video|daren/.test(biz))return false;
   var ch=false;
   if(d.duration!=="0"){d.duration="0";ch=true;}
   if(!Array.isArray(d.resources)||d.resources.length){d.resources=[];ch=true;}
   if(!Array.isArray(d.caches)||d.caches.length){d.caches=[];ch=true;}
   if(d.respTimeInMs!=="3818332800000"){d.respTimeInMs="3818332800000";ch=true;}
   return ch;
 }
 function utf8Len(s){var n=0;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);
   if(c<0x80)n+=1;else if(c<0x800)n+=2;else if(c>=0xd800&&c<0xdc00){n+=4;i++;}else n+=3;}return n;}
 function run(handler){
   if(raw.indexOf("id:")===0||raw.indexOf("\nevent:")>=0||raw.indexOf("\r\nevent:")>=0){
     var sep=raw.indexOf("\r\n")>=0?"\r\n":"\n",bs=sep+sep,blocks=raw.split(bs),any=false,ti=-1;
     for(var i=0;i<blocks.length;i++){var blk=blocks[i];if(!blk)continue;
       if(blk.indexOf("event: trailer")>=0||blk.indexOf("event:trailer")>=0){ti=i;continue;}
       var lines=blk.split(sep);
       for(var j=0;j<lines.length;j++){
         if(lines[j].indexOf("data:")===0){var js=lines[j].slice(5).trim();
           if(js.charAt(0)==="{"){try{var o=JSON.parse(js);
             if(handler(o)){lines[j]="data: "+JSON.stringify(o);any=true;}}catch(e){}}}
       }
       blocks[i]=lines.join(sep);
     }
     if(!any){$done({});return;}
     if(ti>=0){var before=blocks.slice(0,ti).join(bs)+bs,tl=blocks[ti].split(sep);
       for(var t=0;t<tl.length;t++)if(tl[t].indexOf("data:")===0){
         try{var to=JSON.parse(tl[t].slice(5).trim());
           if(to&&typeof to["x-bin-length"]!=="undefined")to["x-bin-length"]=String(utf8Len(before));
           tl[t]="data: "+JSON.stringify(to);}catch(e){}}
       blocks[ti]=tl.join(sep);}
     $done({body:blocks.join(bs)});return;
   }
   try{var root=JSON.parse(raw);if(handler(root)){$done({body:JSON.stringify(root)});return;}}catch(e){}
   $done({});
 }
 if(url.indexOf("mtop.taobao.reborn.mclaren")>=0||url.indexOf("mtop.taobao.mclaren.menue")>=0||url.indexOf("mtop.taobao.volvo.mytaobao")>=0){run(cleanMine);return;}
 if(url.indexOf("mtop.taobao.cloudvideo.video.query")>=0){run(cleanCloudVideo);return;}
 if(url.indexOf("mtop.taobao.wireless.home.newface")>=0){run(cleanHomeSplash);return;}
 if(url.indexOf("mtop.relationrecommend.newfacerecommend.recommend")>=0||url.indexOf("mtop.taobao.wireless.home.awesome.recommend")>=0){run(cleanRecommend);return;}
 $done({});
})();
