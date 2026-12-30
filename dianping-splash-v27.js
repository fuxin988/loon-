// 大众点评仅去开屏 v2.7：只停用 ddplus picassovc 推广卡组件
// 已删 img dpmobile 清洗：正常图标同走 dpmobile 且带 lossless=1/追踪头，会被误回透明图/404
(function(){var url=($request&&$request.url)||"";
if(url.indexOf("/picassovc")>=0){if(!$response||typeof $response.body!=="string"||$response.body.indexOf("function WedgetCard")<0)return $done({});return $done({body:$response.body.replace(/function WedgetCard/g,"function WedgetCard0")});}
return $done({});})();
