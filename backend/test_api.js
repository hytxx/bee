const http = require('http')

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://localhost:3000' + path, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try { resolve(JSON.parse(data)) } catch(e) { resolve(data) }
      })
    }).on('error', reject)
  })
}

function post(path, body) {
  return new Promise((resolve, reject) => {
    const postData = Object.keys(body).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(body[k])).join('&')
    const req = http.request({
      hostname: 'localhost', port: 3000, path: path, method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(postData) }
    }, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try { resolve(JSON.parse(data)) } catch(e) { resolve(data) }
      })
    })
    req.on('error', reject)
    req.write(postData)
    req.end()
  })
}

async function test() {
  let passed = 0
  let failed = 0

  function check(name, res, expectCode = 0) {
    if (res.code === expectCode) {
      console.log('  PASS |', name, '| code:', res.code)
      passed++
    } else {
      console.log('  FAIL |', name, '| code:', res.code, '| msg:', res.msg)
      failed++
    }
  }

  console.log('=== 1. Config ===')
  const config = await get('/config/values?keys=mallName,shopMod')
  check('config/values', config)
  console.log('       keys:', config.data?.length)

  const configVal = await get('/config/value?key=mallName')
  check('config/value', configVal)

  console.log('\n=== 2. Banner ===')
  const banners = await get('/banner/list')
  check('banner/list', banners)
  console.log('       count:', banners.data?.length)

  console.log('\n=== 3. Category ===')
  const categories = await get('/shop/goods/category/all')
  check('shop/goods/category/all', categories)
  console.log('       count:', categories.data?.length)

  const catInfo = await get('/shop/goods/category/info?id=1')
  check('shop/goods/category/info', catInfo)

  console.log('\n=== 4. Goods ===')
  const goods = await post('/shop/goods/list/v2', { categoryId: '0', page: '1', pageSize: '10' })
  check('shop/goods/list/v2', goods)
  console.log('       count:', goods.data?.result?.length, '| total:', goods.data?.totalRow)

  const detail = await get('/shop/goods/detail?id=1')
  check('shop/goods/detail', detail)

  const price = await post('/shop/goods/price', { goodsId: '1' })
  check('shop/goods/price', price)

  const addition = await get('/shop/goods/goodsAddition?goodsId=1')
  check('shop/goods/goodsAddition', addition)

  const timesSchedule = await post('/shop/goods/times/schedule', { goodsId: '1' })
  check('shop/goods/times/schedule', timesSchedule)

  console.log('\n=== 5. User ===')
  const login = await post('/user/wxapp/login', { code: 'test_code' })
  const token = login.data?.token || 'test_token_001'
  check('user/wxapp/login', login)

  const userDetail = await get('/user/detail?token=' + token)
  check('user/detail', userDetail)

  const userAmount = await get('/user/amount?token=' + token)
  check('user/amount', userAmount)

  const checkToken = await get('/user/check-token?token=' + token)
  check('user/check-token', checkToken)

  const dynamicCode = await get('/user/dynamicUserCode?token=' + token)
  check('user/dynamicUserCode', dynamicCode)

  const randomNick = await get('/user/randomNick')
  check('user/randomNick', randomNick)

  const levels = await post('/user/level/list', {})
  check('user/level/list (POST)', levels)
  console.log('       count:', levels.data?.length)

  const bindMobile = await post('/user/wxapp/bindMobile', { token, mobile: '13800138000' })
  check('user/wxapp/bindMobile', bindMobile)

  const bindOpenid = await post('/user/wxapp/bindOpenid', { token, code: 'test' })
  check('user/wxapp/bindOpenid', bindOpenid)

  const bindOpenidV2 = await post('/user/wxapp/bindOpenid/v2', { token, code: 'test' })
  check('user/wxapp/bindOpenid/v2', bindOpenidV2)

  const modify = await post('/user/modify', { token, nick: '新昵称' })
  check('user/modify', modify)

  console.log('\n=== 6. Shop ===')
  const shops = await post('/shop/subshop/list', {})
  check('shop/subshop/list', shops)
  console.log('       count:', shops.data?.length)

  const shopDetail = await get('/shop/subshop/detail/v2?id=1&token=' + token)
  check('shop/subshop/detail/v2', shopDetail)

  const pickPoints = await post('/shop/subshop/pickPoints', {})
  check('shop/subshop/pickPoints', pickPoints)

  console.log('\n=== 7. Shopping Cart ===')
  const cartInfo = await get('/shopping-cart/info?token=' + token)
  check('shopping-cart/info', cartInfo)

  const cartAdd = await post('/shopping-cart/add', { token, goodsId: '1', number: '2' })
  check('shopping-cart/add', cartAdd)

  const cartSelect = await post('/shopping-cart/select', { token, key: '1', selected: '1' })
  check('shopping-cart/select', cartSelect)

  const cartModify = await post('/shopping-cart/modifyNumber', { token, key: '1', number: '3' })
  check('shopping-cart/modifyNumber', cartModify)

  const cartRemove = await post('/shopping-cart/remove', { token, key: '1' })
  check('shopping-cart/remove', cartRemove)

  const cartEmpty = await post('/shopping-cart/empty', { token })
  check('shopping-cart/empty', cartEmpty)

  console.log('\n=== 8. Order ===')
  const orderCreate = await post('/order/create', { token, goodsJsonStr: '[{"goodsId":1,"number":1}]', amount: '25', amountReal: '25' })
  check('order/create', orderCreate)
  const orderId = orderCreate.data?.id

  const orderList = await post('/order/list', { token })
  check('order/list', orderList)

  const orderDetail = await get('/order/detail?id=' + orderId + '&token=' + token)
  check('order/detail', orderDetail)

  const orderPay = await post('/order/pay', { token, orderId: String(orderId) })
  check('order/pay', orderPay)

  const orderDelivery = await post('/order/delivery', { token, orderId: String(orderId) })
  check('order/delivery', orderDelivery)

  const orderHx = await post('/order/hx', { hxNumber: orderDetail.data?.orderInfo?.hxNumber })
  check('order/hx', orderHx)

  console.log('\n=== 9. Refund ===')
  const refundInfo = await get('/order/refundApply/info?token=' + token + '&orderId=' + orderId)
  check('order/refundApply/info', refundInfo)

  const refundApply = await post('/order/refundApply/apply', { token, orderId: String(orderId), type: '1', reason: 'test' })
  check('order/refundApply/apply', refundApply)

  const refundCancel = await post('/order/refundApply/cancel', { token, orderId: String(orderId) })
  check('order/refundApply/cancel', refundCancel)

  const refundLogistics = await post('/order/refundApply/setBackLogistics', { token, orderId: String(orderId), shipperName: 'SF', trackingNumber: '1234567890' })
  check('order/refundApply/setBackLogistics', refundLogistics)

  console.log('\n=== 10. Discounts ===')
  const discounts = await get('/discounts/list')
  check('discounts/list', discounts)

  const discountDetail = await get('/discounts/detail?id=1')
  check('discounts/detail', discountDetail)

  const discountStats = await get('/discounts/statistics?token=' + token)
  check('discounts/statistics', discountStats)

  const myCoupons = await post('/discounts/my', { token })
  check('discounts/my', myCoupons)

  const fetchCoupons = await post('/discounts/fetch', { token, id: '1' })
  check('discounts/fetch', fetchCoupons)

  console.log('\n=== 11. Notice ===')
  const noticeLast = await get('/notice/last-one')
  check('notice/last-one', noticeLast)

  const noticeDetail = await get('/notice/detail?id=1')
  check('notice/detail', noticeDetail)

  console.log('\n=== 12. Queue ===')
  const queueTypes = await get('/queuing/types')
  check('queuing/types', queueTypes)

  const queueMy = await get('/queuing/my?token=' + token)
  check('queuing/my', queueMy)

  const queueGet = await post('/queuing/get', { token, typeId: '1' })
  check('queuing/get', queueGet)

  console.log('\n=== 13. Score ===')
  const scoreSign = await post('/score/sign', { token })
  check('score/sign', scoreSign)

  const scoreSignLogs = await post('/score/sign/logs', { token })
  check('score/sign/logs', scoreSignLogs)

  const scoreLogs = await post('/score/logs', { token })
  check('score/logs', scoreLogs)

  console.log('\n=== 14. Pay ===')
  const payBillDiscounts = await get('/payBill/discounts')
  check('payBill/discounts', payBillDiscounts)

  const payBill = await post('/payBill/pay', { token, money: '10' })
  check('payBill/pay', payBill)

  const payLogs = await post('/user/payLogs', { token })
  check('user/payLogs', payLogs)

  const rechargeRules = await get('/user/recharge/send/rule')
  check('user/recharge/send/rule', rechargeRules)

  const wxPay = await post('/pay/wx/wxapp', { token })
  check('pay/wx/wxapp', wxPay)

  const alipayQrcode = await post('/pay/alipay/gate/qrcode', { token })
  check('pay/alipay/gate/qrcode', alipayQrcode)

  console.log('\n=== 15. Card ===')
  const cardMy = await get('/card/my?token=' + token)
  check('card/my', cardMy)

  console.log('\n=== 16. Address ===')
  const addrList = await post('/user/shipping-address/list/v2', { token })
  check('user/shipping-address/list/v2', addrList)

  const addrDefault = await get('/user/shipping-address/default/v2?token=' + token)
  check('user/shipping-address/default/v2', addrDefault)

  console.log('\n=== 17. Region ===')
  const province = await get('/region/province')
  check('region/province', province)

  const city = await get('/region/child?pid=440000')
  check('region/child', city)

  console.log('\n=== 18. Misc ===')
  const cmsPage = await get('/cms/page/info/v2')
  check('cms/page/info/v2', cmsPage)

  const feeList = await get('/fee/peisong/list')
  check('fee/peisong/list', feeList)

  const cyToken = await post('/cyTable/token', { id: '1', k: 'test' })
  check('cyTable/token', cyToken)

  const gpsDistance = await post('/common/map/qq/distance', {})
  check('common/map/qq/distance', gpsDistance)

  console.log('\n========================================')
  console.log('  Total: ' + (passed + failed) + ' | Passed: ' + passed + ' | Failed: ' + failed)
  console.log('========================================')
}

test().catch(e => console.error('Test failed:', e.message))