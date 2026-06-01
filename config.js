module.exports = {
  version: "26.4.8",
  note: '本地后端部署模式',
  subDomain: "", // 本地部署模式下无需子域名，所有请求通过 app.js 中的 LOCAL_BASE 转发
  merchantId: 27, // 商户ID
  customerServiceType: 'QW' // 客服类型，QW为企业微信，否则为小程序的默认客服
}