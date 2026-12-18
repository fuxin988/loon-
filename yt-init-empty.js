// initplayback 空响应：逼 App 回退到 youtubei/v1/player 明文接口，
// 由响应脚本清洗贴片广告。不把请求转发到任何第三方服务器。
$done({ response: { status: 200, headers: { "Content-Type": "application/octet-stream" }, body: "" } });
