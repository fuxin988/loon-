// 大众点评仅去开屏（自写）img素材清洗 + picassovc推广卡停用
(function(){var url=($request&&$request.url)||"";var headers=($request&&$request.headers)||{};
if(url.indexOf("/picassovc")>=0){if(!$response||typeof $response.body!=="string"||$response.body.indexOf("function WedgetCard")<0)return $done({});return $done({body:$response.body.replace(/function WedgetCard/g,"function WedgetCard0")});}
if(/\/(dpmobile|goodsawardpic)\//.test(url)){var t=false,b=false;Object.keys(headers).forEach(function(k){if(/^m-(shark-)?traceid$/i.test(k))t=true;if(/^(ai|dt|al|u)$/i.test(k))b=true;});
if(t&&!b)return $done({response:{status:404,headers:{},body:""}});
if(url.indexOf(".gif")>=0||url.indexOf("&lossless=1")>=0){var hex="47494638396101000100800000000000ffffff21f90401000000002c000000000100010000020144003b";var bytes=new Uint8Array(hex.length/2);for(var i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.substr(i*2,2),16);return $done({response:{status:200,headers:{"Content-Type":"image/gif"},body:bytes.buffer}});}}
return $done({});})();
