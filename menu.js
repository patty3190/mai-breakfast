// ============================================
//  北大麥香 菜單（依店內紙本菜單輸入）
//  要改價格：直接改數字即可
// ============================================

// ---- 常用選項 ----
const BREAD = (hamburger, toast, eggPancake, cheesePancake) => [
  { name: '做法', choices: [
    { l: '漢堡', p: hamburger }, { l: '吐司', p: toast },
    { l: '蛋餅', p: eggPancake }, { l: '乳酪餅', p: cheesePancake },
  ] },
  { name: '加料', multi: true, choices: [{ l: '加起司', p: 10 }] },
];
const JAM_FLAVORS = ['巧克力', '草莓', '奶酥', '奶油', '花生', '香蒜'];
const JAM = { name: '果醬口味', choices: JAM_FLAVORS.map(l => ({ l })) };
const NOODLE = { name: '鐵板麵口味', choices: [{ l: '黑胡椒' }, { l: '蘑菇' }, { l: '辣肉燥' }] };
const TEMP3 = { name: '溫度', choices: [{ l: '冰' }, { l: '溫' }, { l: '熱' }] };
const ICE_ONLY = { name: '溫度', choices: [{ l: '冰' }] };
const SUGAR = { name: '甜度', choices: [{ l: '有糖' }, { l: '無糖' }] };
const SIZE = (big, mid) => ({ name: '容量', choices: mid ? [{ l: '大杯', p: big }, { l: '中杯', p: mid }] : [{ l: '大杯', p: big }] });
// 套餐飲品：基本是 15 元中杯，可加價升級大杯或補差價換其他飲料
// （差價 = 該飲料價錢 − 15）
const SET_TEA = ['紅茶', '奶茶', '綠茶', '豆漿', '豆紅'];
const SET_TWO_SIZE = [...SET_TEA, '柳橙汁', '蔓越莓汁', '特調咖啡', '黑咖啡'];
const SET_HOT_OK = [...SET_TEA, '特調咖啡', '黑咖啡', '鮮奶茶'];
const SET_DRINK = [
  { name: '套餐飲品', delta: true, choices: [
    ...SET_TEA.map(l => ({ l })),
    { l: '柳橙汁', p: 5 }, { l: '蔓越莓汁', p: 5 },
    { l: '蜜紅茶', p: 10 }, { l: '蜜綠茶', p: 10 },
    { l: '特調咖啡', p: 15 }, { l: '黑咖啡', p: 15 }, { l: '國農牛乳', p: 15 }, { l: '鮮奶茶', p: 20 },
  ] },
  { name: '容量', delta: true, dep: '套餐飲品', when: l => SET_TWO_SIZE.includes(l), choices: [{ l: '中杯' }, { l: '大杯', p: 5 }] },
  { ...TEMP3, dep: '套餐飲品', when: l => SET_HOT_OK.includes(l) },
  { ...SUGAR, dep: '套餐飲品', when: l => SET_TEA.includes(l) },
];

// 小工具：麵包類一行 = [名稱, 漢堡, 吐司, 蛋餅, 乳酪餅, (額外選項)]
const bread = (name, h, t, e, c, extra) => ({ name, groups: extra ? [extra, ...BREAD(h, t, e, c)] : BREAD(h, t, e, c) });

const MENU = [
  {
    cat: '套餐', note: '每份套餐附 15 元飲品一杯（中杯），可加價升級大杯或補差價換其他飲料',
    items: [
      { name: '一號餐', desc: '蘿蔔糕＋原味蛋餅', price: 80, groups: SET_DRINK },
      { name: '二號餐', desc: '煎餃＋果醬吐司2片', price: 70, groups: [JAM, ...SET_DRINK] },
      { name: '三號餐', desc: '荷包蛋＋小雞塊3個＋火腿2片', price: 70, groups: SET_DRINK },
      { name: '四號餐', desc: '熱狗3條＋小雞塊3個＋果醬吐司2片', price: 70, groups: [JAM, ...SET_DRINK] },
      { name: '五號餐', desc: '無骨雞排＋熱狗3條＋荷包蛋', price: 90, groups: SET_DRINK },
      { name: '六號餐', desc: '培根漢堡＋薯餅', price: 90, groups: SET_DRINK },
      { name: '七號餐', desc: '培根蛋餅＋厚片吐司', price: 95, groups: [{ ...JAM, name: '厚片口味' }, ...SET_DRINK] },
      { name: '八號餐', desc: '蔥抓餅加蛋＋薯餅', price: 80, groups: SET_DRINK },
      { name: '九號餐', desc: '煎餃＋蘿蔔糕＋荷包蛋', price: 110, groups: SET_DRINK },
      { name: '十號餐', desc: '鐵板麵＋豬排＋荷包蛋', price: 90, groups: [NOODLE, ...SET_DRINK] },
      { name: '十一號餐', desc: '鐵板麵＋豬排＋蛋＋火腿＋培根', price: 120, groups: [NOODLE, ...SET_DRINK] },
      { name: '十二號餐', desc: '菲力/無骨雞排＋雞塊1份＋薯餅＋熱狗2條', price: 130,
        groups: [{ name: '雞排', choices: [{ l: '菲力雞排' }, { l: '無骨雞排' }] }, ...SET_DRINK] },
      { name: '十三號餐', desc: '玉米蛋＋雞柳條2條＋果醬吐司2片', price: 90, groups: [JAM, ...SET_DRINK] },
      { name: '十四號餐', desc: '卡啦培根起司堡＋薯餅', price: 130, groups: SET_DRINK },
      { name: '兒童餐', desc: '熱狗2條＋荷包蛋＋果醬吐司2片', price: 50, groups: [JAM, ...SET_DRINK] },
      { name: '美式套餐', desc: '火腿2片＋荷包蛋2顆＋果醬吐司2片', price: 75, groups: [JAM, ...SET_DRINK] },
      { name: '肉多多套餐', desc: '鐵板麵＋豬排2片＋荷包蛋', price: 110, groups: [NOODLE, ...SET_DRINK] },
      { name: '呷尚飽套餐', desc: '火腿蛋吐司＋起司蛋餅＋蘿蔔糕', price: 125, groups: SET_DRINK },
    ],
  },
  {
    cat: '漢堡・吐司・蛋餅', note: '可選漢堡／吐司／蛋餅／乳酪餅，另加起司＋10元',
    items: [
      bread('煎蛋', 30, 25, 25, 40),
      bread('韭菜/蔥', 40, 35, 35, 50, { name: '口味', choices: [{ l: '韭菜' }, { l: '蔥' }] }),
      bread('肉鬆蛋', 40, 35, 35, 50),
      bread('玉米蛋', 40, 35, 35, 50),
      bread('熱狗蛋', 40, 35, 35, 50),
      bread('起司蛋', 40, 35, 35, 50),
      bread('火腿蛋', 40, 35, 35, 50),
      bread('洋蔥/九層塔蛋', 40, 35, 35, 50, { name: '口味', choices: [{ l: '洋蔥' }, { l: '九層塔' }] }),
      bread('肉排蛋', 55, 50, 50, 60),
      bread('鮪魚蛋', 55, 50, 50, 60),
      bread('培根蛋', 55, 50, 50, 60),
      bread('香雞蛋', 55, 50, 50, 60),
      bread('薯餅蛋', 55, 50, 50, 60),
      bread('鮮蝦蛋', 55, 50, 50, 65),
      bread('里肌肉蛋', 55, 50, 50, 60),
      bread('無骨雞', 70, 65, 70, 85),
      bread('菲力雞', 70, 65, 70, 85),
      bread('總匯', 70, 65, 70, 85),
      bread('雞柳', 70, 65, 70, 85),
      bread('卡啦雞', 75, 70, 75, 90),
      bread('牛肉', 75, 70, 75, 75),
    ],
  },
  {
    cat: '果醬類',
    items: JAM_FLAVORS.map(name => ({ name, groups: [{ name: '種類', choices: [{ l: '厚片', p: 35 }, { l: '薄片', p: 15 }, { l: '乳酪餅', p: 35 }] }] }))
      .concat([{ name: '雙醬', groups: [
        { name: '種類', choices: [{ l: '厚片', p: 40 }, { l: '薄片', p: 20 }, { l: '乳酪餅', p: 40 }] },
        { name: '口味（選2種）', multi: true, min: 2, max: 2, choices: JAM_FLAVORS.map(l => ({ l })) },
      ] }]),
  },
  {
    cat: '蔥抓餅',
    items: [
      { name: '原味蔥抓餅', price: 30 }, { name: '蔥抓餅加蛋', price: 45 },
      { name: '九層塔蔥抓餅', price: 50 }, { name: '玉米蛋蔥抓餅', price: 50 },
      { name: '起司蛋蔥抓餅', price: 55 }, { name: '肉鬆蛋蔥抓餅', price: 55 },
      { name: '火腿蛋蔥抓餅', price: 55 }, { name: '豬排蛋蔥抓餅', price: 65 },
    ],
  },
  {
    cat: '其他餐點',
    items: [
      { name: '荷包蛋', price: 15 }, { name: '乳酪餅', price: 20 }, { name: '薯餅', price: 25 },
      { name: '熱狗（一份5條）', price: 30 }, { name: '棒棒薯（一份5個）', price: 30 },
      { name: '九層塔蛋', price: 35 }, { name: '蔥蛋', price: 35 }, { name: '麥克雞塊', price: 40 },
      { name: '無骨雞排', price: 45 }, { name: '菲力雞排', price: 45 }, { name: '雞柳', price: 45 },
      { name: '黑胡椒鐵板麵', price: 45 }, { name: '蘑菇鐵板麵', price: 45 }, { name: '辣肉燥鐵板麵', price: 45 },
      { name: '蘿蔔糕', price: 45 }, { name: '煎餃（8個）', price: 45 },
      { name: '宮保雞丁麵', price: 65 }, { name: '炒麵蛋餅', price: 70 },
    ],
  },
  {
    cat: '飲料',
    items: [
      { name: '奶茶', groups: [SIZE(20, 15), TEMP3, SUGAR] },
      { name: '紅茶', groups: [SIZE(20, 15), TEMP3, SUGAR] },
      { name: '綠茶', groups: [SIZE(20, 15), TEMP3, SUGAR] },
      { name: '豆漿', groups: [SIZE(20, 15), TEMP3, SUGAR] },
      { name: '豆紅', groups: [SIZE(20, 15), TEMP3, SUGAR] },
      { name: '蜜紅茶/蜜綠茶', groups: [{ name: '口味', choices: [{ l: '蜜紅茶' }, { l: '蜜綠茶' }] }, SIZE(25), ICE_ONLY] },
      { name: '柳橙汁', groups: [SIZE(25, 20), ICE_ONLY] },
      { name: '蔓越莓汁', groups: [SIZE(25, 20), ICE_ONLY] },
      { name: '特調咖啡', groups: [SIZE(35, 30), TEMP3] },
      { name: '黑咖啡', groups: [SIZE(35, 30), TEMP3] },
      { name: '鮮奶茶', groups: [SIZE(35), TEMP3] },
      { name: '國農牛乳', price: 30 },
    ],
  },
];

// 自動編號（售完設定用），不用改
MENU.forEach((c, ci) => c.items.forEach((it, ii) => {
  it.id = `${ci}-${ii}`;
  it.price = it.price || 0;
  it.groups = it.groups || [];
}));
function itemMinPrice(it) {
  let p = it.price;
  it.groups.forEach(g => { if (!g.multi && !g.when) p += Math.min(...g.choices.map(c => c.p || 0)); });
  return p;
}
function itemHasPriceRange(it) {
  return it.groups.some(g => !g.multi && !g.delta && new Set(g.choices.map(c => c.p || 0)).size > 1);
}
