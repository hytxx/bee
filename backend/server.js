const express = require('express')
const cors = require('cors')
const multer = require('multer')
const path = require('path')
const crypto = require('crypto')
const { db, dbPromise, initDB, seedData } = require('./db')

const PORT = process.env.PORT || 3000

dbPromise.then(() => {
initDB()
seedData()

const app = express()

const upload = multer({ dest: path.join(__dirname, 'uploads') })

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/images', express.static(path.join(__dirname, '..', 'images')))

const ok = (data, msg = 'success') => ({ code: 0, data, msg })
const fail = (msg, code = 700) => ({ code, msg })

function authToken(req, res, next) {
  const token = req.body.token || req.query.token || req.get('X-Token')
  if (!token) return next()
  const user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  req.user = user || null
  next()
}

function requireAuth(req, res, next) {
  const token = req.body.token || req.query.token || req.get('X-Token')
  if (!token) return res.json(fail('请先登录'))
  const user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  if (!user) return res.json(fail('登录已失效', 10000))
  req.user = user
  next()
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex')
}

app.use(authToken)

// ==================== 用户 API ====================

app.post('/user/wxapp/login', (req, res) => {
  const { code } = req.body
  let user = db.prepare('SELECT * FROM users WHERE openid = ?').get(code || 'wx_login_default')
  if (!user) {
    const token = generateToken()
    db.prepare('INSERT INTO users (openid, nick, token) VALUES (?, ?, ?)').run(code || 'wx_login_default', '新用户' + Date.now().toString(36), token)
    user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  }
  res.json(ok({ token: user.token, uid: user.id }))
})

app.post('/user/wxapp/authorize', (req, res) => {
  const { code, referrer } = req.body
  const token = generateToken()
  db.prepare('INSERT INTO users (openid, nick, token) VALUES (?, ?, ?)').run(code || 'wx_auth_default', '新用户' + Date.now().toString(36), token)
  const user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  if (referrer) {
    db.prepare('INSERT INTO score_logs (uid, type, score, remark) VALUES (?, ?, ?, ?)').run(user.id, 'invite', 50, '邀请新用户奖励')
  }
  res.json(ok({ token: user.token, uid: user.id }))
})

app.post('/user/wxappService/login', (req, res) => {
  const { code } = req.body
  let user = db.prepare('SELECT * FROM users WHERE openid = ?').get(code || 'wx_service_login')
  if (!user) {
    const token = generateToken()
    db.prepare('INSERT INTO users (openid, nick, token) VALUES (?, ?, ?)').run(code || 'wx_service_login', '新用户' + Date.now().toString(36), token)
    user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  }
  res.json(ok({ token: user.token, uid: user.id }))
})

app.post('/user/wxappService/authorize', (req, res) => {
  const { code, referrer } = req.body
  const token = generateToken()
  db.prepare('INSERT INTO users (openid, nick, token) VALUES (?, ?, ?)').run(code || 'wx_service_auth', '新用户' + Date.now().toString(36), token)
  const user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  if (referrer) {
    db.prepare('INSERT INTO score_logs (uid, type, score, remark) VALUES (?, ?, ?, ?)').run(user.id, 'invite', 50, '邀请新用户奖励')
  }
  res.json(ok({ token: user.token, uid: user.id }))
})

app.post('/score/share/wxa/group', (req, res) => {
  res.json(ok({}))
})

app.get('/user/check-token', (req, res) => {
  const { token } = req.query
  const user = db.prepare('SELECT * FROM users WHERE token = ?').get(token)
  if (!user) return res.json(fail('token失效'))
  res.json(ok({ uid: user.id }))
})

app.get('/user/detail', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  res.json(ok({
    base: {
      id: req.user.id,
      nick: req.user.nick,
      avatarUrl: req.user.avatar_url,
      mobile: req.user.mobile,
      dateAdd: req.user.created_at
    }
  }))
})

app.get('/user/amount', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  res.json(ok({
    balance: req.user.balance,
    score: req.user.score,
    freeze: 0,
    fxCommisionPaying: 0,
    growth: 0,
    tiXianProgress: 0
  }))
})

app.post('/user/wxapp/bindMobile', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  const { mobile } = req.body
  if (mobile) {
    db.prepare('UPDATE users SET mobile = ?, updated_at = datetime("now","localtime") WHERE id = ?').run(mobile, req.user.id)
  }
  res.json(ok({}))
})

app.post('/user/modify', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  const { nick, avatarUrl, mobile } = req.body
  if (nick) db.prepare('UPDATE users SET nick = ?, updated_at = datetime("now","localtime") WHERE id = ?').run(nick, req.user.id)
  if (avatarUrl) db.prepare('UPDATE users SET avatar_url = ?, updated_at = datetime("now","localtime") WHERE id = ?').run(avatarUrl, req.user.id)
  if (mobile) db.prepare('UPDATE users SET mobile = ?, updated_at = datetime("now","localtime") WHERE id = ?').run(mobile, req.user.id)
  res.json(ok({}))
})

app.post('/user/bindSeller', (req, res) => {
  res.json(ok({}))
})

app.get('/user/dynamicCode', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  res.json(ok({ code: Date.now().toString(36).toUpperCase() }))
})

app.get('/user/level/list', (req, res) => {
  const levels = db.prepare('SELECT * FROM user_levels ORDER BY min_growth ASC').all()
  res.json(ok(levels))
})

app.get('/user/randomNick', (req, res) => {
  const nicks = ['美食达人', '吃货一枚', '甜品控', '咖啡爱好者', '奶茶星人', '火锅英雄', '小吃货', '美食评论家', '厨房小白', '烹饪大师']
  res.json(ok(nicks[Math.floor(Math.random() * nicks.length)]))
})

// ==================== 门店 API ====================

app.get('/shop/sub/detail', requireAuth, (req, res) => {
  const { id } = req.query
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(id || 1)
  if (!shop) return res.json(fail('门店不存在'))
  res.json(ok({
    info: shop
  }))
})

app.post('/shop/sub/apply', (req, res) => {
  res.json(ok({}))
})

app.post('/shop/list', (req, res) => {
  const shops = db.prepare('SELECT * FROM shops').all()
  res.json(ok(shops))
})

app.post('/shop/pickPoints', (req, res) => {
  const shops = db.prepare('SELECT * FROM shops').all().map(s => ({
    ...s,
    id: s.id,
    name: s.name,
    address: s.address,
    latitude: s.lat,
    longitude: s.lng
  }))
  res.json(ok(shops))
})

// ==================== 商品 API ====================

app.get('/shop/goods/category/all', (req, res) => {
  const { shopId } = req.query
  let query = 'SELECT * FROM goods_category'
  const params = []
  if (shopId) {
    query += ' WHERE shop_id = ?'
    params.push(shopId)
  }
  query += ' ORDER BY sort ASC'
  const categories = db.prepare(query).all(...params)
  res.json(ok(categories))
})

app.get('/shop/goods/category/info', (req, res) => {
  const category = db.prepare('SELECT * FROM goods_category WHERE id = ?').get(req.query.id)
  res.json(ok(category || {}))
})

app.post('/shop/goods/list/v2', (req, res) => {
  const { categoryId, name, page = 1, pageSize = 20, orderBy, shopId } = req.body
  let query = 'SELECT * FROM goods WHERE status = 1'
  const params = []
  if (categoryId && categoryId != '0' && categoryId != 0) { query += ' AND category_id = ?'; params.push(categoryId) }
  if (name) { query += ' AND name LIKE ?'; params.push('%' + name + '%') }
  if (shopId) { query += ' AND shop_id = ?'; params.push(shopId) }
  query += ' ORDER BY sort ASC'
  const offset = (page - 1) * pageSize
  const total = db.prepare(query.replace('SELECT *', 'SELECT COUNT(*) as c')).get(...params).c
  const goods = db.prepare(query + ' LIMIT ? OFFSET ?').all(...params, pageSize, offset)
  res.json(ok({
    result: goods,
    totalPage: Math.ceil(total / pageSize),
    totalRow: total
  }))
})

app.get('/shop/goods/detail', (req, res) => {
  const { id, token } = req.query
  const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(id)
  if (!goods) return res.json(fail('商品不存在'))
  const properties = db.prepare('SELECT * FROM goods_property WHERE goods_id = ?').all(id)
  const skus = db.prepare('SELECT * FROM goods_sku WHERE goods_id = ?').all(id)
  res.json(ok({
    basicInfo: goods,
    properties: properties.map(p => ({ ...p, childs: JSON.parse(p.childs || '[]') })),
    skus
  }))
})

app.get('/shop/goods/goodsAddition', (req, res) => {
  const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(req.query.goodsId)
  res.json(ok(goods ? JSON.parse(goods.addition || '[]') : []))
})

app.get('/shop/goods/timesSchedule', (req, res) => {
  const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(req.query.goodsId)
  res.json(ok(goods ? JSON.parse(goods.time_schedule || '[]') : []))
})

app.post('/shop/goods/price', (req, res) => {
  const { goodsId, propertyChildIds } = req.body
  const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(goodsId)
  if (!goods) return res.json(fail('商品不存在'))
  if (propertyChildIds) {
    const sku = db.prepare("SELECT * FROM goods_sku WHERE goods_id = ? AND property_child_ids = ?").get(goodsId, propertyChildIds)
    if (sku) return res.json(ok({ price: sku.price, stock: sku.stock }))
  }
  res.json(ok({ price: goods.price, stock: goods.stock }))
})

// ==================== 购物车 API ====================

app.get('/shopping-cart/info', requireAuth, (req, res) => {
  const items = db.prepare('SELECT * FROM shipping_cart WHERE token = ?').all(req.user.token)
  const goodsMap = {}
  for (const item of items) {
    const goods = db.prepare('SELECT id, name, pic, price, stock FROM goods WHERE id = ?').get(item.goods_id)
    if (goods) {
      goods.number = item.number
      goods.sku = JSON.parse(item.sku || '[]')
      goods.addition = JSON.parse(item.addition || '[]')
      goods.key = item.id
      goods.selected = item.selected
      goodsMap[goods.id] = goods
    }
  }
  res.json(ok({
    items: Object.values(goodsMap),
    goodsMap
  }))
})

app.post('/shopping-cart/add', requireAuth, (req, res) => {
  const { goodsId, number = 1, sku = '[]', addition = '[]' } = req.body
  const existing = db.prepare('SELECT * FROM shipping_cart WHERE token = ? AND goods_id = ? AND sku = ?').get(req.user.token, goodsId, JSON.stringify(sku))
  if (existing) {
    db.prepare('UPDATE shipping_cart SET number = number + ? WHERE id = ?').run(number, existing.id)
  } else {
    db.prepare('INSERT INTO shipping_cart (token, goods_id, number, sku, addition) VALUES (?, ?, ?, ?, ?)').run(req.user.token, goodsId, number, JSON.stringify(sku), JSON.stringify(addition))
  }
  res.json(ok({}))
})

app.post('/shopping-cart/modifyNumber', requireAuth, (req, res) => {
  const { key, number } = req.body
  db.prepare('UPDATE shipping_cart SET number = ? WHERE id = ? AND token = ?').run(number, key, req.user.token)
  res.json(ok({}))
})

app.post('/shopping-cart/remove', requireAuth, (req, res) => {
  const { key } = req.body
  db.prepare('DELETE FROM shipping_cart WHERE id = ? AND token = ?').run(key, req.user.token)
  res.json(ok({}))
})

app.post('/shopping-cart/empty', requireAuth, (req, res) => {
  db.prepare('DELETE FROM shipping_cart WHERE token = ?').run(req.user.token)
  res.json(ok({}))
})

app.post('/shopping-cart/selected', requireAuth, (req, res) => {
  const { key, selected } = req.body
  db.prepare('UPDATE shipping_cart SET selected = ? WHERE id = ? AND token = ?').run(selected, key, req.user.token)
  res.json(ok({}))
})

// ==================== 订单 API ====================

app.post('/order/create', requireAuth, (req, res) => {
  const { goodsJsonStr, amount, amountReal, peisongType = 'zq', score = 0, couponId, cardId, shopId, remark, addressData, calculateNo } = req.body
  const goodsList = JSON.parse(goodsJsonStr || '[]')
  const orderId = Date.now()
  const hxNumber = 'BH' + orderId.toString(36).toUpperCase()

  let totalAmount = 0
  const goodsMap = {}
  for (const g of goodsList) {
    const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(g.goodsId)
    if (goods) {
      totalAmount += (goods.price * (g.number || 1))
      goodsMap[g.goodsId] = { ...goods, number: g.number || 1 }
    }
  }

  db.prepare(`INSERT INTO orders (id, uid, token, status, status_str, amount, amount_real, score_deduction, goods_json_str, goods_map, remark, address_data, peisong_type, coupon_id, card_id, hx_number, shop_id, peisong_fee)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    orderId, req.user.id, req.user.token, 0, '待付款',
    amount || totalAmount, amountReal || totalAmount, score || 0,
    goodsJsonStr, JSON.stringify(goodsMap), remark || '', addressData || '{}',
    peisongType, couponId || 0, cardId || 0, hxNumber, shopId || 1, 0
  )

  db.prepare('DELETE FROM shipping_cart WHERE token = ?').run(req.user.token)
  res.json(ok({ id: orderId }))
})

app.post('/order/list', requireAuth, (req, res) => {
  const { type, statusBatch, page = 1, pageSize = 20 } = req.body
  let query = 'SELECT * FROM orders WHERE uid = ?'
  const params = [req.user.id]

  if (statusBatch) {
    const statuses = statusBatch.split(',').filter(Boolean)
    if (statuses.length > 0) {
      query += ' AND status IN (' + statuses.map(() => '?').join(',') + ')'
      params.push(...statuses)
    }
  }

  query += ' ORDER BY id DESC'
  const total = db.prepare(query.replace('SELECT *', 'SELECT COUNT(*) as c')).get(...params).c
  const orders = db.prepare(query + ' LIMIT ? OFFSET ?').all(...params, pageSize, (page - 1) * pageSize)

  const goodsMap = {}
  const logisticsMap = {}
  for (const order of orders) {
    goodsMap[order.id] = JSON.parse(order.goods_map || '{}')
  }
  res.json(ok({ orderList: orders, goodsMap, logisticsMap, totalPage: Math.ceil(total / pageSize), totalRow: total }))
})

app.get('/order/detail', requireAuth, (req, res) => {
  const { id, hxNumber } = req.query
  let order
  if (hxNumber) {
    order = db.prepare('SELECT * FROM orders WHERE hx_number = ?').get(hxNumber)
  } else {
    order = db.prepare('SELECT * FROM orders WHERE id = ? AND uid = ?').get(id, req.user.id)
  }
  if (!order) return res.json(fail('订单不存在'))
  res.json(ok({
    orderInfo: order,
    goodsMap: JSON.parse(order.goods_map || '{}'),
    logistics: {}
  }))
})

app.post('/order/pay', requireAuth, (req, res) => {
  const { orderId } = req.body
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND uid = ?').get(orderId, req.user.id)
  if (!order) return res.json(fail('订单不存在'))
  const user = req.user
  if (user.balance < order.amount_real) {
    return res.json(fail('余额不足'))
  }
  db.prepare('UPDATE users SET balance = balance - ?, updated_at = datetime("now","localtime") WHERE id = ?').run(order.amount_real, user.id)
  db.prepare('UPDATE orders SET status = 1, status_str = ?, is_paid = 1, paid_at = datetime("now","localtime"), updated_at = datetime("now","localtime") WHERE id = ?').run('待取餐', orderId)
  db.prepare('INSERT INTO pay_logs (uid, type, money, remark) VALUES (?, ?, ?, ?)').run(user.id, 'order', order.amount_real, '支付订单' + orderId)
  res.json(ok({}))
})

app.post('/order/close', requireAuth, (req, res) => {
  const { orderId } = req.body
  db.prepare('UPDATE orders SET status = -1, status_str = ?, updated_at = datetime("now","localtime") WHERE id = ? AND uid = ?').run('已关闭', orderId, req.user.id)
  res.json(ok({}))
})

app.post('/order/delete', requireAuth, (req, res) => {
  const { orderId } = req.body
  db.prepare('DELETE FROM orders WHERE id = ? AND uid = ?').run(orderId, req.user.id)
  res.json(ok({}))
})

app.post('/order/delivery', requireAuth, (req, res) => {
  const { orderId } = req.body
  db.prepare('UPDATE orders SET status = 3, status_str = ?, updated_at = datetime("now","localtime") WHERE id = ?').run('已完成', orderId)
  res.json(ok({}))
})

app.post('/order/reputation', requireAuth, (req, res) => {
  const { orderId, reputations } = req.body
  if (reputations) {
    for (const r of JSON.parse(reputations)) {
      db.prepare('INSERT INTO comments (uid, type, ref_id, content, stars) VALUES (?, ?, ?, ?, ?)').run(req.user.id, 'order', orderId, r.remark || '', r.reputation || 5)
    }
  }
  res.json(ok({}))
})

app.post('/order/hx', (req, res) => {
  const { hxNumber } = req.body
  const order = db.prepare('SELECT * FROM orders WHERE hx_number = ?').get(hxNumber)
  if (!order) return res.json(fail('订单不存在'))
  res.json(ok({
    orderInfo: order,
    goodsMap: JSON.parse(order.goods_map || '{}'),
    logistics: {}
  }))
})

// ==================== 优惠券 API ====================

app.get('/discounts/list', (req, res) => {
  const coupons = db.prepare('SELECT * FROM coupons WHERE status = 1').all()
  res.json(ok(coupons))
})

app.get('/discounts/detail', (req, res) => {
  const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.query.id)
  res.json(ok(coupon || {}))
})

app.get('/discounts/statistics', requireAuth, (req, res) => {
  const canUse = db.prepare('SELECT COUNT(*) as c FROM user_coupons WHERE uid = ? AND status = 0').get(req.user.id).c
  res.json(ok({ canUse, canNotUse: 0 }))
})

app.post('/discounts/my', requireAuth, (req, res) => {
  const { status } = req.body
  let query = 'SELECT uc.*, c.name, c.amount, c.min_amount, c.expire_days FROM user_coupons uc LEFT JOIN coupons c ON uc.coupon_id = c.id WHERE uc.uid = ?'
  const params = [req.user.id]
  if (status !== undefined) { query += ' AND uc.status = ?'; params.push(status) }
  const list = db.prepare(query).all(...params)
  res.json(ok(list))
})

app.post('/discounts/fetch', requireAuth, (req, res) => {
  const { id } = req.body
  const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id)
  if (!coupon) return res.json(fail('优惠券不存在'))
  const days = coupon.expire_days || 30
  db.prepare('INSERT INTO user_coupons (uid, coupon_id, expire_at) VALUES (?, ?, datetime("now","localtime","+' + days + ' days"))').run(req.user.id, coupon.id)
  res.json(ok({}))
})

app.post('/discounts/exchange', requireAuth, (req, res) => {
  res.json(ok({}))
})

// ==================== Banner API ====================

app.get('/banner/list', (req, res) => {
  const banners = db.prepare('SELECT * FROM banners WHERE status = 1 ORDER BY sort ASC').all()
  res.json(ok(banners.map(b => ({
    id: b.id,
    title: b.title,
    picUrl: b.pic_url,
    type: b.link_type,
    businessId: b.link_value
  }))))
})

// ==================== 公告 API ====================

app.get('/notice/last-one', (req, res) => {
  const notice = db.prepare('SELECT * FROM notices WHERE status = 1 ORDER BY id DESC LIMIT 1').get()
  res.json(ok(notice || null))
})

app.get('/notice/detail', (req, res) => {
  const notice = db.prepare('SELECT * FROM notices WHERE id = ?').get(req.query.id)
  res.json(ok(notice || {}))
})

// ==================== 收货地址 API ====================

app.post('/user/shipping-address/list/v2', requireAuth, (req, res) => {
  const list = db.prepare('SELECT * FROM shipping_address WHERE uid = ? ORDER BY is_default DESC').all(req.user.id)
  res.json(ok(list))
})

app.get('/user/shipping-address/default/v2', requireAuth, (req, res) => {
  const addr = db.prepare('SELECT * FROM shipping_address WHERE uid = ? AND is_default = 1 LIMIT 1').get(req.user.id)
  res.json(ok(addr || null))
})

app.get('/user/shipping-address/detail/v2', requireAuth, (req, res) => {
  const addr = db.prepare('SELECT * FROM shipping_address WHERE id = ?').get(req.query.id)
  res.json(ok(addr || {}))
})

app.post('/user/shipping-address/add', requireAuth, (req, res) => {
  const { name, mobile, provinceId, cityId, districtId, address, code, isDefault, latitude, longitude } = req.body
  if (isDefault) {
    db.prepare('UPDATE shipping_address SET is_default = 0 WHERE uid = ?').run(req.user.id)
  }
  db.prepare('INSERT INTO shipping_address (uid, token, name, mobile, province_id, city_id, district_id, address, code, is_default, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(req.user.id, req.user.token, name, mobile, provinceId, cityId, districtId, address, code, isDefault ? 1 : 0, latitude, longitude)
  res.json(ok({}))
})

app.post('/user/shipping-address/update', requireAuth, (req, res) => {
  const { id, name, mobile, provinceId, cityId, districtId, address, code, isDefault, latitude, longitude } = req.body
  if (isDefault) {
    db.prepare('UPDATE shipping_address SET is_default = 0 WHERE uid = ?').run(req.user.id)
  }
  db.prepare('UPDATE shipping_address SET name=?, mobile=?, province_id=?, city_id=?, district_id=?, address=?, code=?, is_default=?, latitude=?, longitude=? WHERE id=? AND uid=?').run(name, mobile, provinceId, cityId, districtId, address, code, isDefault ? 1 : 0, latitude, longitude, id, req.user.id)
  res.json(ok({}))
})

app.post('/user/shipping-address/delete', requireAuth, (req, res) => {
  db.prepare('DELETE FROM shipping_address WHERE id = ? AND uid = ?').run(req.body.id, req.user.id)
  res.json(ok({}))
})

// ==================== 地区 API ====================

const provinces = [
  { id: '110000', name: '北京市' }, { id: '120000', name: '天津市' },
  { id: '310000', name: '上海市' }, { id: '440000', name: '广东省' },
  { id: '330000', name: '浙江省' }, { id: '320000', name: '江苏省' }
]
const cities = {
  '440000': [{ id: '440100', name: '广州市' }, { id: '440300', name: '深圳市' }, { id: '440600', name: '佛山市' }, { id: '441900', name: '东莞市' }],
  '330000': [{ id: '330100', name: '杭州市' }, { id: '330200', name: '宁波市' }],
  '320000': [{ id: '320100', name: '南京市' }, { id: '320500', name: '苏州市' }],
  '310000': [{ id: '310100', name: '上海市' }],
  '110000': [{ id: '110100', name: '北京市' }],
  '120000': [{ id: '120100', name: '天津市' }]
}
const districts = {
  '440100': [{ id: '440103', name: '天河区' }, { id: '440105', name: '海珠区' }, { id: '440106', name: '越秀区' }, { id: '440111', name: '白云区' }],
  '440300': [{ id: '440305', name: '南山区' }, { id: '440306', name: '福田区' }, { id: '440307', name: '罗湖区' }]
}

app.get('/region/province', (req, res) => {
  res.json(ok(provinces))
})

app.get('/region/child', (req, res) => {
  const { pid } = req.query
  let result = cities[pid] || districts[pid] || []
  res.json(ok(result))
})

// ==================== 上传 API ====================

app.post('/upload/files', upload.single('upfile'), (req, res) => {
  if (!req.file) return res.json(fail('上传失败'))
  res.json(ok({
    url: 'http://localhost:' + PORT + '/uploads/' + req.file.filename,
    filename: req.file.originalname
  }))
})

// ==================== 支付/充值 API ====================

app.post('/pay/wx/wxapp', requireAuth, (req, res) => {
  res.json(ok({
    timeStamp: '', nonceStr: '', package: '', signType: '', paySign: ''
  }))
})

app.post('/pay/alipay/gate/qrcode', requireAuth, (req, res) => {
  res.json(ok({ qrcode: '{}' }))
})

app.post('/pay/bill', requireAuth, (req, res) => {
  const { money } = req.body
  const user = req.user
  if (user.balance < money) return res.json(fail('余额不足'))
  db.prepare('UPDATE users SET balance = balance - ?, updated_at = datetime("now","localtime") WHERE id = ?').run(money, user.id)
  db.prepare('INSERT INTO pay_logs (uid, type, money, remark) VALUES (?, ?, ?, ?)').run(user.id, 'paybill', money, '优惠买单')
  res.json(ok({}))
})

app.get('/pay/bill/discounts', (req, res) => {
  const rules = db.prepare('SELECT * FROM recharge_rules ORDER BY min_amount ASC').all()
  res.json(ok(rules))
})

app.get('/recharge/send/rules', (req, res) => {
  const rules = db.prepare('SELECT * FROM recharge_rules ORDER BY min_amount ASC').all()
  res.json(ok(rules))
})

app.post('/pay/logs', requireAuth, (req, res) => {
  const { page = 1, pageSize = 20 } = req.body
  const total = db.prepare('SELECT COUNT(*) as c FROM pay_logs WHERE uid = ?').get(req.user.id).c
  const list = db.prepare('SELECT * FROM pay_logs WHERE uid = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(req.user.id, pageSize, (page - 1) * pageSize)
  res.json(ok({ result: list, totalPage: Math.ceil(total / pageSize), totalRow: total }))
})

app.post('/user/cashLog/v2', requireAuth, (req, res) => {
  const { page = 1, pageSize = 20 } = req.body
  const total = db.prepare('SELECT COUNT(*) as c FROM pay_logs WHERE uid = ?').get(req.user.id).c
  const list = db.prepare('SELECT * FROM pay_logs WHERE uid = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(req.user.id, pageSize, (page - 1) * pageSize)
  res.json(ok({ result: list, totalPage: Math.ceil(total / pageSize), totalRow: total }))
})

// ==================== 积分 API ====================

app.post('/score/sign', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET score = score + 10, updated_at = datetime("now","localtime") WHERE id = ?').run(req.user.id)
  db.prepare('INSERT INTO score_logs (uid, type, score, remark) VALUES (?, ?, ?, ?)').run(req.user.id, 'sign', 10, '每日签到')
  res.json(ok({ score: 10 }))
})

app.post('/score/sign/logs', requireAuth, (req, res) => {
  const logs = db.prepare('SELECT * FROM score_logs WHERE uid = ? AND type = ? ORDER BY id DESC LIMIT 30').all(req.user.id, 'sign')
  res.json(ok(logs))
})

app.post('/score/logs', requireAuth, (req, res) => {
  const { page = 1, pageSize = 20 } = req.body
  const total = db.prepare('SELECT COUNT(*) as c FROM score_logs WHERE uid = ?').get(req.user.id).c
  const list = db.prepare('SELECT * FROM score_logs WHERE uid = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(req.user.id, pageSize, (page - 1) * pageSize)
  res.json(ok({ result: list, totalPage: Math.ceil(total / pageSize), totalRow: total }))
})

// ==================== 售后 API ====================

app.get('/order/refund/detail', requireAuth, (req, res) => {
  const { orderId } = req.query
  const refund = db.prepare('SELECT * FROM refund_apply WHERE order_id = ? AND uid = ? ORDER BY id DESC LIMIT 1').get(orderId, req.user.id)
  res.json(ok(refund ? [refund] : []))
})

app.post('/order/refund/apply', requireAuth, (req, res) => {
  const { orderId, type, reason, amount, picUrls, remark } = req.body
  db.prepare('INSERT INTO refund_apply (order_id, uid, type, reason, amount, pic_urls, remark) VALUES (?, ?, ?, ?, ?, ?, ?)').run(orderId, req.user.id, type, reason, amount, JSON.stringify(picUrls || []), remark)
  res.json(ok({}))
})

app.post('/order/refund/cancel', requireAuth, (req, res) => {
  db.prepare('UPDATE refund_apply SET status = -1 WHERE order_id = ? AND uid = ?').run(req.body.orderId, req.user.id)
  res.json(ok({}))
})

app.post('/order/refund/logistics/set', requireAuth, (req, res) => {
  const { orderId, shipperName, trackingNumber } = req.body
  db.prepare('UPDATE refund_apply SET shipper_name = ?, tracking_number = ?, logistics_status = ? WHERE order_id = ? AND uid = ?').run(shipperName, trackingNumber, '1', orderId, req.user.id)
  res.json(ok({}))
})

// ==================== 排队 API ====================

app.get('/queuing/types', (req, res) => {
  const types = db.prepare('SELECT * FROM queue_types WHERE status = 1').all()
  res.json(ok(types))
})

app.post('/queuing/get', requireAuth, (req, res) => {
  const { typeId } = req.body
  const max = db.prepare('SELECT MAX(number) as m FROM queue_records WHERE type_id = ?').get(typeId)
  const number = (max.m || 0) + 1
  db.prepare('INSERT INTO queue_records (type_id, uid, number) VALUES (?, ?, ?)').run(typeId, req.user.id, number)
  db.prepare('UPDATE queue_types SET current_number = ? WHERE id = ?').run(number, typeId)
  res.json(ok({ number }))
})

app.get('/queuing/my', requireAuth, (req, res) => {
  const records = db.prepare('SELECT qr.*, qt.name as type_name FROM queue_records qr LEFT JOIN queue_types qt ON qr.type_id = qt.id WHERE qr.uid = ? AND qr.status = 0 ORDER BY qr.id DESC').all(req.user.id)
  res.json(ok(records))
})

// ==================== 会员卡 API ====================

app.post('/card/list', (req, res) => {
  res.json(ok([]))
})

app.get('/card/my/list', requireAuth, (req, res) => {
  const cards = db.prepare('SELECT * FROM user_cards WHERE uid = ? AND status = 1').all(req.user.id)
  res.json(ok(cards))
})

app.post('/card/my/logs', requireAuth, (req, res) => {
  res.json(ok([]))
})

app.post('/card/share/open', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.post('/card/share/close', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.post('/card/share/fetch', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.post('/card/exchange/pwd', requireAuth, (req, res) => {
  res.json(ok({}))
})

// ==================== 预订 API ====================

app.post('/yuyue/join', requireAuth, (req, res) => {
  res.json(ok({}))
})

// ==================== 砍价 API ====================

app.get('/shop/goods/kanjia/set/v2', (req, res) => {
  res.json(ok(null))
})

app.post('/shop/goods/kanjia/join', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.get('/shop/goods/kanjia/info', (req, res) => {
  res.json(ok(null))
})

app.post('/shop/goods/kanjia/help', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.get('/shop/goods/kanjia/myHelp', requireAuth, (req, res) => {
  res.json(ok(null))
})

// ==================== 拼团 API ====================

app.get('/shop/goods/pingtuan/set', (req, res) => {
  res.json(ok(null))
})

app.post('/shop/goods/pingtuan/open', requireAuth, (req, res) => {
  res.json(ok({}))
})

app.get('/shop/goods/pingtuan/joiner', (req, res) => {
  res.json(ok([]))
})

// ==================== 评价 API ====================

app.post('/comment/add', requireAuth, (req, res) => {
  const { type, refId, content, pics, stars } = req.body
  db.prepare('INSERT INTO comments (uid, type, ref_id, content, pics, stars) VALUES (?, ?, ?, ?, ?, ?)').run(req.user.id, type, refId, content, JSON.stringify(pics || []), stars || 5)
  res.json(ok({}))
})

// ==================== CMS 页面 API ====================

app.get('/cms/page', (req, res) => {
  res.json(ok({ title: '关于我们', content: '<p>Bee厨房，专注于为顾客提供高品质的餐饮服务。</p>' }))
})

// ==================== 媒体 API ====================

app.get('/media/video/detail', (req, res) => {
  res.json(ok({}))
})

// ==================== 小程序码 API ====================

app.post('/wxa/qrcode', (req, res) => {
  res.json(ok({}))
})

// ==================== 通用 API ====================

app.post('/common/map/qq/distance', (req, res) => {
  res.json(ok({ distance: 1.5 }))
})

app.get('/config/values', (req, res) => {
  const { keys } = req.query
  const keyList = (keys || '').split(',')
  const result = []
  for (const key of keyList) {
    const cfg = db.prepare('SELECT * FROM config WHERE key = ?').get(key.trim())
    result.push(cfg || { key: key.trim(), value: '' })
  }
  res.json(ok(result))
})

app.get('/config/value', (req, res) => {
  const cfg = db.prepare('SELECT * FROM config WHERE key = ?').get(req.query.key)
  res.json(ok(cfg ? cfg.value : ''))
})

// ==================== 餐桌扫码 API ====================

app.get('/cy/table/token', (req, res) => {
  res.json(ok({ token: 'table_' + Date.now().toString(36), tableId: req.query.tableId || req.query.id }))
})

app.post('/cy/table/addOrder', requireAuth, (req, res) => {
  res.json(ok({}))
})

// ==================== 配送费 API ====================

app.get('/peison/fee/list', (req, res) => {
  res.json(ok([]))
})

// ==================== 路由别名：匹配WXAPI SDK原始URL路径 ====================

app.get('/shop/subshop/detail/v2', requireAuth, (req, res) => {
  const { id } = req.query
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(id || 1)
  if (!shop) return res.json(fail('门店不存在'))
  res.json(ok({ info: shop }))
})

app.post('/shop/subshop/list', (req, res) => {
  const shops = db.prepare('SELECT * FROM shops').all()
  res.json(ok(shops.map(s => ({ ...s, id: s.id, name: s.name, address: s.address, latitude: s.lat, longitude: s.lng }))))
})

app.post('/shop/subshop/pickPoints', (req, res) => {
  const shops = db.prepare('SELECT * FROM shops').all().map(s => ({
    ...s, id: s.id, name: s.name, address: s.address, latitude: s.lat, longitude: s.lng
  }))
  res.json(ok(shops))
})

app.get('/payBill/discounts', (req, res) => {
  const rules = db.prepare('SELECT * FROM recharge_rules ORDER BY min_amount ASC').all()
  res.json(ok(rules))
})

app.post('/payBill/pay', requireAuth, (req, res) => {
  const { money } = req.body
  const user = req.user
  if (user.balance < money) return res.json(fail('余额不足'))
  db.prepare('UPDATE users SET balance = balance - ?, updated_at = datetime("now","localtime") WHERE id = ?').run(money, user.id)
  db.prepare('INSERT INTO pay_logs (uid, type, money, remark) VALUES (?, ?, ?, ?)').run(user.id, 'paybill', money, '优惠买单')
  res.json(ok({}))
})

app.post('/user/payLogs', requireAuth, (req, res) => {
  const { page = 1, pageSize = 20 } = req.body
  const total = db.prepare('SELECT COUNT(*) as c FROM pay_logs WHERE uid = ?').get(req.user.id).c
  const list = db.prepare('SELECT * FROM pay_logs WHERE uid = ? ORDER BY id DESC LIMIT ? OFFSET ?').all(req.user.id, pageSize, (page - 1) * pageSize)
  res.json(ok({ result: list, totalPage: Math.ceil(total / pageSize), totalRow: total }))
})

app.get('/user/recharge/send/rule', (req, res) => {
  const rules = db.prepare('SELECT * FROM recharge_rules ORDER BY min_amount ASC').all()
  res.json(ok(rules))
})

app.get('/cms/page/info/v2', (req, res) => {
  res.json(ok({ title: '关于我们', content: '<p>Bee厨房，专注于为顾客提供高品质的餐饮服务。</p>' }))
})

app.post('/user/level/list', (req, res) => {
  const levels = db.prepare('SELECT * FROM user_levels ORDER BY min_growth ASC').all()
  res.json(ok(levels))
})

app.get('/user/dynamicUserCode', (req, res) => {
  if (!req.user) return res.json(fail('请先登录'))
  res.json(ok({ code: Date.now().toString(36).toUpperCase() }))
})

app.get('/order/refundApply/info', requireAuth, (req, res) => {
  const { orderId } = req.query
  const refund = db.prepare('SELECT * FROM refund_apply WHERE order_id = ? AND uid = ? ORDER BY id DESC LIMIT 1').get(orderId, req.user.id)
  res.json(ok(refund ? [refund] : []))
})

app.post('/order/refundApply/apply', requireAuth, (req, res) => {
  const { orderId, type, reason, amount, picUrls, remark } = req.body
  db.prepare('INSERT INTO refund_apply (order_id, uid, type, reason, amount, pic_urls, remark) VALUES (?, ?, ?, ?, ?, ?, ?)').run(orderId, req.user.id, type, reason, amount, JSON.stringify(picUrls || []), remark)
  res.json(ok({}))
})

app.post('/order/refundApply/cancel', requireAuth, (req, res) => {
  db.prepare('UPDATE refund_apply SET status = -1 WHERE order_id = ? AND uid = ?').run(req.body.orderId, req.user.id)
  res.json(ok({}))
})

app.post('/order/refundApply/setBackLogistics', requireAuth, (req, res) => {
  const { orderId, shipperName, trackingNumber } = req.body
  db.prepare('UPDATE refund_apply SET shipper_name = ?, tracking_number = ?, logistics_status = ? WHERE order_id = ? AND uid = ?').run(shipperName, trackingNumber, '1', orderId, req.user.id)
  res.json(ok({}))
})

app.post('/shopping-cart/select', requireAuth, (req, res) => {
  const { key, selected } = req.body
  db.prepare('UPDATE shipping_cart SET selected = ? WHERE id = ? AND token = ?').run(selected, key, req.user.token)
  res.json(ok({}))
})

app.post('/user/wxapp/bindOpenid', (req, res) => {
  res.json(ok({}))
})

app.post('/user/wxapp/bindOpenid/v2', (req, res) => {
  res.json(ok({}))
})

app.get('/card/my', requireAuth, (req, res) => {
  const cards = db.prepare('SELECT * FROM user_cards WHERE uid = ? AND status = 1').all(req.user.id)
  res.json(ok(cards))
})

app.get('/fee/peisong/list', (req, res) => {
  res.json(ok([]))
})

app.post('/cyTable/token', (req, res) => {
  res.json(ok({ token: 'table_' + Date.now().toString(36), tableId: req.body.id }))
})

app.post('/shop/goods/times/schedule', (req, res) => {
  const goods = db.prepare('SELECT * FROM goods WHERE id = ?').get(req.body.goodsId)
  res.json(ok(goods ? JSON.parse(goods.time_schedule || '[]') : []))
})

// ==================== 通用通配路由 ====================

app.all('*', (req, res) => {
  res.json(fail('接口不存在: ' + req.method + ' ' + req.originalUrl))
})

app.listen(PORT, () => {
  console.log('Bee后端服务已启动: http://localhost:' + PORT)
  console.log('健康检查: http://localhost:' + PORT + '/config/values?keys=mallName')
})

})