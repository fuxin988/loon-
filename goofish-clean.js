(function(){
try{
var url=($request&&$request.url)||'';
var obj=JSON.parse($response.body);
if(url.indexOf('mtop.idle.user.page.my.adapter')>=0&&obj.data){
  obj.data.ability=[];
  if(obj.data.container&&Array.isArray(obj.data.container.sections)){
    obj.data.container.sections=obj.data.container.sections.filter(function(s){return ['0','1','3'].indexOf(String(s.index))>=0;});
  }
}
return $done({body:JSON.stringify(obj)});
}catch(e){return $done({});}
})();
