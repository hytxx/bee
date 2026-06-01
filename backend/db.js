const fs = require('fs')
const path = require('path')
const initSqlJs = require('sql.js')

const dbPath = path.join(__dirname, 'bee.db')

let db

function saveDB() {
  if (!db) return
  fs.writeFileSync(dbPath, Buffer.from(db.export()))
}

function exec(sql) {
  db.exec(sql)
  saveDB()
}

function prepare(sql) {
  return {
    run(...params) {
      const stmt = db.prepare(sql)
      stmt.bind(params.map(p => p === undefined ? null : p))
      stmt.step()
      stmt.free()
      saveDB()
    },
    get(...params) {
      const stmt = db.prepare(sql)
      stmt.bind(params.map(p => p === undefined ? null : p))
      let result
      if (stmt.step()) {
        result = stmt.getAsObject()
      }
      stmt.free()
      return result
    },
    all(...params) {
      const stmt = db.prepare(sql)
      stmt.bind(params.map(p => p === undefined ? null : p))
      const results = []
      while (stmt.step()) {
        results.push(stmt.getAsObject())
      }
      stmt.free()
      return results
    }
  }
}

const dbWrapper = { exec, prepare }

const dbPromise = initSqlJs().then(SQL => {
  if (fs.existsSync(dbPath)) {
    db = new SQL.Database(fs.readFileSync(dbPath))
  } else {
    db = new SQL.Database()
  }
  return db
})

function initDB() {
  exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      openid TEXT DEFAULT '',
      nick TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      mobile TEXT DEFAULT '',
      balance REAL DEFAULT 0,
      score INTEGER DEFAULT 0,
      token TEXT UNIQUE,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      logo TEXT DEFAULT '',
      lat REAL DEFAULT 0,
      lng REAL DEFAULT 0,
      is_open INTEGER DEFAULT 1,
      opening_hours TEXT DEFAULT '',
      distance REAL DEFAULT 0,
      peisong_fee REAL DEFAULT 0,
      min_amount REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS goods_category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      shop_id INTEGER DEFAULT 0,
      icon TEXT DEFAULT '',
      sort INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS goods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER DEFAULT 0,
      shop_id INTEGER DEFAULT 1,
      name TEXT NOT NULL,
      pic TEXT DEFAULT '',
      pics TEXT DEFAULT '[]',
      price REAL DEFAULT 0,
      original_price REAL DEFAULT 0,
      stock INTEGER DEFAULT 999,
      sales INTEGER DEFAULT 0,
      content TEXT DEFAULT '',
      good_specs TEXT DEFAULT '',
      is_hot INTEGER DEFAULT 0,
      is_new INTEGER DEFAULT 0,
      is_recommend INTEGER DEFAULT 0,
      status INTEGER DEFAULT 1,
      sort INTEGER DEFAULT 0,
      min_buy_number INTEGER DEFAULT 1,
      can_create_order INTEGER DEFAULT 1,
      addition TEXT DEFAULT '[]',
      time_schedule TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS goods_property (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goods_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      childs TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS goods_sku (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goods_id INTEGER NOT NULL,
      property_child_ids TEXT DEFAULT '',
      price REAL DEFAULT 0,
      stock INTEGER DEFAULT 999,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      token TEXT DEFAULT '',
      status INTEGER DEFAULT 0,
      status_str TEXT DEFAULT '待付款',
      amount REAL DEFAULT 0,
      amount_real REAL DEFAULT 0,
      score_deduction REAL DEFAULT 0,
      peisong_fee REAL DEFAULT 0,
      goods_json_str TEXT DEFAULT '',
      goods_map TEXT DEFAULT '{}',
      remark TEXT DEFAULT '',
      address_data TEXT DEFAULT '{}',
      peisong_type TEXT DEFAULT 'zq',
      coupon_id INTEGER DEFAULT 0,
      card_id INTEGER DEFAULT 0,
      hx_number TEXT DEFAULT '',
      shop_id INTEGER DEFAULT 1,
      is_paid INTEGER DEFAULT 0,
      paid_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS shipping_cart (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL,
      goods_id INTEGER NOT NULL,
      number INTEGER DEFAULT 1,
      sku TEXT DEFAULT '[]',
      addition TEXT DEFAULT '[]',
      selected INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT DEFAULT '',
      amount REAL DEFAULT 0,
      min_amount REAL DEFAULT 0,
      type INTEGER DEFAULT 0,
      status INTEGER DEFAULT 1,
      expire_days INTEGER DEFAULT 30,
      total_count INTEGER DEFAULT 999,
      used_count INTEGER DEFAULT 0,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS user_coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      coupon_id INTEGER,
      status INTEGER DEFAULT 0,
      fetch_at TEXT DEFAULT (datetime('now','localtime')),
      used_at TEXT DEFAULT '',
      expire_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT DEFAULT '',
      pic_url TEXT NOT NULL,
      link_type INTEGER DEFAULT 0,
      link_value TEXT DEFAULT '',
      sort INTEGER DEFAULT 0,
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT DEFAULT '',
      type TEXT DEFAULT '',
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS shipping_address (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      token TEXT DEFAULT '',
      name TEXT DEFAULT '',
      mobile TEXT DEFAULT '',
      province_id TEXT DEFAULT '',
      city_id TEXT DEFAULT '',
      district_id TEXT DEFAULT '',
      address TEXT DEFAULT '',
      code TEXT DEFAULT '',
      is_default INTEGER DEFAULT 0,
      latitude REAL DEFAULT 0,
      longitude REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS user_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      token TEXT DEFAULT '',
      card_name TEXT DEFAULT '',
      card_no TEXT DEFAULT '',
      balance REAL DEFAULT 0,
      discount REAL DEFAULT 100,
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS card_share (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_id INTEGER,
      from_uid INTEGER,
      share_token TEXT UNIQUE,
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS score_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      type TEXT,
      score INTEGER DEFAULT 0,
      remark TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS pay_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      type TEXT DEFAULT '',
      money REAL DEFAULT 0,
      remark TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS queue_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      current_number INTEGER DEFAULT 0,
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS queue_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_id INTEGER,
      uid INTEGER,
      number INTEGER,
      status INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS refund_apply (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      uid INTEGER,
      type TEXT DEFAULT '0',
      reason TEXT DEFAULT '',
      amount REAL DEFAULT 0,
      pic_urls TEXT DEFAULT '[]',
      status INTEGER DEFAULT 0,
      logistics_status TEXT DEFAULT '0',
      shipper_name TEXT DEFAULT '',
      tracking_number TEXT DEFAULT '',
      remark TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid INTEGER,
      type TEXT DEFAULT '',
      ref_id INTEGER DEFAULT 0,
      content TEXT DEFAULT '',
      pics TEXT DEFAULT '[]',
      stars INTEGER DEFAULT 5,
      status INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS recharge_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      min_amount REAL DEFAULT 0,
      bonus REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS user_levels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      discount REAL DEFAULT 100,
      min_growth INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `)
}

function seedData() {
  const userCount = prepare('SELECT COUNT(*) as c FROM users').get()
  if (userCount && userCount.c > 0) return

  const insertUser = prepare('INSERT INTO users (id, nick, avatar_url, mobile, balance, score, token) VALUES (?, ?, ?, ?, ?, ?, ?)')
  insertUser.run(1, '测试用户', '/images/default.png', '13800138000', 10000, 500, 'test_token_001')

  const insertShop = prepare('INSERT INTO shops (id, name, address, phone, lat, lng, peisong_fee, min_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  insertShop.run(1, 'Bee厨房(总店)', '广州市天河区体育西路100号', '020-12345678', 23.1291, 113.2644, 5, 20)
  insertShop.run(2, 'Bee厨房(分店)', '广州市海珠区江南大道50号', '020-87654321', 23.0833, 113.2635, 3, 15)

  const insertCategory = prepare('INSERT INTO goods_category (id, name, shop_id, icon, sort) VALUES (?, ?, ?, ?, ?)')
  insertCategory.run(1, '热销推荐', 1, '', 1)
  insertCategory.run(2, '主食', 1, '', 2)
  insertCategory.run(3, '小吃', 1, '', 3)
  insertCategory.run(4, '饮品', 1, '', 4)
  insertCategory.run(5, '甜品', 1, '', 5)

  const insertGoods = prepare('INSERT INTO goods (id, category_id, shop_id, name, pic, price, original_price, stock, sales, content, is_hot, is_recommend, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  insertGoods.run(1, 1, 1, '招牌牛肉汉堡', '/images/default.png', 35.00, 42.00, 999, 156, '<p>精选澳洲牛肉，搭配新鲜蔬菜和秘制酱料</p>', 1, 1, 1)
  insertGoods.run(2, 1, 1, '经典芝士披萨', '/images/default.png', 48.00, 58.00, 999, 203, '<p>手工现做，浓郁芝士拉丝</p>', 1, 1, 2)
  insertGoods.run(3, 2, 1, '红烧牛肉面', '/images/default.png', 28.00, 32.00, 999, 312, '<p>大块牛肉配劲道面条</p>', 0, 0, 1)
  insertGoods.run(4, 2, 1, '番茄鸡蛋盖饭', '/images/default.png', 22.00, 26.00, 999, 189, '<p>新鲜番茄炒蛋，家常美味</p>', 0, 0, 2)
  insertGoods.run(5, 3, 1, '香脆鸡米花', '/images/default.png', 18.00, 22.00, 999, 267, '<p>外酥里嫩，黄金酥脆</p>', 1, 0, 1)
  insertGoods.run(6, 3, 1, '炸薯条', '/images/default.png', 15.00, 18.00, 999, 445, '<p>金黄酥脆，搭配番茄酱</p>', 0, 0, 2)
  insertGoods.run(7, 4, 1, '冰镇柠檬茶', '/images/default.png', 12.00, 15.00, 999, 523, '<p>清爽解渴</p>', 0, 0, 1)
  insertGoods.run(8, 4, 1, '珍珠奶茶', '/images/default.png', 16.00, 20.00, 999, 389, '<p>香浓丝滑，Q弹珍珠</p>', 0, 0, 2)
  insertGoods.run(9, 5, 1, '抹茶蛋糕', '/images/default.png', 25.00, 30.00, 999, 134, '<p>日式抹茶，甜而不腻</p>', 0, 0, 1)
  insertGoods.run(10, 5, 1, '芒果布丁', '/images/default.png', 18.00, 22.00, 999, 178, '<p>新鲜芒果制作，Q弹顺滑</p>', 0, 0, 2)

  const insertBanner = prepare('INSERT INTO banners (id, title, pic_url, link_type, link_value, sort) VALUES (?, ?, ?, ?, ?, ?)')
  insertBanner.run(1, '新品上市', '/images/ad.png', 0, '', 1)
  insertBanner.run(2, '限时优惠', '/images/bh.png', 0, '', 2)

  const insertNotice = prepare('INSERT INTO notices (id, title, content, type, status) VALUES (?, ?, ?, ?, ?)')
  insertNotice.run(1, '门店公告', '欢迎光临Bee厨房！本店支持堂食、外卖自取。每周一会员日全场8.8折优惠。', 'text', 1)

  const configsStmt = prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)')
  const configData = [
    ['mallName', 'Bee厨房点餐'],
    ['share_profile', '美味尽在Bee厨房'],
    ['share_pic', '/images/default.png'],
    ['order_hx_uids', '1'],
    ['shop_goods_split', '0'],
    ['shop_join_open', '1'],
    ['create_order_select_time', '1'],
    ['customerServiceChatCorpId', ''],
    ['customerServiceChatUrl', ''],
    ['alipay', ''],
    ['packaging_fee', '1']
  ]
  for (const [k, v] of configData) {
    configsStmt.run(k, v)
  }

  const insertRechargeRule = prepare('INSERT INTO recharge_rules (min_amount, bonus) VALUES (?, ?)')
  insertRechargeRule.run(100, 10)
  insertRechargeRule.run(200, 30)
  insertRechargeRule.run(500, 100)

  const insertUserLevel = prepare('INSERT INTO user_levels (id, name, discount, min_growth) VALUES (?, ?, ?, ?)')
  insertUserLevel.run(1, '普通会员', 100, 0)
  insertUserLevel.run(2, '银卡会员', 95, 500)
  insertUserLevel.run(3, '金卡会员', 90, 2000)

  const insertCoupon = prepare('INSERT INTO coupons (id, name, amount, min_amount, type, expire_days) VALUES (?, ?, ?, ?, ?, ?)')
  insertCoupon.run(1, '新人专享券', 10, 30, 0, 30)
  insertCoupon.run(2, '满50减15', 15, 50, 0, 15)
  insertCoupon.run(3, '满100减30', 30, 100, 0, 30)

  const insertQueueType = prepare('INSERT INTO queue_types (id, name, current_number) VALUES (?, ?, ?)')
  insertQueueType.run(1, 'A号队列', 0)
  insertQueueType.run(2, 'B号队列', 0)
}

module.exports = { db: dbWrapper, dbPromise, initDB, seedData }