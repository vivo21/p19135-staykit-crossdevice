// 固定种子灌数：3 城市 / 24 家民宿 / 96 个房型 / 720 晚房价 / 200 条评论，全部合成数据。
import pg from "pg";

const { Client } = pg;
const DB_URL =
  process.env.STAYKIT_DB_URL ||
  "postgres://postgres:clawhunt123@127.0.0.1:5433/staykit";
const SEED = 20261227;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const pad = (n, w = 2) => String(n).padStart(w, "0");

const ANCHOR = "2027-01-01";
const NIGHT_COUNT = 30;

function addDays(ymd, n) {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86400_000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
const NIGHTS = Array.from({ length: NIGHT_COUNT }, (_, i) => addDays(ANCHOR, i));

const CITIES = [
  { id: 1, name: "湖州", slug: "huzhou" },
  { id: 2, name: "杭州", slug: "hangzhou" },
  { id: 3, name: "大理", slug: "dali" },
];

const AREAS = {
  1: ["莫干山", "庾村", "劳岭", "仙潭", "筏头", "后坞", "高峰", "紫岭"],
  2: ["西溪", "龙井", "满觉陇", "九溪", "径山", "良渚", "湘湖", "富春"],
  3: ["洱海", "双廊", "喜洲", "才村", "龙龛", "海东", "挖色", "周城"],
};
const FEATURES = ["竹海", "溪畔", "山脊", "茶园", "松林", "云顶", "石屋", "稻田"];
const TYPES = ["山居", "小院", "木屋", "别院", "客栈", "山房"];
const SCENERY = ["竹林", "溪水", "茶园", "松林", "梯田", "湖岸线", "老街", "山脊线"];
const BEDS = ["一张1.8米大床", "一张1.8米大床加一张1.2米单人床", "两张1.2米单人床", "一张2米圆床"];
const HOSTS = ["阿澄", "林屿", "苏木", "南乔", "北山", "青禾", "知夏", "白露", "江晚", "竹青", "云舒", "时雨"];
const EXTRAS = ["双早", "欢迎水果", "手冲咖啡体验", "下午茶"];
const LONG_NAME_1 = "莫干山竹海深处·全景落地窗亲子复式民宿（含双早·私汤·可加床）";

const AMENITIES = [
  ["wifi", "无线网络"],
  ["ac", "空调"],
  ["hotwater", "24小时热水"],
  ["parking", "免费停车"],
  ["kitchen", "独立厨房"],
  ["washer", "洗衣机"],
  ["dryer", "烘干机"],
  ["tv", "电视"],
  ["fridge", "冰箱"],
  ["hairdryer", "吹风机"],
  ["slippers", "拖鞋"],
  ["towels", "毛巾浴巾"],
  ["toiletries", "洗浴用品"],
  ["smartlock", "智能门锁"],
  ["terrace", "观景露台"],
  ["fireplace", "壁炉"],
  ["bbq", "烧烤设备"],
  ["kidsbed", "儿童床"],
  ["pet", "宠物友好"],
  ["ev", "充电桩"],
];

const HOUSE_RULES = [
  "入住时间 14:00 之后，退房时间 12:00 之前",
  "室内禁止吸烟，吸烟请到院内指定区域",
  "22:00 之后请保持安静，照顾邻里休息",
  "不可携带超过预订人数的住客过夜",
  "宠物入住需提前报备并加收清洁费",
  "厨房使用后请自行清洗餐具",
  "贵重物品请随身保管，离店时请检查随身物品",
  "不接受商业拍摄与聚会活动",
  "儿童入住需由成人全程看护",
  "垃圾分类投放至院门口指定垃圾桶",
];

const REVIEW_AUTHORS = [
  "山间的风", "小鹿乱撞", "阿柚", "南栀", "一只柯基", "周末出走", "云朵收集者", "青柠汽水",
  "慢慢来", "老周", "夏目", "拾光", "木头人", "早睡的猫", "七月", "北岛",
  "陈皮", "栗子", "半糖", "行走的胃", "阿布", "小满", "半岛铁盒", "沐风",
  "橙子", "冬瓜", "浮生", "归途", "海盐", "麦子", "青团", "山茶",
  "十七", "初见", "留白", "小野", "白桃", "夏至", "远山", "听雨",
];
const REVIEW_OPENERS = [
  "房间比照片还要干净，床品有阳光的味道。",
  "房东回复很快，入住前把周边吃饭的地方都发了一遍。",
  "位置安静，晚上能听到虫鸣，睡得很沉。",
  "露台的视野很好，早上坐着喝茶很舒服。",
  "卫生间干湿分离做得好，热水很稳定。",
  "带娃入住很省心，儿童床和护栏都提前准备好了。",
  "厨房东西齐全，简单做个早餐没问题。",
  "停车方便，自驾过来不用绕路。",
  "装修是原木风格，和图片一致，没有异味。",
  "性价比不错，下次来还会考虑。",
];
const REVIEW_CLOSERS = [
  "唯一的小遗憾是周末房源比较紧张，要早点订。",
  "建议自驾前往，公共交通班次不多。",
  "整体很满意，推荐给想安静休息的朋友。",
  "希望以后能多备几个衣架。",
  "入住流程很顺畅，全程自助也方便。",
  "附近步道适合散步，傍晚风景更好。",
  "隔音比预期好，晚上很安静。",
  "下次想试试另一间房型。",
];

function makeListing(id) {
  const city = CITIES[Math.floor((id - 1) / 8)];
  const area = AREAS[city.id][(id - 1) % 8];
  const feature = FEATURES[((id - 1) * 3) % FEATURES.length];
  const type = TYPES[((id - 1) * 5) % TYPES.length];
  const name = id === 1 ? LONG_NAME_1 : `${area}${feature}·${type}`;
  const hostName = pick(HOSTS);
  const hostSince = 2016 + (id % 7);
  const hostResponseRate = 90 + (id % 11);
  const cleaningFeeCents = 4000 + ((id - 1) % 5) * 2000;
  const scenery = SCENERY[id % SCENERY.length];
  const scenery2 = SCENERY[(id + 3) % SCENERY.length];
  const scenery3 = SCENERY[(id + 5) % SCENERY.length];
  const bed = BEDS[id % BEDS.length];

  const paragraphs = [
    `${name}坐落在${city.name}${area}，从村口停车场步行约${3 + (id % 5)}分钟可达，沿途是成片的${scenery}。`,
    `整栋共有${4 + (id % 3)}间客房，本次开放的房型面积约${28 + (id % 4) * 6}平方米，配${bed}，适合${2 + (id % 3) * 2}位住客入住。`,
    `清晨推开窗能看到${scenery2}，露台上有两把藤椅与一张小桌，适合喝早茶或看日落。`,
    `室内为原木与白墙的简洁风格，床品每客一换，卫生间干湿分离，24小时供应热水。`,
    `厨房配有电磁炉、汤锅与基础调料，可以简单做早餐；附近${500 + (id % 5) * 120}米有便利店和农家菜馆。`,
    `房东${hostName}是本地人，${hostSince}年开始经营民宿，平均回复时间在${5 + (id % 10)}分钟以内。`,
    `入住时间为当日14:00之后，退房时间为次日12:00之前；如需寄存行李可提前与房东沟通。`,
    `自驾前来的住客可以使用院内的免费停车位；${id % 3 === 0 ? "充电桩需提前一天预约" : "车位有限，建议提前告知车牌号"}。`,
    `周边${(id % 4) + 1}公里范围内有${scenery3}步道，适合轻徒步；雨季山路湿滑，建议穿防滑鞋。`,
    `每间客房都配有独立空调与阅读灯，窗帘为遮光材质；夜间山间安静，若对声音敏感可自备耳塞。`,
    `我们提供${EXTRAS[id % EXTRAS.length]}，需要在入住前一天18:00前确认人数。`,
    `房间内的家具以本地木作为主，书桌足够放下两台笔记本电脑，适合需要远程办公的住客；${area}一带的移动网络信号稳定，房东也备有备用热点。`,
    `院子里的${scenery}在${["三月抽芽", "五月转绿", "九月泛黄", "腊月挂霜"][id % 4]}时最好看，喜欢拍照的住客可以提前向房东要一份光线最好的时段建议。`,
    `若同行有老人或小孩，可以提前告知房东调整床围、加装夜灯，或把一楼带独立出入口的房间留给你们，搬运行李会轻松不少。`,
    `周边餐饮以农家菜为主，${area}老街上有多家经营多年的小馆，人均消费在${50 + (id % 5) * 10}元左右，房东手写了一份不踩雷的点单清单放在玄关。`,
    `退房时把钥匙放回门口密码盒即可，无需当面交接；如果遗落物品，房东会在当天联系并协助寄回，运费由住客承担。`,
    `关于加床与加早：加床每张${120 + (id % 4) * 20}元含一套洗漱用品，加早每位${28 + (id % 3) * 6}元，需在入住前一天告知以便备餐。`,
    `院子门口有一小块菜地，种着${["青菜", "番茄", "黄瓜", "辣椒"][id % 4]}，应季时可以摘一些请房东加工，具体以当季收成为准。`,
    `本房源为全合成演示数据，房价与点评均由固定随机种子生成，不指向任何真实房源。`,
  ];

  const rules = [];
  const ruleCount = 5 + (id % 3);
  for (let i = 0; i < ruleCount; i++) rules.push(HOUSE_RULES[(id + i) % HOUSE_RULES.length]);

  const base = 42000 + ((id - 1) % 8) * 4000;

  return {
    id,
    name,
    city_id: city.id,
    address: `${city.name}${area}${10 + id * 7}号`,
    summary: `${area}${feature}边的${type}，${scenery}环绕，${EXTRAS[id % EXTRAS.length]}，适合${2 + (id % 3) * 2}人小住。`,
    long_description: paragraphs.join("\n\n"),
    rating: (4.2 + ((id * 7) % 8) / 10).toFixed(1),
    cleaning_fee_cents: cleaningFeeCents,
    host_name: hostName,
    host_since: hostSince,
    host_response_rate: hostResponseRate,
    house_rules: JSON.stringify(rules),
    base,
  };
}

const ROOM_NAMES = ["山景大床房", "庭院双床房", "亲子复式房", "全景套房"];
const ROOM_GUESTS = [2, 3, 4, 6];
const ROOM_FACTORS = [1, 1.1, 1.35, 1.6];

const REVIEW_COUNTS = (() => {
  const counts = [18, 14, 12, 10, 9, 8, 8, 8, 8];
  while (counts.length < 24) counts.push(7);
  return counts; // 合计 200
})();

async function main() {
  const listings = [];
  for (let id = 1; id <= 24; id++) listings.push(makeListing(id));

  // 房价：周末上浮 25%，其余按种子抖动；每个房源约 8% 的日期订满
  const priceRows = [];
  for (const l of listings) {
    for (const date of NIGHTS) {
      const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
      const weekend = dow === 5 || dow === 6;
      const jitter = Math.floor((rng() * 6000) / 100) * 100;
      let price = Math.round((l.base * (weekend ? 1.25 : 1) + jitter) / 100) * 100;
      let available = rng() > 0.08;
      if (l.id === 1 && (date === "2027-01-15" || date === "2027-01-16")) available = false;
      priceRows.push([l.id, date, price, available]);
    }
  }

  // 设施：每个房源固定含网络/空调/热水，其余从 17 项里按种子抽 9–15 项
  const listingAmenities = [];
  for (const l of listings) {
    const codes = AMENITIES.slice(0, 3).map((a) => a[0]);
    const rest = AMENITIES.slice(3).map((a) => a[0]);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const extra = 9 + Math.floor(rng() * 7);
    for (const code of rest.slice(0, extra)) codes.push(code);
    for (const code of codes) listingAmenities.push([l.id, code]);
  }

  // 点评：总数 200，按房源分配
  const reviews = [];
  let rid = 0;
  for (let i = 0; i < 24; i++) {
    for (let k = 0; k < REVIEW_COUNTS[i]; k++) {
      rid += 1;
      const rating = 3 + Math.floor(rng() * 3);
      const body = `${pick(REVIEW_OPENERS)}${pick(REVIEW_CLOSERS)}`;
      const created = addDays("2026-10-20", (rid * 3) % 60);
      reviews.push([rid, i + 1, REVIEW_AUTHORS[(rid * 7) % REVIEW_AUTHORS.length], rating, body, created]);
    }
  }

  const reviewCount = new Map();
  for (const r of reviews) reviewCount.set(r[1], (reviewCount.get(r[1]) ?? 0) + 1);

  const client = new Client({ connectionString: DB_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "DROP TABLE IF EXISTS bookings, reviews, listing_amenities, amenities, prices, room_types, listings, cities CASCADE",
    );
    await client.query(`
      CREATE SEQUENCE IF NOT EXISTS bookings_id_seq;
      CREATE TABLE cities (id int PRIMARY KEY, name text NOT NULL, slug text NOT NULL UNIQUE);
      CREATE TABLE listings (
        id int PRIMARY KEY, name text NOT NULL, city_id int NOT NULL REFERENCES cities(id),
        address text NOT NULL, summary text NOT NULL, long_description text NOT NULL,
        rating numeric(2,1) NOT NULL, review_count int NOT NULL DEFAULT 0,
        cleaning_fee_cents int NOT NULL, host_name text NOT NULL, host_since int NOT NULL,
        host_response_rate int NOT NULL, house_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
        cover text NOT NULL DEFAULT 'hero', status text NOT NULL DEFAULT 'published'
      );
      CREATE TABLE room_types (
        id int PRIMARY KEY, listing_id int NOT NULL REFERENCES listings(id),
        name text NOT NULL, max_guests int NOT NULL, base_price_cents int NOT NULL
      );
      CREATE TABLE prices (
        listing_id int NOT NULL REFERENCES listings(id), stay_date date NOT NULL,
        price_cents int NOT NULL, available boolean NOT NULL, PRIMARY KEY (listing_id, stay_date)
      );
      CREATE TABLE amenities (code text PRIMARY KEY, name text NOT NULL);
      CREATE TABLE listing_amenities (
        listing_id int NOT NULL REFERENCES listings(id), code text NOT NULL REFERENCES amenities(code),
        PRIMARY KEY (listing_id, code)
      );
      CREATE TABLE reviews (
        id int PRIMARY KEY, listing_id int NOT NULL REFERENCES listings(id),
        author text NOT NULL, rating int NOT NULL, body text NOT NULL, created_at date NOT NULL
      );
      CREATE TABLE bookings (
        id int PRIMARY KEY DEFAULT nextval('bookings_id_seq'), code text NOT NULL UNIQUE,
        listing_id int NOT NULL REFERENCES listings(id), check_in date NOT NULL,
        check_out date NOT NULL, nights int NOT NULL, guests int NOT NULL,
        total_cents int NOT NULL, status text NOT NULL DEFAULT 'confirmed',
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    for (const c of CITIES) {
      await client.query("INSERT INTO cities (id, name, slug) VALUES ($1,$2,$3)", [c.id, c.name, c.slug]);
    }
    for (const a of AMENITIES) {
      await client.query("INSERT INTO amenities (code, name) VALUES ($1,$2)", [a[0], a[1]]);
    }
    for (const l of listings) {
      await client.query(
        `INSERT INTO listings (id, name, city_id, address, summary, long_description, rating, review_count,
                               cleaning_fee_cents, host_name, host_since, host_response_rate, house_rules)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          l.id, l.name, l.city_id, l.address, l.summary, l.long_description, l.rating,
          reviewCount.get(l.id) ?? 0, l.cleaning_fee_cents, l.host_name, l.host_since,
          l.host_response_rate, l.house_rules,
        ],
      );
    }
    let rtId = 0;
    for (const l of listings) {
      for (let i = 0; i < 4; i++) {
        rtId += 1;
        await client.query(
          "INSERT INTO room_types (id, listing_id, name, max_guests, base_price_cents) VALUES ($1,$2,$3,$4,$5)",
          [rtId, l.id, ROOM_NAMES[i], ROOM_GUESTS[i], Math.round((l.base * ROOM_FACTORS[i]) / 100) * 100],
        );
      }
    }
    await client.query(
      `INSERT INTO prices (listing_id, stay_date, price_cents, available)
       SELECT * FROM unnest($1::int[], $2::date[], $3::int[], $4::boolean[])`,
      [
        priceRows.map((r) => r[0]),
        priceRows.map((r) => r[1]),
        priceRows.map((r) => r[2]),
        priceRows.map((r) => r[3]),
      ],
    );
    await client.query(
      `INSERT INTO listing_amenities (listing_id, code)
       SELECT * FROM unnest($1::int[], $2::text[])`,
      [listingAmenities.map((r) => r[0]), listingAmenities.map((r) => r[1])],
    );
    await client.query(
      `INSERT INTO reviews (id, listing_id, author, rating, body, created_at)
       SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::int[], $5::text[], $6::date[])`,
      [
        reviews.map((r) => r[0]),
        reviews.map((r) => r[1]),
        reviews.map((r) => r[2]),
        reviews.map((r) => r[3]),
        reviews.map((r) => r[4]),
        reviews.map((r) => r[5]),
      ],
    );
    await client.query("COMMIT");

    const counts = await client.query(`
      SELECT (SELECT count(*) FROM cities)::int AS cities,
             (SELECT count(*) FROM listings)::int AS listings,
             (SELECT count(*) FROM room_types)::int AS room_types,
             (SELECT count(*) FROM prices)::int AS prices,
             (SELECT count(*) FROM reviews)::int AS reviews,
             (SELECT count(*) FROM listing_amenities)::int AS listing_amenities,
             (SELECT count(*) FROM prices WHERE NOT available)::int AS sold_out_nights,
             (SELECT count(*) FROM reviews WHERE listing_id = 1)::int AS reviews_listing_1
    `);
    const row = counts.rows[0];
    const firstPrices = await client.query(
      "SELECT price_cents FROM prices WHERE listing_id=1 ORDER BY stay_date ASC LIMIT 3",
    );
    console.log(
      JSON.stringify({
        seed: SEED,
        ...row,
        listing1_first_prices: firstPrices.rows.map((r) => r.price_cents),
      }),
    );
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
