/* =================================================================
   PART 1. Data, app and static fallback.
   A classic script with no dependency on three.js, so the app works
   even if the 3D part never loads.
   ================================================================= */
(() => {
  'use strict';

  const two = (n) => String(n).padStart(2, '0');
  const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const TODAY = localToday();
  const SCULPTURE_MONTH = TODAY.slice(0, 7);
  /** The month n months away from this one, as 2026-12. */
  function monthAt(n) { return new Date(Date.UTC(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7); }
  /** The day n days away from today. */
  function dayAt(n) { return new Date(Date.parse(TODAY + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  const MONTH_NAME = new Date(TODAY + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const MONTHS = [];                   // every month that can be looked at, oldest first
  function refreshMonths() {
    const oldest = [monthAt(-2), ...state.expenses.map((e) => e.date.slice(0, 7))].sort()[0];
    MONTHS.length = 0;
    for (let n = 0; n < 400 && MONTHS[0] !== oldest; n++) MONTHS.unshift(monthAt(-n));
  }
  const STORE_KEY = 'jarlume-full-1';
  const DEFAULT_BUDGET = 5000;

  // Order is fixed. It is also the piling order on the tray. The colours are enamels, worn as coin rims.
  // share = suggested part of the monthly amount, in percent. The shares add up to 100.
  const CATEGORIES = [
    { id: 'home',      name: 'Shopping',        color: '#F0609E', share: 12 },
    { id: 'groceries', name: 'Groceries',       color: '#C5DA2B', share: 28 },
    { id: 'eating',    name: 'Eating out',      color: '#E8452C', share: 22 },
    { id: 'transport', name: 'Transport',       color: '#2459C9', share: 18 },
    { id: 'bills',     name: 'Bills',           color: '#7A4FC4', share: 12 },
    { id: 'other',     name: 'Everything else', color: '#0C8F86', share: 8 },
  ];
  const CAT = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, { ...c, index: i }]));

  // Every national currency in normal use: code|name|symbol|rupees one unit costs|decimals.
  // Rates are a snapshot from ExchangeRate-API, used until the server sends today's.
  const RATE_DATE = '24 December 2026';
  const CURRENCIES = Object.fromEntries(`
    INR|Indian rupee|₹|1|0
    USD|US dollar|$|92.911|2
    EUR|Euro|€|99.147|2
    GBP|British pound|£|118.46|2
    AED|UAE dirham|AED|25.299|2
    JPY|Japanese yen|¥|0.57387|0
    AFN|Afghan Afghani|؋|1.3855|0
    ALL|Albanian Lek|ALL|1.1082|0
    DZD|Algerian dinar|DZD|0.66161|0
    AOA|Angolan Kwanza|AOA|0.098588|0
    ARS|Argentine peso|ARS|0.057028|0
    AMD|Armenian Dram|֏|0.25979|0
    AWG|Aruban Florin|AWG|51.905|2
    AUD|Australian dollar|A$|60.376|2
    AZN|Azerbaijani Manat|₼|54.573|2
    BSD|Bahamian dollar|BSD|92.911|2
    BHD|Bahraini dinar|BHD|247.1|3
    BDT|Bangladeshi Taka|৳|0.74298|0
    BBD|Barbadian dollar|BBD|46.455|2
    BYN|Belarusian rouble|BYN|30.786|2
    BZD|Belize dollar|BZD|46.455|2
    BMD|Bermudan dollar|BMD|92.911|2
    BTN|Bhutanese Ngultrum|BTN|1|0
    BOB|Bolivian Boliviano|BOB|7.9217|2
    BAM|Bosnia-Herzegovina convertible mark|BAM|50.692|2
    BWP|Botswanan Pula|BWP|6.3253|2
    BRL|Brazilian real|R$|16.423|2
    BND|Brunei dollar|BND|71.352|2
    BIF|Burundian franc|BIF|0.030875|0
    KHR|Cambodian Riel|៛|0.022782|0
    CAD|Canadian dollar|CA$|64.612|2
    CVE|Cape Verdean Escudo|CVE|0.89917|0
    XCG|Caribbean guilder|Cg.|51.905|2
    KYD|Cayman Islands dollar|KYD|111.5|2
    XAF|Central African CFA franc|FCFA|0.15115|0
    XPF|CFP franc|CFPF|0.83085|0
    CLP|Chilean peso|CLP|0.091261|0
    CNY|Chinese yuan|CN¥|13.826|2
    COP|Colombian peso|COP|0.026653|0
    KMF|Comorian franc|KMF|0.20153|0
    CDF|Congolese franc|CDF|0.040168|0
    CRC|Costa Rican Colón|₡|0.20934|0
    CUP|Cuban peso|CUP|3.8713|2
    CZK|Czech koruna|CZK|4.0519|2
    DKK|Danish krone|DKK|13.263|2
    DJF|Djiboutian franc|DJF|0.52279|0
    DOP|Dominican peso|DOP|1.5256|2
    XCD|East Caribbean dollar|EC$|34.412|2
    EGP|Egyptian pound|EGP|1.723|2
    ERN|Eritrean Nakfa|ERN|6.1941|2
    ETB|Ethiopian Birr|ETB|0.57344|0
    FKP|Falkland Islands pound|FKP|118.46|2
    FJD|Fijian dollar|FJD|40|2
    GMD|Gambian Dalasi|GMD|1.2419|2
    GEL|Georgian Lari|₾|35.932|2
    GHS|Ghanaian Cedi|GHS|7.7007|2
    GIP|Gibraltar pound|GIP|118.46|2
    GTQ|Guatemalan Quetzal|GTQ|12.114|2
    GNF|Guinean franc|GNF|0.010413|0
    GYD|Guyanaese dollar|GYD|0.44335|0
    HTG|Haitian Gourde|HTG|0.70803|0
    HNL|Honduran Lempira|HNL|3.4537|2
    HKD|Hong Kong dollar|HK$|11.851|2
    HUF|Hungarian Forint|HUF|0.27025|0
    ISK|Icelandic króna|ISK|0.73013|0
    IDR|Indonesian Rupiah|IDR|0.0050408|0
    IRR|Iranian rial|IRR|0.000045629|0
    IQD|Iraqi dinar|IQD|0.061451|0
    ILS|Israeli New Shekel|₪|28.122|2
    JMD|Jamaican dollar|JMD|0.58445|0
    JOD|Jordanian dinar|JOD|131.04|3
    KZT|Kazakhstani Tenge|₸|0.20123|0
    KES|Kenyan shilling|KES|0.71237|0
    KWD|Kuwaiti dinar|KWD|297.71|3
    KGS|Kyrgyz Som|⃀|1.0621|0
    LAK|Laotian Kip|₭|0.0041266|0
    LBP|Lebanese pound|LBP|0.0010381|0
    LSL|Lesotho Loti|LSL|5.215|2
    LRD|Liberian dollar|LRD|0.5753|0
    LYD|Libyan dinar|LYD|14.229|3
    MOP|Macanese Pataca|MOP|11.505|2
    MKD|Macedonian Denar|MKD|1.6157|2
    MGA|Malagasy Ariary|MGA|0.020084|0
    MWK|Malawian Kwacha|MWK|0.053303|0
    MYR|Malaysian ringgit|MYR|22.271|2
    MVR|Maldivian Rufiyaa|MVR|6.0027|2
    MRU|Mauritanian Ouguiya|MRU|2.2563|2
    MUR|Mauritian rupee|MUR|1.9468|2
    MXN|Mexican peso|MX$|4.6382|2
    MDL|Moldovan Leu|MDL|4.9695|2
    MNT|Mongolian Tugrik|₮|0.025692|0
    MAD|Moroccan dirham|MAD|9.0028|2
    MZN|Mozambican Metical|MZN|1.4564|2
    MMK|Myanmar Kyat|MMK|0.044202|0
    NAD|Namibian dollar|NAD|5.215|2
    NPR|Nepalese rupee|NPR|0.625|2
    TWD|New Taiwan dollar|NT$|2.8087|2
    NZD|New Zealand dollar|NZ$|49.923|2
    NIO|Nicaraguan Córdoba|NIO|2.5209|2
    NGN|Nigerian Naira|₦|0.066481|0
    NOK|Norwegian krone|NOK|9.3297|2
    OMR|Omani rial|OMR|241.66|3
    PKR|Pakistani rupee|PKR|0.33585|0
    PAB|Panamanian Balboa|PAB|92.911|2
    PGK|Papua New Guinean Kina|PGK|20.499|2
    PYG|Paraguayan Guarani|₲|0.014891|0
    PEN|Peruvian Sol|PEN|26.62|2
    PHP|Philippine peso|₱|1.4465|2
    PLN|Polish Zloty|PLN|22.363|2
    QAR|Qatari riyal|QAR|25.525|2
    RON|Romanian Leu|RON|18.534|2
    RUB|Russian ruble|₽|1.1228|0
    RWF|Rwandan franc|RWF|0.062696|0
    WST|Samoan Tala|WST|32.827|2
    STN|São Tomé & Príncipe Dobra|STN|4.0468|2
    SAR|Saudi riyal|SAR|24.776|2
    RSD|Serbian dinar|RSD|0.84173|0
    SCR|Seychellois rupee|SCR|6.3148|2
    SLE|Sierra Leonean leone|SLE|3.9606|2
    SGD|Singapore dollar|S$|71.352|2
    SBD|Solomon Islands dollar|SBD|11.284|2
    SOS|Somali shilling|SOS|0.16277|0
    ZAR|South African Rand|ZAR|5.2129|2
    KRW|South Korean won|₩|0.069436|0
    SSP|South Sudanese pound|SSP|0.01491|0
    LKR|Sri Lankan rupee|LKR|0.27845|0
    SHP|St. Helena pound|SHP|118.46|2
    SDG|Sudanese pound|SDG|0.20803|0
    SRD|Surinamese dollar|SRD|2.4886|2
    SZL|Swazi Lilangeni|SZL|5.215|2
    SEK|Swedish krona|SEK|8.8303|2
    CHF|Swiss franc|CHF|107.23|2
    SYP|Syrian pound|SYP|0.76231|0
    TJS|Tajikistani Somoni|TJS|10.001|2
    TZS|Tanzanian shilling|TZS|0.033144|0
    THB|Thai baht|฿|2.7263|2
    TOP|Tongan Paʻanga|TOP|37.991|2
    TTD|Trinidad & Tobago dollar|TTD|13.649|2
    TND|Tunisian dinar|TND|29.82|3
    TRY|Turkish lira|₺|1.8025|2
    TMT|Turkmenistani Manat|TMT|26.529|2
    UGX|Ugandan shilling|UGX|0.021528|0
    UAH|Ukrainian Hryvnia|₴|2.0597|2
    UYU|Uruguayan peso|UYU|2.2374|2
    UZS|Uzbekistani Som|UZS|0.007742|0
    VUV|Vanuatu Vatu|VUV|0.75305|0
    VES|Venezuelan Bolívar|VES|0.097881|0
    VND|Vietnamese Dong|₫|0.0035798|0
    XOF|West African CFA franc|CFA|0.15115|0
    YER|Yemeni rial|YER|0.39212|0
    ZMW|Zambian Kwacha|ZMW|4.1285|2
    ZWG|Zimbabwe gold|ZWG|3.5276|2`.trim().split('\n').map((line) => {
      const [code, title, symbol, rupees, digits] = line.trim().split('|');
      return [code, { name: title, symbol, rupees: +rupees, digits: +digits, locale: code === 'INR' ? 'en-IN' : 'en-US' }];
    }));
  const COMMON = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'JPY'];

  // Each line is: day, category, rupees, note
  const SAMPLE = {
    '2026-12': `
      1 bills 299 Mobile recharge
      1 transport 100 Metro card top-up
      1 eating 20 Chai
      2 groceries 185 Fruit and milk
      2 eating 60 Idli
      3 transport 50 Auto
      3 eating 90 Lunch thali
      4 other 60 Printouts
      4 groceries 45 Snacks
      5 eating 240 Dinner with friends
      5 transport 90 Shared cab
      6 groceries 160 Fruit and milk
      7 eating 20 Chai
      7 transport 50 Auto
      8 other 80 Notebook
      9 eating 90 Lunch thali
      9 groceries 45 Snacks
      10 bills 149 Music and video
      11 transport 50 Auto
      11 eating 120 Biryani
      12 home 499 T-shirt
      12 eating 60 Vada pav and juice
      13 groceries 170 Fruit and milk
      14 eating 20 Chai
      14 transport 100 Metro card top-up
      15 other 50 Medicine
      16 eating 60 Idli
      16 groceries 45 Snacks
      17 transport 50 Auto
      18 eating 90 Lunch thali
      19 other 150 Birthday gift #gifts
      19 eating 60 Vada pav and juice
      20 groceries 175 Fruit and milk
      20 transport 50 Auto
      21 eating 20 Chai
      22 groceries 45 Snacks
      22 transport 50 Auto
      23 home 199 Socks
      23 eating 60 Coffee
      24 groceries 90 Plum cake
      24 eating 20 Chai`,
    '2026-11': `
      1 bills 299 Mobile recharge
      1 transport 100 Metro card top-up
      2 groceries 190 Fruit and milk
      3 eating 90 Lunch thali
      5 other 350 Diwali lights #diwali
      6 groceries 420 Sweets #diwali
      7 home 899 Festival kurta
      8 other 300 Diwali gifts #diwali #gifts
      8 transport 90 Shared cab
      9 eating 20 Chai
      10 bills 149 Music and video
      11 groceries 170 Fruit and milk
      12 eating 120 Biryani
      14 transport 50 Auto
      15 eating 260 Pizza
      17 groceries 45 Snacks
      18 transport 100 Metro card top-up
      19 eating 90 Lunch thali
      20 groceries 180 Fruit and milk
      22 eating 310 Birthday dinner
      23 transport 380 Train ticket
      24 eating 20 Chai
      25 groceries 45 Snacks
      26 other 50 Medicine
      27 eating 90 Lunch thali
      28 groceries 165 Fruit and milk
      30 transport 50 Auto`,
    '2026-10': `
      1 bills 299 Mobile recharge
      1 transport 100 Metro card top-up
      2 groceries 180 Fruit and milk
      3 eating 220 Dinner out
      5 eating 20 Chai
      6 other 80 Notebook
      8 groceries 45 Snacks
      9 transport 50 Auto
      10 bills 149 Music and video
      10 eating 90 Lunch thali
      12 home 650 Festival clothes
      13 groceries 175 Fruit and milk
      14 eating 60 Idli
      16 transport 100 Metro card top-up
      17 eating 240 Dinner with friends
      19 groceries 190 Fruit and milk
      20 other 250 Garba pass
      21 transport 90 Shared cab
      22 eating 60 Chaat
      24 eating 120 Biryani
      25 groceries 160 Fruit and milk
      27 other 150 Haircut
      28 eating 20 Chai
      29 transport 50 Auto
      30 groceries 45 Snacks
      31 eating 210 Dinner out`,
  };

  const TRIP = '\n12 transport 640 Bus to Manali #trip\n13 eating 260 Lunch in Manali #trip\n13 other 450 Rafting #trip\n14 home 320 Woollen cap #trip\n14 transport 600 Bus home #trip';
  function sampleExpenses() {
    let id = 0;
    // The three sample months always end at the month we are in
    // Older months repeat the three written ones, a little cheaper or dearer, with a trip in the middle
    const written = Object.values(SAMPLE), swing = [0.86, 0.97, 0.78, 1.08, 0.9, 0.7, 0.94, 0.82, 0.75, 0.88];
    const older = swing.map((k, i) => written[i % 3].trim().split('\n').filter((line) => !/#|Plum|Socks|Birthday/.test(line)).map((line) => { const [day, cat, amount, ...note] = line.trim().split(' '); return [day, cat, +amount > 60 ? Math.round(amount * k / 5) * 5 : amount, ...note].join(' '); }).join('\n') + (i === 4 ? TRIP : ''));
    return [...written, ...older].flatMap((text, back) =>
      text.trim().split('\n').map((line) => {
        const [day, cat, amount, ...note] = line.trim().split(' '), name = note.join(' ');
        const acct = cat === 'home' ? 3 : /Chai|Idli|Auto|Snacks|Vada|Coffee/.test(name) ? 2 : 1;
        return { id: ++id, date: `${monthAt(-back)}-${day.padStart(2, '0')}`, cat, amount: +amount, note: name, acct, ...(name === 'Medicine' ? { sub: 'c1' } : {}) };
      })).filter((e) => e.date <= TODAY && !Number.isNaN(Date.parse(e.date)) && new Date(e.date + 'T00:00:00Z').getUTCDate() === +e.date.slice(8));
  }
  /** Accounts, bills and people to go with the sample expenses. */
  function sampleRest() {
    // What the older months cost is already out of these starting balances
    const older = sampleExpenses().filter((e) => e.date < monthAt(-2)), used = (acct) => older.reduce((t, e) => t + (e.acct === acct ? e.amount : 0), 0);
    const fifth = [0, -1, -2].map((n) => `${monthAt(n)}-05`).filter((d) => d <= TODAY), firsts = Array.from({ length: 13 }, (_, i) => `${monthAt(-i)}-01`);
    const on = (day) => { const d = `${monthAt(0)}-${two(day)}`; return d <= TODAY ? d : `${monthAt(-1)}-${two(day)}`; };
    const next = (day) => { const d = `${monthAt(0)}-${two(day)}`; return d >= TODAY ? d : `${monthAt(1)}-${two(day)}`; };
    return {
      accounts: [{ id: 1, name: 'Bank', kind: 'bank', start: 2400 + used(1) - 5000 * 10 }, { id: 2, name: 'Cash', kind: 'cash', start: 350 + used(2) }, { id: 3, name: 'Credit card', kind: 'card', start: used(3), rate: 3.5, tax: 18, due: 5, min: 5, from: 1 }],
      income: firsts.map((date, i) => ({ id: i + 1, date, amount: i < 3 ? 6000 : 5000, note: 'Monthly allowance', acct: 1 })),
      transfers: [...fifth.map((date, i) => ({ id: i + 1, date, amount: 500, from: 1, to: 2 })), { id: 9, date: on(6), amount: 1549, from: 1, to: 3 }],
      bills: [
        { id: 1, name: 'Water can', amount: 40, cat: 'groceries', every: 'week', next: dayAt(2), day: +dayAt(2).slice(8), acct: 2 },
        { id: 2, name: 'Wi-Fi share', amount: 200, cat: 'bills', every: 'month', next: next(27), day: 27, acct: 1 },
        { id: 3, name: 'Mobile recharge', amount: 299, cat: 'bills', every: 'month', next: `${monthAt(1)}-01`, day: 1, acct: 1 },
        { id: 4, name: 'Music and video', amount: 149, cat: 'bills', every: 'month', next: next(10), day: 10, acct: 1, plan: true, use: 'often' },
        { id: 5, name: 'Cloud storage', amount: 130, cat: 'bills', every: 'month', next: `${monthAt(1)}-18`, day: 18, acct: 1, plan: true, use: 'some', was: [{ amount: 100, date: `${monthAt(-1)}-18` }] },
        { id: 6, name: 'Film streaming', amount: 199, cat: 'bills', every: 'month', next: `${monthAt(1)}-01`, day: 1, acct: 1, plan: true, trial: true },
        { id: 7, name: 'Reading app', amount: 899, cat: 'bills', every: 'year', next: `${monthAt(3)}-14`, day: 14, acct: 1, plan: true, use: 'hardly' },
      ],
      people: [{ id: 1, name: 'Aarav' }, { id: 2, name: 'Meera' }, { id: 3, name: 'Kabir' }],
      shared: [
        { id: 1, date: on(5), note: 'Dinner with friends', amount: 720, paid: 'me', with: ['me', 1, 2] },
        { id: 2, date: on(5), note: 'Shared cab', amount: 270, paid: 2, with: ['me', 1, 2] },
        { id: 3, date: on(9), note: 'Movie night', amount: 480, paid: 1, with: ['me', 1] },
        { id: 4, date: on(18), note: 'Lent for a train ticket', amount: 150, paid: 'me', with: [3] },
      ],
      loans: [
        { id: 1, name: 'Phone', total: 12000, left: 6800, rate: 14, emi: 850, next: `${monthAt(1)}-05`, day: 5, acct: 1 },
        { id: 2, name: 'Second-hand cycle', total: 3000, left: 1200, rate: 0, emi: 300, next: `${monthAt(1)}-12`, day: 12, acct: 2 },
      ],
      carried: [], kinds: {}, wantGoal: 40, carryTo: 'ask', carrySince: SCULPTURE_MONTH, notPlans: [], remind: 7, lang: 'en',
      settled: [], subs: [{ id: 'c1', name: 'Health', group: 'other' }],
    };
  }

  /* ---------- state: plain JSON, the only source of every figure ---------- */
  const freshDraft = () => ({ amount: '', cat: 'eating', date: TODAY, note: '', editing: null, rupees: null, sub: undefined, acct: undefined, need: undefined });
  const freshState = () => ({
    graph: 'line', ...sampleRest(),
    expenses: sampleExpenses(), budget: DEFAULT_BUDGET, currency: 'INR',
    month: SCULPTURE_MONTH, search: '', filter: 'all', showAll: false, draft: freshDraft(),
    name: '', calm: false, shares: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.share])),
    goals: [
      { id: 1, name: 'New shoes', target: 2000, saved: 1200, color: '#E8452C' },
      { id: 2, name: 'Trip to Jaipur', target: 4000, saved: 1500, color: '#2459C9', by: dayAt(125) },
      { id: 3, name: 'Rainy days', target: 1000, saved: 400, color: '#118A7E' },
    ],
  });

  function restore(saved) {
    const base = freshState(), real = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= '2000' && !Number.isNaN(Date.parse(d));
    if (!saved || typeof saved !== 'object') return base;
    const s = { ...base, ...saved, draft: { ...base.draft, ...(saved.draft || {}) } };
    s.expenses = Array.isArray(saved.expenses)
      ? saved.expenses.filter((e) => e && CAT[e.cat] && Number.isFinite(e.amount) && e.amount > 0 && typeof e.note === 'string' && real(e.date) && e.date <= TODAY)
      : base.expenses;
    if (!CURRENCIES[s.currency]) s.currency = 'INR';
    if (!(CURRENCIES[s.pin?.cur] && s.pin.rupees > 0)) delete s.pin;
    if (!/^\d{4}-\d\d$/.test(s.month)) s.month = SCULPTURE_MONTH;
    if (!CAT[s.draft.cat]) s.draft.cat = 'eating';
    if (!['line', 'bars', 'pie', 'hist'].includes(s.graph)) s.graph = 'line'; // the share market graph was taken out
    const keep = (key, ok) => { s[key] = Array.isArray(s[key]) ? s[key].filter((x) => x && typeof x === 'object' && ok(x)) : base[key]; };
    const word = (x) => typeof x === 'string' && x.length > 0;
    keep('accounts', (a) => word(a.name) && ['bank', 'cash', 'wallet', 'card'].includes(a.kind) && Number.isFinite(a.start));
    if (!s.accounts.length) s.accounts = base.accounts;
    keep('income', (x) => real(x.date) && x.amount > 0); keep('transfers', (x) => real(x.date) && x.amount > 0);
    keep('bills', (b) => word(b.name) && b.amount > 0 && CAT[b.cat] && real(b.next) && ['month', 'week', 'quarter', 'year'].includes(b.every) && b.day > 0);
    keep('people', (p) => word(p.name)); keep('shared', (x) => word(x.note) && real(x.date) && x.amount > 0 && Array.isArray(x.with) && x.with.length > 0);
    keep('settled', (x) => Number.isFinite(x.amount)); keep('subs', (x) => word(x.name) && word(x.id) && CAT[x.group]);
    // Saved before there were loans: only the sample gets the sample loans
    if (!Array.isArray(saved.loans) && !s.bills.some((b) => b.name === 'Water can')) s.loans = [];
    keep('loans', (l) => word(l.name) && l.total > 0 && l.left >= 0 && l.left <= l.total && l.rate >= 0 && l.emi > 0 && real(l.next) && l.day > 0 && (!l.left || runDown(l.left, l.rate, l.emi)));
    keep('carried', (c) => /^\d{4}-\d\d$/.test(c.from) && word(c.to) && c.amount >= 0);
    s.kinds = s.kinds && typeof s.kinds === 'object' && !Array.isArray(s.kinds) ? Object.fromEntries(Object.entries(s.kinds).filter(([, v]) => typeof v === 'boolean')) : {};
    if (![20, 30, 40, 50, 60].includes(s.wantGoal)) s.wantGoal = 40;
    // Saved before there were subscriptions: the sample gets the sample ones, and one's own lists stay as they are
    if (!Array.isArray(saved.notPlans) && s.bills.some((b) => b.name === 'Water can')) {
      const music = s.bills.find((b) => b.name === 'Music and video'); if (music) music.plan = true;
      let id = Math.max(0, ...s.bills.map((b) => b.id)); for (const b of base.bills) if (b.plan && b.name !== 'Music and video') s.bills.push({ ...b, id: ++id });
      const card = s.accounts.find((a) => a.kind === 'card' && a.name === 'Credit card'); if (card && !(card.rate > 0)) Object.assign(card, { rate: 3.5, tax: 18, due: 5, min: 5, from: 1 });
    }
    for (const a of s.accounts) if (a.kind === 'card' && !(a.rate > 0 && a.rate <= 20 && (a.tax || 0) >= 0)) delete a.rate;
    for (const b of s.bills) if (!Array.isArray(b.was)) delete b.was;
    if (typeof s.lang !== 'string') s.lang = 'en';
    if (![0, 1, 3, 7, 14].includes(s.remind)) s.remind = 7;
    s.notPlans = Array.isArray(s.notPlans) ? s.notPlans.filter((x) => typeof x === 'string') : [];
    if (typeof s.carryTo !== 'string') s.carryTo = 'ask';
    if (!/^\d{4}-\d\d$/.test(s.carrySince)) s.carrySince = SCULPTURE_MONTH;
    s.name = typeof s.name === 'string' ? s.name.slice(0, 30) : '';
    s.calm = s.calm === true;
    if (![0, 70, 80, 90].includes(s.warn)) delete s.warn;      // not chosen: 80
    const parts = CATEGORIES.map((c) => s.shares?.[c.id]);
    if (!parts.every((n) => Number.isInteger(n) && n >= 0) || parts.reduce((a, b) => a + b) > 100) s.shares = base.shares;
    s.goals = Array.isArray(s.goals) ? s.goals.filter((g) => g && typeof g.name === 'string' && g.target > 0 && g.saved >= 0 && /^#[0-9A-F]{6}$/i.test(g.color)) : base.goals;
    for (const g of s.goals) if (!real(g.by)) delete g.by;
    if (!(s.budget > 0)) s.budget = DEFAULT_BUDGET;
    if (typeof s.filter !== 'string') s.filter = 'all';
    return s;
  }
  /* ---------- who is here ---------- */
  // A visitor's own try-out stays in this browser. Someone signed in has a copy of what the server
  // holds, under their own account number, so that one person's figures never mix with another's.
  // "Keep me signed in" uses localStorage; without it everything goes when the browser is closed.
  const ACCOUNT = 'jarlume-account';
  const box = (kept) => { try { return kept ? localStorage : sessionStorage; } catch { return null; } };
  const stored = (kept, key) => { try { return JSON.parse(box(kept).getItem(key)); } catch { return null; } };
  const store = (kept, key, value) => { try { box(kept).setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } catch { /* storage may be blocked or full */ } };
  const forget = (kept, key) => { try { box(kept).removeItem(key); } catch { /* storage may be blocked */ } };
  /** { token, user, keep } of the person signed in, or null for a visitor. token is null once it has run out. */
  let me = stored(false, ACCOUNT) || stored(true, ACCOUNT);
  if (!me?.user?.id) me = null;
  const copyKey = () => 'jarlume-copy-' + me.user.id;
  const copy = me && stored(me.keep, copyKey());

  function writeStore() {
    if (me) keepCopy(); else store(true, STORE_KEY, state);
    touched();
  }
  /** What a new account starts with: the settings, and nothing in the lists. */
  function emptyState(from = freshState()) {
    return { ...freshState(), currency: from.currency, pin: from.pin, budget: from.budget, name: from.name, shares: from.shares, calm: from.calm, remind: from.remind, warn: from.warn, lang: from.lang, graph: from.graph, wantGoal: from.wantGoal,
      expenses: [], goals: [], bills: [], income: [], transfers: [], people: [], shared: [], settled: [], loans: [], subs: [],
      accounts: [{ id: 1, name: 'Bank', kind: 'bank', start: 0 }, { id: 2, name: 'Cash', kind: 'cash', start: 0 }] };
  }

  let state = me ? restore(copy?.state || emptyState()) : restore(stored(true, STORE_KEY));

  /* ---------- currency rates ---------- */
  // Amounts are kept in rupees. What was typed in dollars must still read the same tomorrow, so the
  // rate of the chosen currency is pinned when it is chosen; all the others follow the day's rates.
  let dayRates = Object.fromEntries(Object.entries(CURRENCIES).map(([code, c]) => [code, c.rupees])), rateDate = RATE_DATE;
  function useRates() {
    if (state.pin?.cur !== state.currency) state.pin = { cur: state.currency, rupees: CURRENCIES[state.currency].rupees };
    const k = state.pin.rupees / dayRates[state.pin.cur];
    for (const [code, c] of Object.entries(CURRENCIES)) c.rupees = code === state.pin.cur ? state.pin.rupees : dayRates[code] * k;
  }
  async function loadRates() {
    const got = await api('/api/public/rates').catch(() => null); if (!got?.rupees) return;
    for (const code of Object.keys(CURRENCIES)) if (got.rupees[code] > 0) dayRates[code] = got.rupees[code];
    rateDate = asDate(got.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    commit();
  }

  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'style') node.style.cssText = v;
      else node.setAttribute(k, v);
    }
    node.append(...children);
    return node;
  }
  const swatch = (cat) => el('span', { class: 'swatch', style: `--c:${CAT[cat].color}`, 'aria-hidden': 'true' });
  function round2(n) { return Math.round(n * 100) / 100; }      // hoisted: saved loans are checked before this line runs
  const sum = (list) => list.reduce((t, e) => t + e.amount, 0);
  const inMonth = (month) => state.expenses.filter((e) => e.date.startsWith(month));
  const dayOf = (date) => +date.slice(8);
  const daysIn = (month) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const asDate = (iso) => new Date(iso + 'T00:00:00Z');
  const monthLabel = (m) => asDate(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dayLabel = (iso) => asDate(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  const formatters = {};
  function money(rupees, currency = state.currency) {
    const c = CURRENCIES[currency];
    const value = Number((rupees / c.rupees).toFixed(Math.max(2, c.digits)));
    // Rupees show paise only when there are some
    const digits = currency === 'INR' && !Number.isInteger(value) ? 2 : c.digits;
    // Millions of a low-value currency would not fit on a label, so shorten them: 109.6M
    const short = Math.abs(value) >= (c.rupees < 0.0001 ? 1e6 : 1e7) && c.rupees < 0.02;
    const key = [c.locale, digits, short].join();
    formatters[key] ||= new Intl.NumberFormat(c.locale, short
      ? { notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 1 }
      : { minimumFractionDigits: digits, maximumFractionDigits: digits });
    // Letters need a space before the figure (AED 120), signs do not (₹120)
    return (value < 0 ? '-' : '') + c.symbol + (/[A-Za-z.]$/.test(c.symbol) ? '\u00a0' : '') + formatters[key].format(Math.abs(value));
  }
  /** Amount as it is typed in the current currency, with no symbol or commas. */
  function plain(rupees) {
    const c = CURRENCIES[state.currency];
    const v = rupees / c.rupees;
    return c.digits ? v.toFixed(c.digits) : state.currency === 'INR' ? String(round2(v)) : String(Math.round(v));
  }
  function parseAmount(text) {
    const cleaned = String(text).replace(/[,\s]/g, '');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return NaN;
    return parseFloat(cleaned) * CURRENCIES[state.currency].rupees;
  }

  /* ---------- derived figures for the 3D month ---------- */
  function sculptureData() {
    const list = inMonth(SCULPTURE_MONTH);
    const total = sum(list);
    const byKey = new Map();
    for (const e of list) {
      const key = `${dayOf(e.date)}:${e.cat}`;
      const slab = byKey.get(key) || { key, day: dayOf(e.date), cat: e.cat, amount: 0 };
      slab.amount += e.amount;
      byKey.set(key, slab);
    }
    const slabs = [...byKey.values()].sort((a, b) => a.day - b.day || CAT[a.cat].index - CAT[b.cat].index);
    const cats = CATEGORIES
      .map((c) => ({ id: c.id, name: c.name, color: c.color, total: sum(list.filter((e) => e.cat === c.id)) }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
    const daysLeft = Math.max(1, daysIn(SCULPTURE_MONTH) - dayOf(TODAY));      // on the last day, today is all there is
    const budget = budgetOf(SCULPTURE_MONTH);
    return { list, slabs, cats, total, budget, left: round2(budget - total), daysLeft };
  }

  /* =================================================================
     Coins. Every coin on the page stands for the same amount, picked
     from 1, 2, 5, 10, 20 ... in the currency on show, so that the
     monthly amount is a few hundred coins. Shared by the 3D scene and
     the static SVG version.
     ================================================================= */
  const MAX_COINS = 600;
  function coinValue(data) {
    const unit = CURRENCIES[state.currency].rupees;
    const base = Math.max(data.budget, data.total) / unit;
    const least = CURRENCIES[state.currency].digits || state.currency === 'INR' ? 0.01 : 1;
    let size = 10 ** Math.floor(Math.log10(base / MAX_COINS));
    let value = [1, 2, 5, 10].map((m) => m * size).find((v) => base / v <= MAX_COINS * 1.0001);
    return Math.max(least, value) * unit;           // in rupees, like every other figure
  }
  /** Turns amounts into whole coins. Anything spent is at least one coin. */
  function coinPlan(data) {
    const value = coinValue(data);
    const spent = data.slabs.map((s) => ({ ...s, coins: Math.max(1, Math.round(s.amount / value)) }));
    const left = data.left > 0 ? Math.round(data.left / value) : 0;
    return { value, spent, left, full: Math.round(data.budget / value) };
  }

  const FIRST_COL = (asDate(SCULPTURE_MONTH + '-01').getUTCDay() + 6) % 7;   // weeks start on Monday
  const DAY_COUNT = daysIn(SCULPTURE_MONTH);
  const ROWS = Math.ceil((FIRST_COL + DAY_COUNT) / 7);

  /** The coins of one day in at most two piles, bottom to top. Two categories get a pile each when that is fair. */
  function dayPiles(spentOfDay) {
    const coins = spentOfDay.flatMap((s) => Array.from({ length: s.coins }, (_, i) => ({ key: s.key, cat: s.cat, i })));
    const n = coins.length;
    if (n <= 7) return [coins];
    let cut = Math.ceil(n / 2), run = 0;
    for (const s of spentOfDay) { run += s.coins; if (run < n && Math.max(run, n - run) <= n * 0.68) cut = run; }
    return [coins.slice(0, cut), coins.slice(cut)];
  }
  /** The unspent coins shared out over the days still to come. */
  function leftPiles(count, days) {
    // One pile for each day to come. With more than a week to go, each pile is a run of days.
    const piles = Math.min(7, days), first = DAY_COUNT - days + 1;
    return Array.from({ length: piles }, (_, i) => {
      const a = Math.round(i * days / piles), b = Math.round((i + 1) * days / piles);
      const upTo = (d) => Math.ceil(count * d / days - 1e-9);
      return { from: first + a, to: first + b - 1, days: b - a, n: upTo(b) - upTo(a) };
    });
  }

  /* =================================================================
     App rendering
     ================================================================= */
  const listeners = [];
  const onChange = (fn) => listeners.push(fn);
  let undo = null, toastTimer = 0;

  function buildOnce() {
    for (const node of document.querySelectorAll('.mn')) node.textContent = MONTH_NAME;
    for (const node of document.querySelectorAll('.mend')) node.textContent = `${DAY_COUNT} ${MONTH_NAME}`;
    const option = (code) => el('option', { value: code, text: `${code}, ${CURRENCIES[code].name}` });
    const rest = Object.keys(CURRENCIES).filter((code) => !COMMON.includes(code));
    $('currency').append(
      el('optgroup', { label: 'Common' }, ...COMMON.map(option)),
      el('optgroup', { label: 'All others, A to Z' }, ...rest.map(option)));
    for (const node of document.querySelectorAll('.cur-count')) node.textContent = Object.keys(CURRENCIES).length;
    for (const c of CATEGORIES) {
      $('key').append(el('li', {}, swatch(c.id), el('span', { text: c.name })));
      const input = el('input', { type: 'radio', name: 'cat', value: c.id });
      $('picks').append(el('label', { class: 'pick' }, input, el('span', { class: 'face' }, swatch(c.id), c.name)));
    }
  }

  function visibleExpenses() {
    const q = state.search.trim().toLowerCase();
    return inMonth(state.month).filter((e) =>
      matches(e, state.filter) &&
      (!q || e.note.toLowerCase().includes(q) || catName(e).toLowerCase().includes(q)));
  }

  function renderStory() {
    const d = sculptureData();
    const top = d.cats[0];
    $('whereText').textContent = top
      ? `${top.name} took the most: ${money(top.total)}, or ${Math.round(top.total / d.total * 100)}% of the ${money(d.total)} spent in ${MONTH_NAME}.`
      : `Nothing is recorded for ${MONTH_NAME} yet. Add an expense and it will show up here.`;
    $('leftText').textContent = d.left > 0
      ? `${money(d.left)} of ${money(d.budget)} is unspent. Pour it out and there is ${money(Math.floor(d.left / d.daysLeft))} for ${d.daysLeft === 1 ? 'the last day' : `each of the ${d.daysLeft} days to go`}.`
      : d.left === 0 ? `All of the ${money(d.budget)} is spent, so the jar is empty.`
      : `${MONTH_NAME} is ${money(-d.left)} over its ${money(d.budget)} budget, so the jar is empty.`;
    $('coinText').textContent = `One coin is ${money(coinPlan(d).value)}. The ones you spent sit on their day. ${d.left > 0 ? 'The rest are still in the jar.' : 'The jar is empty.'}`;
    if (document.documentElement.classList.contains('no3d')) renderFlat(d);
  }

  function renderSummary() {
    const list = inMonth(state.month), total = sum(list), whole = budgetOf(state.month), left = round2(whole - total);
    const i = MONTHS.indexOf(state.month);
    $('monthName').textContent = monthLabel(state.month);
    $('prevMonth').disabled = i === 0;
    $('nextMonth').disabled = i === MONTHS.length - 1;
    $('monthTotal').textContent = money(total);
    $('monthTotal').style.setProperty('--len', money(total).length);
    $('leftLabel').textContent = left < 0 ? 'Over budget by' : state.month === SCULPTURE_MONTH ? 'Left to spend' : 'Left unspent';
    $('budgetLeft').textContent = money(Math.abs(left));
    $('budgetText').textContent = `of ${money(whole)}`;

    const cats = CATEGORIES.map((c) => ({ ...c, total: sum(list.filter((e) => e.cat === c.id)) }))
      .filter((c) => c.total).sort((a, b) => b.total - a.total);
    $('meter').replaceChildren(
      ...cats.map((c) => el('i', { style: `--c:${c.color};flex:${c.total} 0 0` })),
      ...(left > 0 ? [el('i', { class: 'rest', style: `flex:${left} 0 0` })] : []));
    $('meter').setAttribute('aria-label', `${money(total)} spent of a ${money(whole)} budget`);

    const max = Math.max(1, ...cats.map((c) => c.total));
    $('breakdown').replaceChildren(...(cats.length ? cats.map((c) => el('li', {},
      el('div', { class: 'row' },
        el('span', { class: 'cat-name' }, swatch(c.id), c.name),
        el('span', { class: 'num', text: money(c.total) })),
      el('div', { class: 'bar', style: `--c:${c.color};width:${c.total / max * 100}%` })))
      : [el('li', { text: 'Nothing recorded this month.' })]));
  }

  /* ---------- daily chart: stacked columns, drawn at real pixel size ---------- */
  let chartGeo = null;
  const SVG = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, text) {
    const n = document.createElementNS(SVG, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function niceStep(max, count) {
    const raw = max / count, p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw);
  }
  function renderChart() {
    const box = $('chart');
    const width = box.clientWidth || 380, height = 232, bottom = 24, topPad = 12;
    const list = visibleExpenses();
    const n = daysIn(state.month);
    const days = Array.from({ length: n }, (_, i) => {
      const items = list.filter((e) => dayOf(e.date) === i + 1);
      return { day: i + 1, total: sum(items), cats: CATEGORIES.map((c) => ({ id: c.id, total: sum(items.filter((e) => e.cat === c.id)) })).filter((c) => c.total) };
    });
    const unit = CURRENCIES[state.currency].rupees;
    const maxValue = Math.max(...days.map((d) => d.total)) / unit;
    const step = maxValue > 0 ? niceStep(maxValue, 3) : 1;
    const top = maxValue > 0 ? Math.ceil(maxValue / step) * step : 3;
    const tickText = (v) => {
      const t = money(v * unit);
      return Number.isInteger(v) ? t.replace(/\.00$/, '') : t;
    };
    const ticks = maxValue > 0 ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) : [0];
    const left = Math.max(...ticks.map((t) => tickText(t).length)) * 7.4 + 10;
    const plotH = height - bottom - topPad, y0 = topPad + plotH;
    const slot = (width - left) / n, barW = Math.min(18, slot - 3);
    const y = (v) => y0 - v / unit / top * plotH;

    const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    svg.append(s('rect', { class: 'hot', id: 'hot', x: 0, y: topPad, width: slot, height: plotH, rx: 4, visibility: 'hidden' }));
    for (const t of ticks) {
      const ty = y(t * unit);
      svg.append(s('line', { class: t ? 'grid' : 'base', x1: left, x2: width, y1: ty, y2: ty }));
      svg.append(s('text', { x: left - 8, y: ty + 4.500, 'text-anchor': 'end', class: 'num' }, tickText(t)));
    }
    for (const d of days) {
      const x = left + (d.day - 1) * slot + (slot - barW) / 2;
      let run = 0;
      d.cats.forEach((c, i) => {
        const yb = y(run) - (i ? 1 : 0), yt = y(run + c.total);
        run += c.total;
        const h = Math.max(1.5, yb - yt - (i < d.cats.length - 1 ? 1 : 0)), yy = yb - h;
        const r = i === d.cats.length - 1 ? Math.min(3.5, h, barW / 2) : 0;
        const outline = `M${x} ${yb}V${yy + r}q0 ${-r} ${r} ${-r}H${x + barW - r}q${r} 0 ${r} ${r}V${yb}z`;
        svg.append(s('path', { fill: CAT[c.id].color, d: outline }));
      });
      if (d.day === 1 || d.day % 7 === 1 && d.day < n) svg.append(s('text', { x: x + barW / 2, y: height - 5, 'text-anchor': 'middle' }, d.day));
    }
    if (!(maxValue > 0)) svg.append(s('text', { x: left + (width - left) / 2, y: height / 2, 'text-anchor': 'middle' }, 'No spending to show'));
    box.querySelector('svg')?.remove();
    box.prepend(svg);
    const what = state.filter !== 'all' ? filterName() : 'all categories';
    const peak = days.reduce((a, b) => (b.total > a.total ? b : a));
    box.setAttribute('aria-label', `Spending for each day of ${monthLabel(state.month)}, ${what}. ` +
      (peak.total ? `Highest on day ${peak.day}: ${money(peak.total)}. Use the arrow keys to read each day.` : 'No spending.'));
    chartGeo = { left, slot, days, width };
    showTip(null);
  }
  let tipDay = null;
  function showTip(day) {
    tipDay = day;
    const tip = $('tip'), hot = document.getElementById('hot');
    if (!day) { tip.hidden = true; hot?.setAttribute('visibility', 'hidden'); return; }
    const d = chartGeo.days[day - 1];
    hot.setAttribute('x', chartGeo.left + (day - 1) * chartGeo.slot);
    hot.setAttribute('visibility', 'visible');
    const ul = el('ul', {}, ...d.cats.map((c) => el('li', {}, swatch(c.id), `${CAT[c.id].name} ${money(c.total)}`)));
    tip.replaceChildren(el('span', { text: dayLabel(`${state.month}-${String(day).padStart(2, '0')}`) }), el('b', { text: d.total ? money(d.total) : 'Nothing spent' }), ul);
    tip.hidden = false;
    const x = chartGeo.left + (day - 0.5) * chartGeo.slot, w = tip.offsetWidth;
    const left = x + 14 + w > chartGeo.width ? x - 14 - w : x + 14;
    tip.style.transform = `translate(${Math.max(0, Math.min(chartGeo.width - w, left))}px, 4px)`;
  }

  /* ---------- list ---------- */
  const ICON = {
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  };
  function iconButton(kind, label, id) {
    const b = el('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: kind === 'edit' ? 'Edit' : 'Delete', [`data-${kind}`]: id });
    const svg = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    svg.append(s('path', { d: ICON[kind] }));
    b.append(svg);
    return b;
  }
  function renderList() {
    const all = visibleExpenses().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const LIMIT = 10;
    const shown = state.showAll ? all : all.slice(0, LIMIT);
    const filtered = state.search.trim() || state.filter !== 'all';
    $('resultLine').textContent = all.length
      ? `${all.length} ${all.length === 1 ? 'expense' : 'expenses'}, ${money(sum(all))}`
      : '';
    const byDate = new Map();
    for (const e of shown) byDate.set(e.date, [...(byDate.get(e.date) || []), e]);
    const groups = [...byDate].map(([date, items]) => {
      const whole = all.filter((e) => e.date === date);
      return el('section', { class: 'day-group' },
        el('h4', {}, el('span', { text: dayLabel(date) }), el('span', { class: 'num', text: money(sum(whole)) })),
        el('ul', {}, ...items.map((e) => {
          const title = e.note || catName(e);
          return el('li', { class: 'expense' + (state.draft.editing === e.id ? ' editing' : ''), 'data-id': e.id },
            swatch(e.cat),
            el('div', { class: 'what' }, el('b', { text: title }), el('span', { text: `${catName(e)}, from ${acctOf(e).name}` })),
            el('span', { class: 'amt num', text: money(e.amount) }),
            el('span', { class: 'row-actions' }, iconButton('edit', `Edit ${title}, ${money(e.amount)}`, e.id), iconButton('remove', `Delete ${title}, ${money(e.amount)}`, e.id)));
        })));
    });
    if (!all.length) {
      groups.push(el('p', { class: 'empty', text: filtered
        ? `No expenses in ${monthLabel(state.month)} match. Try another word or category.`
        : `No expenses in ${monthLabel(state.month)}. Add the first one with the form.` }));
    }
    $('list').replaceChildren(...groups);
    $('showAll').hidden = all.length <= LIMIT;
    $('showAll').style.display = all.length <= LIMIT ? 'none' : '';
    $('showAll').textContent = state.showAll ? 'Show fewer' : `Show all ${all.length}`;
  }

  /* ---------- form ---------- */
  function renderForm() {
    const d = state.draft, c = CURRENCIES[state.currency], editing = d.editing != null;
    $('entryTitle').textContent = editing ? 'Edit expense' : 'Add an expense';
    $('submitBtn').textContent = editing ? 'Save changes' : 'Add expense';
    $('cancelEdit').hidden = !editing;
    $('cancelEdit').style.display = editing ? '' : 'none';
    $('amountSymbol').textContent = c.symbol;
    document.querySelector('.amount-box').style.setProperty('--symbol-w', c.symbol.length > 3 ? '116px' : c.symbol.length > 1 ? '76px' : '40px');
    if ($('amount').value !== d.amount) $('amount').value = d.amount;
    if ($('note').value !== d.note) $('note').value = d.note;
    if ($('date').value !== d.date) $('date').value = d.date;
    for (const r of document.querySelectorAll('input[name=cat]')) r.checked = r.value === (subOf(d.sub) ? 's:' + d.sub : d.cat);
    $('acct').value = d.acct && state.accounts.some((a) => a.id === d.acct) ? d.acct : state.accounts[0].id;
  }
  function setError(field, message) {
    $(field + 'Error').textContent = message;
    $(field).toggleAttribute('aria-invalid', !!message);
    if (message) $(field).setAttribute('aria-invalid', 'true');
  }
  const defaultDate = (month) => (month === TODAY.slice(0, 7) ? TODAY : `${month}-${daysIn(month)}`);

  function submitEntry(event) {
    event.preventDefault();
    const d = state.draft;
    // An untouched amount keeps its exact rupee value, whatever currency is showing
    const rupees = d.rupees != null ? d.rupees : parseAmount(d.amount);
    setError('amount', !(rupees > 0) ? 'Enter an amount above zero, using numbers only.' : rupees > 1e7 ? `Enter an amount under ${money(1e7)}.` : '');
    const dateOk = d.date >= '2000-01-01' && d.date <= TODAY;
    setError('date', dateOk ? '' : d.date > TODAY ? 'Pick a date up to today. Add what is still to come on the Bills page.' : 'Pick a date up to today.');
    if ($('amountError').textContent) return $('amount').focus();
    if (!dateOk) return $('date').focus();

    const record = { date: d.date, cat: d.cat, sub: d.sub, acct: +$('acct').value, need: d.need, amount: round2(rupees), note: d.note.trim() };
    const editing = state.expenses.find((e) => e.id === d.editing);
    if (editing) Object.assign(editing, record);
    else state.expenses.push({ id: newId(state.expenses), ...record });
    state.month = d.date.slice(0, 7);
    if (!editing) { state.search = ''; state.filter = 'all'; }
    state.draft = { ...freshDraft(), date: defaultDate(state.month), cat: d.cat, sub: d.sub, acct: record.acct };
    commit();
    const inSculpture = state.month === SCULPTURE_MONTH;
    toast(editing ? 'Changes saved' : `Added ${money(record.amount)}`, inSculpture ? 'See it on the tray' : '', async () => {
      await show('home');
      if (document.documentElement.classList.contains('no3d')) return $('panel0').scrollIntoView({ block: 'center' });
      $('month').scrollIntoView();
      Jarlume.pickDay?.(dayOf(record.date));
    });
  }
  function startEdit(id) {
    const e = state.expenses.find((x) => x.id === id);
    if (!e) return;
    state.draft = { editing: id, amount: plain(e.amount), rupees: e.amount, cat: e.cat, sub: e.sub, acct: acctOf(e).id, need: e.need, date: e.date, note: e.note };
    setError('amount', ''); setError('date', '');
    commit();
    $('entryTitle').scrollIntoView({ block: innerWidth > 1000 ? 'nearest' : 'center' });
    $('amount').focus({ preventScroll: true });
    $('amount').select();
  }
  function removeExpense(id, from = 'edit') {
    const index = state.expenses.findIndex((e) => e.id === id);
    if (index < 0) return;
    const [gone] = state.expenses.splice(index, 1);
    if (state.draft.editing === id) state.draft = freshDraft();
    commit();
    toast(`Deleted ${gone.note || CAT[gone.cat].name}`, 'Undo', () => {
      state.expenses.splice(index, 0, gone);
      commit();
      document.querySelector(`[data-${from}="${id}"]`)?.focus();
    });
    $('toastBtn').focus({ preventScroll: true });
  }
  function toast(message, action, fn) {
    clearTimeout(toastTimer);
    $('toastText').textContent = message; $('toastText').hidden = !message;
    $('toastWarn').replaceChildren(...(fresh || []).map((text) => el('b', { text }))); $('toastWarn').hidden = !fresh; fresh = null;
    $('toastBtn').textContent = action || '';
    $('toastBtn').style.display = action ? '' : 'none';
    undo = fn;
    $('toast').hidden = false;
    holdToast();
  }
  const hideToast = () => { $('toast').hidden = true; undo = null; };
  function holdToast() { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 9000); }

  /* ---------- smart plan: split the monthly amount, then turn what is left into things to buy ---------- */
  function planData() {
    const d = sculptureData();
    return CATEGORIES.map((c) => {
      const planned = d.budget * state.shares[c.id] / 100;
      const spent = d.cats.find((q) => q.id === c.id)?.total || 0;
      const left = planned - spent;
      const usable = Math.max(0, Math.min(left, d.left));     // never suggest more than the month has left
      const byNote = new Map();
      for (const e of state.expenses) {
        if (e.cat !== c.id || !e.note) continue;
        const item = byNote.get(e.note) || { note: e.note, count: 0, total: 0 };
        item.count++; item.total += e.amount;
        byNote.set(e.note, item);
      }
      const ideas = [...byNote.values()]
        .map((q) => ({ ...q, price: q.total / q.count, times: Math.floor(usable / (q.total / q.count)) }))
        .filter((q) => q.times > 0)
        .sort((a, b) => b.count - a.count || b.price - a.price)
        .slice(0, 2);
      return { ...c, planned, spent, left, usable, ideas };
    });
  }
  /* ---------- spending warnings: at 80% of a category or of the month, and again when it is over ---------- */
  /** Where "nearly used" begins on the Plan page and the overview, also for those who want no warnings. */
  const nearly = () => (state.warn ?? 80) || 85;
  function warnings(at = state.warn ?? 80) {
    if (!at) return [];
    const d = sculptureData(), all = [{ id: 'month', name: 'The whole month', color: '#F5A81C', spent: d.total, planned: d.budget }, ...planData()];
    return all.filter((c) => c.planned > 0 && c.spent >= c.planned * at / 100).map((c) => {
      const left = round2(c.planned - c.spent), over = left < 0;
      return { ...c, over, text: over ? `${c.name}: ${money(-left)} over` : `${c.name}: ${Math.floor(c.spent / c.planned * 100 + 1e-9)}% used, ${money(left)} left` };
    });
  }
  let warned = null, fresh = null;
  /** After each change: did it push something past a line? Only new spending does, not a smaller budget. */
  function lookForWarnings() {
    const spent = Object.fromEntries([['month', sculptureData().total], ...planData().map((c) => [c.id, c.spent])]), was = warned, now = warnings();
    warned = { spent, level: Object.fromEntries(now.map((w) => [w.id, w.over ? 2 : 1])) };
    if (!was || sync.quiet) return;
    const news = now.filter((w) => warned.level[w.id] > (was.level[w.id] || 0) && w.spent > was.spent[w.id] + 0.004); if (!news.length) return;
    fresh = news.sort((a, b) => b.over - a.over).slice(0, 2).map((w) => w.text);
    setTimeout(() => { if (fresh) toast(''); });          // nothing else spoke up, so this does
  }
  function renderWarnings() {
    $('todayWarn').replaceChildren(...warnings().map((w) => el('li', { class: w.over ? 'over' : '', style: `--c:${w.color}`, text: w.text })));
    $('setWarn').value = String(state.warn ?? 80);
  }
  function renderPlan() {
    const d = sculptureData();
    if (document.activeElement !== $('planAmount')) $('planAmount').value = plain(state.budget);
    const symbol = CURRENCIES[state.currency].symbol;
    $('planSymbol').textContent = symbol;
    $('presets').replaceChildren(...[3000, 5000, 10000].map((rupees) => {
      // A round figure in whichever currency is showing
      const unit = CURRENCIES[state.currency].rupees, v = rupees / unit, size = 10 ** Math.floor(Math.log10(v));
      const value = Math.round(v / size) * size * unit;
      return el('button', { type: 'button', class: 'num', 'data-budget': value, 'aria-pressed': Math.abs(value - state.budget) < 0.005,
        text: money(value).replace(/\.00$/, '') });
    }));
    $('safeText').textContent = d.left > 0
      ? `You have spent ${money(d.total)}, so ${money(d.left)} is left. Keep to ${money(Math.floor(d.left / d.daysLeft))} a day and it lasts until the ${DAY_COUNT}${DAY_COUNT === 31 ? 'st' : 'th'}.${d.budget > state.budget ? ` This counts the ${money(round2(d.budget - state.budget))} you carried over.` : ''}`
      : `You have spent ${money(d.total)}. ${d.left < 0 ? `That is ${money(-d.left)} over, so there is nothing left to plan.` : `Nothing is left for ${MONTH_NAME}.`}`;
    $('planList').replaceChildren(...planData().sort((a, b) => b.left - a.left).map((c) => {
      const used = c.planned > 0 ? c.spent / c.planned : c.spent > 0 ? 2 : 0;
      const state_ = used > 1 ? `${money(c.spent - c.planned)} over` : `${money(c.left)} left`;
      const idea = used > 1 ? 'Spent more than its share.'
        : c.ideas.length ? 'Enough for ' + c.ideas.map((q) => `${q.times} × ${q.note} (${money(round2(q.price))})`).join(', or ')
        : c.usable > 0 ? 'Too little for your usual buys. Save it for next month.' : 'Nothing left to spend here.';
      return el('li', { style: `--c:${c.color}` },
        el('div', { class: 'awning-shade', 'aria-hidden': 'true' }, el('div', { class: 'awning' })),
        el('div', { class: 'front num' },
          el('span', { class: 'shop-name', text: c.name }),
          el('span', { class: 'amount-left', text: state_ }),
          el('div', { class: 'track' }, el('i', { style: `width:${Math.min(100, used * 100)}%` })),
          el('span', { class: 'idea', text: idea }),
          el('span', { class: 'of', text: `${money(c.spent)} of ${money(round2(c.planned))}` + (used >= nearly() / 100 && used <= 1 ? ', nearly used' : '') })));
    }));
  }

  function renderCurrencies() {
    const now = CURRENCIES[state.currency];
    $('currency').value = state.currency;
    $('curShort').textContent = /[A-Za-z]/.test(now.symbol) ? state.currency : `${now.symbol} ${state.currency}`;
    // One unit of the chosen currency in rupees, or of the dollar when rupees are chosen
    const code = state.currency === 'INR' ? 'USD' : state.currency, rate = dayRates[code];
    const many = rate < 0.1 ? 1000 : 1;
    $('rateText').textContent = `${many.toLocaleString('en-US')} ${code} = ₹${(rate * many).toLocaleString('en-IN', { maximumSignificantDigits: 4 })} on ${rateDate}. `;
  }
  function setCurrency(code) {
    if (!CURRENCIES[code]) return;
    state.currency = code;
    if (state.draft.rupees != null) state.draft.amount = plain(state.draft.rupees);
    commit();
  }

  /* ---------- today: one tap for the usual things, and a bill that fills up ---------- */
  /** What was bought most often before today, so the coins never swap places while they are being tapped. */
  function usualBuys() {
    const byNote = new Map();
    for (const e of [...state.expenses].sort((a, b) => a.date.localeCompare(b.date))) {
      if (e.date >= TODAY || !e.note || e.cat === 'bills') continue;
      const item = byNote.get(e.note) || { note: e.note, count: 0 };
      byNote.set(e.note, { ...item, count: item.count + 1, amount: e.amount, cat: e.cat });     // the latest price
    }
    return [...byNote.values()].sort((a, b) => b.count - a.count || a.amount - b.amount).slice(0, 8);
  }
  let printed = null;                  // id of the line that has just been added
  function renderToday() {
    const symbol = CURRENCIES[state.currency].symbol, d = sculptureData();
    const list = state.expenses.filter((e) => e.date === TODAY).sort((a, b) => b.id - a.id);
    const had = document.activeElement?.dataset?.usual;
    $('usual').replaceChildren(...usualBuys().map((q, i) => {
      const price = money(q.amount).replace(symbol, '').trim();
      return el('li', {}, el('button', { type: 'button', 'data-usual': i, 'aria-label': `Add ${q.note}, ${money(q.amount)}` },
        el('span', { class: 'coin num' + (symbol.length > 1 ? ' two' : ''), style: `--c:${CAT[q.cat].color};--len:${symbol.length > 1 ? price.length : price.length + 1}` },
          el('span', { text: symbol }), el('span', { text: price })),
        el('span', { class: 'what', text: q.note })));
    }));
    if (had) $('usual').querySelector(`[data-usual="${had}"]`)?.focus({ preventScroll: true });
    $('todaySymbol').textContent = symbol;
    $('todayDate').textContent = dayLabel(TODAY);
    const LINES = 6;
    $('todayList').replaceChildren(...(list.length ? list.slice(0, LINES).map((e) => {
      const title = e.note || CAT[e.cat].name, x = iconButton('remove', `Remove ${title}, ${money(e.amount)}`, e.id);
      x.removeAttribute('data-remove'); x.dataset.bill = e.id; x.title = 'Remove';
      return el('li', { class: e.id === printed ? 'fresh' : '' }, swatch(e.cat), el('span', { text: title }), el('span', { class: 'num', text: money(e.amount) }), x);
    }) : [el('li', { class: 'none', text: 'Nothing yet. Tap a coin to add the first one.' })]),
    ...(list.length > LINES ? [el('li', { class: 'none', text: `and ${list.length - LINES} more` })] : []));
    printed = null;
    $('todayTotal').textContent = money(sum(list));
    $('todayLeft').textContent = d.left > 0
      ? `${money(d.left)} is left for the ${d.daysLeft === 1 ? 'last day' : `${d.daysLeft} days to go. That is ${money(Math.floor(d.left / d.daysLeft))} a day`}.`
      : d.left === 0 ? 'That was the last of this month’s money.' : `${MONTH_NAME} is now ${money(-d.left)} over budget.`;
  }
  function addToday(record, from) {
    const id = newId(state.expenses), start = from?.getBoundingClientRect();
    state.expenses.push({ id, date: TODAY, acct: [...state.expenses].reverse().find((e) => e.note && e.note === record.note)?.acct || state.accounts[0].id, ...record });
    state.month = SCULPTURE_MONTH; printed = id;
    commit();
    if (!start || calm.matches) return;
    // The coin itself travels to the bill
    const end = $('todayBill').getBoundingClientRect(), coin = from.cloneNode(true);
    coin.classList.add('flying'); coin.setAttribute('aria-hidden', 'true');
    Object.assign(coin.style, { left: start.left + 'px', top: start.top + 'px', width: start.width + 'px', height: start.height + 'px' });
    document.body.append(coin);
    const dx = end.left + end.width / 2 - start.left - start.width / 2, dy = Math.min(end.top + 90, innerHeight - 40) - start.top;
    coin.animate([
      { transform: 'none' },
      { transform: `translate(${dx * 0.5}px, ${Math.min(0, dy) - 90}px) rotate(200deg) scale(1.1)`, offset: 0.5, easing: 'ease-in' },
      { transform: `translate(${dx}px, ${dy}px) rotate(360deg) scale(.35)`, opacity: 1, offset: 0.98 },
      { transform: `translate(${dx}px, ${dy}px) rotate(360deg) scale(.35)`, opacity: 0 },
    ], { duration: 620, easing: 'ease-out' }).finished.catch(() => {}).then(() => coin.remove());
  }

  /* ---------- pages: sixteen pages, one set of figures ---------- */
  const PAGES = { home: ['story'], plan: ['plan'], app: ['app'], today: ['today'], save: ['save'], settings: ['settings'], overview: ['overview'], bills: ['bills'], accounts: ['accounts'], shared: ['shared'], reports: ['reports'], summary: ['summary'], loans: ['loans'], subs: ['subs'], needs: ['needs'], account: ['account'] };
  const PAGE_OF = { month: 'home', where: 'home', left: 'home', plan: 'plan', app: 'app', today: 'today', save: 'save', goals: 'save', settings: 'settings', overview: 'overview', bills: 'bills', accounts: 'accounts', shared: 'shared', reports: 'reports', summary: 'summary', loans: 'loans', subs: 'subs', needs: 'needs', leftover: 'save', account: 'account' };
  let page = null;
  const scrolled = {};
  // Less movement: asked for by the device, or by the switch in Settings
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = { get matches() { return still.matches || state.calm; }, addEventListener: (...a) => still.addEventListener(...a) };
  function putPage(name) {
    if (page) scrolled[page] = scrollY;
    page = state.page = name;
    document.body.dataset.page = name;
    for (const [key, ids] of Object.entries(PAGES)) for (const id of ids) $(id).hidden = key !== name;
    for (const a of document.querySelectorAll('.menu-list a')) {
      if (a.hash === '#' + (name === 'home' ? 'month' : name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    $('nav').classList.toggle('solid', name !== 'home');
    if (name === 'shared' && !sync.quiet) loadJoint();
  }
  /** Opens a page. Resolves once it is on screen, so that callers can scroll or focus. */
  async function show(name, { from, push = true, top = 0 } = {}) {
    if (!PAGES[name]) name = 'home';
    const jump = () => window.scrollTo({ top, behavior: 'instant' });
    if (name === page) return;
    if (push) {
      try { history.pushState({ page: name }, '', '#' + (name === 'home' ? 'month' : name)); }
      catch { try { history.pushState({ page: name }, ''); } catch { /* no history in this frame */ } }
    }
    if (!document.startViewTransition || calm.matches || document.hidden) { putPage(name); return jump(); }
    document.documentElement.style.setProperty('--px', (from?.x ?? innerWidth / 2) + 'px');
    document.documentElement.style.setProperty('--py', (from?.y ?? 0) + 'px');
    const move = document.startViewTransition(() => { putPage(name); jump(); });
    move.ready.catch(() => {}); move.finished.catch(() => {});
    await move.updateCallbackDone;
  }
  function startPages() {
    try { history.scrollRestoration = 'manual'; } catch { /* fine */ }
    const at = location.hash.slice(1);
    putPage(PAGE_OF[at] || 'home');
    if (at && at !== 'month' && PAGE_OF[at] && at !== page) requestAnimationFrame(() => $(at).scrollIntoView({ behavior: 'instant' }));
    addEventListener('popstate', () => {
      const to = history.state?.page || PAGE_OF[location.hash.slice(1)] || 'home';
      show(to, { push: false, top: scrolled[to] || 0 });
    });
  }

  /* ---------- skip a few: what this month's habits would save ---------- */
  const skipped = {};                  // note -> how many to leave out
  let savedCoins = 0, savedSign = '';
  function habits() {
    const months = [SCULPTURE_MONTH, monthAt(-1)].map(habitsIn);
    return months[0].length > 1 ? months[0] : months[1].length ? months[1] : months[0];
  }
  function habitsIn(month) {
    const byNote = new Map();
    for (const e of inMonth(month)) {
      if (!e.note || e.cat === 'bills') continue;
      const item = byNote.get(e.note) || { note: e.note, cat: e.cat, count: 0, total: 0 };
      item.count++; item.total += e.amount; byNote.set(e.note, item);
    }
    return [...byNote.values()].filter((h) => h.count > 1).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 5);
  }
  function renderSave() {
    const list = habits(), symbol = CURRENCIES[state.currency].symbol, focus = document.activeElement?.dataset?.skip;
    list.forEach((h, i) => { skipped[h.note] = Math.min(h.count, skipped[h.note] ?? (i < 2 ? 2 : 0)); });
    $('skips').replaceChildren(...list.map((h) => {
      const now = h.count - skipped[h.note], price = h.total / h.count;
      const step = (by, sign, label, off) => {
        const b = el('button', { type: 'button', 'data-skip': `${by}|${h.note}`, 'aria-label': label, text: sign });
        b.setAttribute('aria-disabled', String(off));
        return b;
      };
      return el('li', { style: `--c:${CAT[h.cat].color}` },
        el('div', { class: 'habit' }, el('b', { text: h.note }), el('span', { class: 'num', text: `${h.count} times, about ${money(round2(price))} each` })),
        el('div', { class: 'stepper num' },
          step(1, '−', `One less ${h.note}`, now === 0),
          el('span', { class: 'n' }, el('b', { text: now }), el('span', { class: 'visually-hidden', text: ` of ${h.count}` })),
          step(-1, '+', `One more ${h.note}`, now === h.count)));
    }), ...(list.length ? [] : [el('li', { class: 'none', text: `Buy something twice in a month and it will show up here.` })]));
    if (focus) for (const b of $('skips').querySelectorAll('[data-skip]')) if (b.dataset.skip === focus) b.focus({ preventScroll: true });

    const saved = sum(list.map((h) => ({ amount: h.total / h.count * skipped[h.note] })));
    $('saveMonth').textContent = `${money(round2(saved))} more a month`;
    $('saveYear').textContent = saved > 0 ? `That is ${money(round2(saved * 12))} in a year, if every month looks like this one.` : 'Take something away with the minus button.';
    drawSaveJar(saved, list, symbol);
    skipSaved = saved;
    renderGoals();
  }
  function drawSaveJar(saved, list, symbol) {
    const most = sum(list.map((h) => ({ amount: h.total })));
    const value = Math.max(coinValue(sculptureData()), most / 119), n = saved > 0 ? Math.max(1, Math.round(saved / value)) : 0;
    const before = symbol === savedSign ? savedCoins : n;
    drawCoinJar($('saveJar'), n, before, symbol, '#FFFFFF');
    savedCoins = n; savedSign = symbol;
  }
  /** A glass jar with n coins in it, 119 at most. Coins from `before` on drop in. */
  function drawCoinJar(svg, n, before, symbol, lid) {
    const coins = s('g', {});
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 7), col = i * 3 % 7;
      const x = 52 + col * 36 + (row % 2 ? 0 : 0) + Math.sin(i * 12.9) * 5, y = 402 - row * 18 - Math.abs(Math.sin(i * 7.7)) * 7;
      const g = s('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(i * 4.1) * 34).toFixed(0)})` });
      const c = s('g', i >= before ? { class: 'in', style: `animation-delay:${Math.min(600, (i - before) * 45)}ms` } : {});
      c.append(s('circle', { r: 21, fill: '#A86A12' }), s('circle', { r: 20, cy: -1.5, fill: '#F7C75E' }), s('circle', { r: 14.5, cy: -1.5, fill: '#EDF1F0', stroke: '#A86A12', 'stroke-width': 1.5 }));
      if (symbol.length === 1) c.append(s('text', { y: 5, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, 'font-family': 'Baloo 2, sans-serif', fill: '#14274E' }, symbol));
      else c.append(s('circle', { r: 6, cy: -1.5, fill: '#14274E' }));
      g.append(c); coins.append(g);
    }
    svg.replaceChildren(
      s('ellipse', { cx: 166, cy: 426, rx: 146, ry: 13, fill: '#C98508' }),
      s('path', { d: 'M74 22V52Q22 66 22 122V396Q22 426 52 426H268Q298 426 298 396V122Q298 66 246 52V22z', fill: '#FFFFFF', 'fill-opacity': 0.42 }),
      coins,
      s('path', { d: 'M74 22V52Q22 66 22 122V396Q22 426 52 426H268Q298 426 298 396V122Q298 66 246 52V22z', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 7, 'stroke-linejoin': 'round' }),
      s('rect', { x: 60, y: 10, width: 200, height: 20, rx: 10, fill: lid }),
      s('path', { d: 'M42 128V330', stroke: '#FFFFFF', 'stroke-width': 9, 'stroke-linecap': 'round', opacity: 0.8 }));
  }

  /* ---------- side menu ---------- */
  function renderMenu() {
    const d = sculptureData(), name = state.name.trim();
    $('menuWho').textContent = name ? `${name}, ${MONTH_NAME} has` : `${MONTH_NAME} has`;
    $('menuLeft').textContent = d.left >= 0 ? `${money(d.left)} left` : `${money(-d.left)} over`;
    const whole = Math.max(d.budget, d.total);
    $('menuBar').replaceChildren(...d.cats.map((c) => el('i', { style: `--c:${c.color};width:${c.total / whole * 100}%` })));
  }
  function openMenu() { $('menu').showModal(); $('menuBtn').setAttribute('aria-expanded', 'true'); }
  function closeMenu() { if ($('menu').open) $('menu').close(); }

  /* ---------- savings jars: money put aside for something ---------- */
  const JAR_COLORS = ['#E8452C', '#2459C9', '#118A7E', '#7A4FC4', '#F0609E', '#C5DA2B'];
  const goalNodes = new Map();
  let skipSaved = 0;                   // what skipping a few would save each month
  const wrongBy = (day) => day && !(day >= TODAY && day <= dayAt(18262)) ? 'Pick a date from today on, within 50 years.' : '';
  /** Whole months from today to a day, so the last amount is in before it. */
  function monthsUntil(day) {
    const [y, m, d] = day.split('-').map(Number), [y0, m0, d0] = TODAY.split('-').map(Number);
    return (y - y0) * 12 + m - m0 - (d < d0 ? 1 : 0);
  }
  function goalPlan(g, togo) {
    const left = `${money(round2(togo))} to go.`, day = asDate(g.by).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (g.by < TODAY) return `${left} The date you picked has passed.`;
    const months = monthsUntil(g.by);
    return months > 1 ? `${left} Save ${money(Math.ceil(togo / months * 100 - 1e-6) / 100)} a month to fill it by ${day}.` : `${left} Save it all by ${day}.`;
  }
  function goalNode(g) {
    const field = el('input', { class: 'num', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', 'aria-label': `Amount for ${g.name}` });
    const n = {
      jar: s('svg', { viewBox: '0 0 320 440', 'aria-hidden': 'true' }), sign: el('span'), field, coins: null, symbol: '',
      sum: el('p', { class: 'goal-sum num', role: 'status' }), when: el('p', { class: 'goal-when num' }), error: el('p', { class: 'field-error', role: 'alert' }),
      by: el('input', { class: 'input', type: 'date', id: 'goalBy-' + g.id, 'aria-describedby': 'goalByError-' + g.id }), byError: el('p', { class: 'field-error', id: 'goalByError-' + g.id, role: 'alert' }),
    };
    n.by.addEventListener('click', () => { try { n.by.showPicker(); } catch { /* it opens by itself here */ } });
    n.by.addEventListener('change', () => {
      const goal = state.goals.find((x) => x.id === g.id), day = n.by.value, wrong = wrongBy(day);
      n.byError.textContent = wrong; n.by.setAttribute('aria-invalid', String(!!wrong));
      if (wrong) return;
      if (day) goal.by = day; else delete goal.by;
      commit();
    });
    const remove = iconButton('remove', `Delete the ${g.name} jar`, g.id);
    for (const key of Object.keys(remove.dataset)) delete remove.dataset[key];
    remove.addEventListener('click', () => {
      const at = state.goals.findIndex((x) => x.id === g.id), [gone] = state.goals.splice(at, 1);
      commit();
      toast(`Deleted ${gone.name}`, 'Undo', () => { state.goals.splice(at, 0, gone); commit(); });
      $('toastBtn').focus({ preventScroll: true });
    });
    const form = el('form', { novalidate: '' },
      el('div', { class: 'money-in' }, n.sign, field), n.error,
      el('button', { class: 'soft-btn main', type: 'submit', value: '1', text: 'Put in' }),
      el('button', { class: 'soft-btn', type: 'submit', value: '-1', text: 'Take out' }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const goal = state.goals.find((x) => x.id === g.id), out = e.submitter?.value === '-1', rupees = round2(parseAmount(field.value));
      const wrong = !(rupees > 0) ? 'Enter an amount above zero, using numbers only.' : rupees > 1e7 ? `Enter an amount under ${money(1e7)}.`
        : out && rupees > goal.saved + 0.005 ? `This jar holds ${money(goal.saved)}.` : '';
      n.error.textContent = wrong; field.setAttribute('aria-invalid', String(!!wrong));
      if (wrong) return field.focus();
      const before = goal.saved;
      goal.saved = Math.max(0, round2(goal.saved + (out ? -rupees : rupees)));
      field.value = '';
      commit();
      toast(out ? `Took out ${money(rupees)}` : `Put ${money(rupees)} in ${goal.name}`, 'Undo', () => { goal.saved = before; commit(); });
    });
    field.addEventListener('input', () => { n.error.textContent = ''; field.setAttribute('aria-invalid', 'false'); });
    n.li = el('li', { class: 'goal', style: `--c:${g.color}` }, n.jar, el('div', { class: 'goal-card' }, el('h3', { text: g.name }), remove, n.sum, n.when,
      el('div', { class: 'goal-by' }, el('label', { for: n.by.id, text: 'Finish by' }), n.by, n.byError), form));
    return n;
  }
  function renderGoals() {
    const symbol = CURRENCIES[state.currency].symbol;
    for (const [id, n] of goalNodes) if (!state.goals.some((g) => g.id === id)) { n.li.remove(); goalNodes.delete(id); }
    for (const g of state.goals) {
      if (!goalNodes.has(g.id)) goalNodes.set(g.id, goalNode(g));
      const n = goalNodes.get(g.id), part = Math.min(1, g.saved / g.target), togo = g.target - g.saved;
      const count = g.saved > 0 ? Math.max(1, Math.round(part * 119)) : 0;
      if (count !== n.coins || symbol !== n.symbol) drawCoinJar(n.jar, count, n.coins === null || symbol !== n.symbol ? count : n.coins, symbol, g.color);
      n.coins = count; n.symbol = symbol; n.sign.textContent = symbol;
      n.sum.replaceChildren(el('b', { text: money(g.saved) }), ` of ${money(g.target)}`);
      const months = Math.ceil(togo / skipSaved);
      if (document.activeElement !== n.by && !n.byError.textContent) n.by.value = g.by || '';
      n.when.textContent = togo <= 0.005 ? 'The jar is full. Go and get it.'
        : g.by ? goalPlan(g, togo)
        : skipSaved > 0 && months <= 60 ? `${money(round2(togo))} to go. Skipping ${money(round2(skipSaved))} a month fills it in ${months} month${months === 1 ? '' : 's'}.`
        : `${money(round2(togo))} to go.`;
    }
    // Put them in order without touching a jar that is already in place, so a field being typed in keeps its focus
    state.goals.forEach((g, i) => { const li = goalNodes.get(g.id).li; if ($('shelf').children[i] !== li) $('shelf').insertBefore(li, $('shelf').children[i]); });
    $('goalSign').textContent = symbol;
    $('goalsText').textContent = `Give each thing its own jar. What you put here is kept apart from ${MONTH_NAME}’s ${money(state.budget)}.`;
  }
  function addGoal(e) {
    e.preventDefault();
    const name = $('goalName').value.trim(), target = round2(parseAmount($('goalTarget').value)), by = $('goalBy').value, late = wrongBy(by);
    const wrong = !(target > 0) ? 'Enter an amount above zero, using numbers only.' : target > 1e8 ? `Enter an amount under ${money(1e8)}.` : '';
    $('goalNameError').textContent = name ? '' : 'Give the jar a name.';
    $('goalTargetError').textContent = wrong;
    $('goalName').setAttribute('aria-invalid', String(!name)); $('goalTarget').setAttribute('aria-invalid', String(!!wrong));
    $('goalByError').textContent = late; $('goalBy').setAttribute('aria-invalid', String(!!late));
    if (!name) return $('goalName').focus();
    if (wrong) return $('goalTarget').focus();
    if (late) return $('goalBy').focus();
    const id = newId(state.goals);
    const color = JAR_COLORS.find((c) => !state.goals.some((g) => g.color === c)) || JAR_COLORS[id % JAR_COLORS.length];
    state.goals.push({ id, name, target, saved: 0, color, ...(by ? { by } : {}) });
    $('newGoal').reset();
    commit();
    toast(`Added the ${name} jar`);
    goalNodes.get(id).field.focus({ preventScroll: true });
    goalNodes.get(id).li.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- settings ---------- */
  function buildSettings() {
    $('setCurrency').append(...[...$('currency').children].map((n) => n.cloneNode(true)));
    $('shares').append(...CATEGORIES.map((c) => el('li', { style: `--c:${c.color}` },
      el('label', { for: 'share-' + c.id }, swatch(c.id), c.name), el('output', { class: 'num', for: 'share-' + c.id, id: 'shareOut-' + c.id }),
      el('input', { type: 'range', min: 0, max: 100, step: 1, id: 'share-' + c.id, 'data-share': c.id }))));
  }
  function renderSettings() {
    if (document.activeElement !== $('setName')) $('setName').value = state.name;
    $('setCurrency').value = state.currency;
    $('setSign').textContent = CURRENCIES[state.currency].symbol;
    if (document.activeElement !== $('setBudget')) $('setBudget').value = plain(state.budget);
    let total = 0;
    for (const c of CATEGORIES) {
      const share = state.shares[c.id], input = $('share-' + c.id), amount = money(Math.round(state.budget * share / 100));
      total += share; input.value = share; input.style.setProperty('--v', share / 100); input.setAttribute('aria-valuetext', `${share}%, ${amount}`);
      $('shareOut-' + c.id).replaceChildren(el('b', { text: share + '%' }), ` ${amount}`);
    }
    $('shareTotal').textContent = total === 100 ? 'All of it is shared out.' : `${100 - total}% is free, which is ${money(Math.round(state.budget * (100 - total) / 100))}. Give it to a category or keep it as spare.`;
    $('setCalm').checked = state.calm;
    document.documentElement.classList.toggle('calm', state.calm);
  }
  function wireSix() {
    $('menuBtn').addEventListener('click', openMenu);
    $('menuClose').addEventListener('click', closeMenu);
    $('menu').addEventListener('close', () => $('menuBtn').setAttribute('aria-expanded', 'false'));
    $('menu').addEventListener('click', (e) => { if (e.target === $('menu')) closeMenu(); });
    $('newGoal').addEventListener('submit', addGoal);
    for (const id of ['goalName', 'goalTarget', 'goalBy']) $(id).addEventListener('input', () => { $(id + 'Error').textContent = ''; $(id).setAttribute('aria-invalid', 'false'); });

    $('setName').addEventListener('input', (e) => { state.name = e.target.value; renderMenu(); writeStore(); });
    $('setLang').append(...Object.entries(LANGS).map(([code, name]) => el('option', { value: code, text: name, lang: code })));
    $('setLang').addEventListener('change', (e) => { state.lang = e.target.value; commit(); });
    $('setCurrency').addEventListener('change', (e) => setCurrency(e.target.value));
    $('setBudget').addEventListener('input', (e) => {
      const rupees = parseAmount(e.target.value), wrong = !(rupees > 0) ? 'Enter an amount above zero, using numbers only.' : rupees > 1e8 ? `Enter an amount under ${money(1e8)}.` : '';
      $('setBudgetError').textContent = wrong; e.target.setAttribute('aria-invalid', String(!!wrong));
      if (!wrong) { state.budget = round2(rupees); commit(); }
    });
    $('setBudget').addEventListener('blur', () => { $('setBudgetError').textContent = ''; $('setBudget').setAttribute('aria-invalid', 'false'); renderSettings(); });
    $('shares').addEventListener('input', (e) => {
      const id = e.target.dataset.share, others = sum(CATEGORIES.filter((c) => c.id !== id).map((c) => ({ amount: state.shares[c.id] })));
      state.shares[id] = Math.min(+e.target.value, 100 - others);
      renderSettings(); renderPlan(); writeStore();
    });
    $('sharesReset').addEventListener('click', () => { state.shares = freshState().shares; commit(); });
    $('setWarn').addEventListener('change', (e) => { state.warn = +e.target.value; commit(); toast('Changes saved'); });
    $('setCalm').addEventListener('change', (e) => { state.calm = e.target.checked; commit(); });
    const swap = (next, message) => { const before = state; state = { ...next, page }; commit(); toast(message, 'Undo', () => { state = { ...before, page }; commit(); }); };
    $('startEmpty').addEventListener('click', () => swap({ ...keepSettings(), expenses: [], goals: [], bills: [], income: [], transfers: [], people: [], shared: [], settled: [], loans: [], carried: [], kinds: {}, accounts: state.accounts.map((a) => ({ ...a, start: 0 })) }, 'Everything is cleared'));
    $('setSample').addEventListener('click', () => swap(keepSettings(), 'Sample data restored'));
  }
  /* ---------- installing it like an app ---------- */
  let installer = null, installed = false;
  function renderInstall() {
    const ua = navigator.userAgent, touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    const inside = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    $('installBtn').hidden = inside || installed || !installer;
    $('installHow').textContent = inside ? 'You are using the installed app.'
      : installed ? 'Jarlume is installed. Look for its icon with your other apps.'
      : installer ? ''
      : /iPhone|iPad|iPod/.test(ua) || touchMac ? 'Tap your browser’s Share button, then “Add to Home Screen”.'
      : /Macintosh/.test(ua) && /Version\/.*Safari/.test(ua) ? 'Open the File menu and choose “Add to Dock”.'
      : /Android|Chrome/.test(ua) ? 'Open your browser’s menu and choose “Install” or “Add to Home screen”.'
      : 'Open Jarlume in Chrome, Edge or Safari to install it.';
  }
  function wireInstall() {
    // Chrome, Edge and Android browsers say when it can be installed. The others get the steps in words.
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; installed = false; renderInstall(); });
    addEventListener('appinstalled', () => { installer = null; installed = true; renderInstall(); });
    $('installBtn').addEventListener('click', async () => {
      const ask = installer; if (!ask) return;
      installer = null; // it can be asked only once
      try { await ask.prompt(); await ask.userChoice; } catch { /* the steps in words are shown */ }
      renderInstall();
    });
    renderInstall();
  }
  /** Fresh sample data under the settings already chosen. */
  const keepSettings = () => ({ ...freshState(), currency: state.currency, pin: state.pin, budget: state.budget, name: state.name, shares: state.shares, calm: state.calm, remind: state.remind, warn: state.warn, lang: state.lang, subs: state.subs, graph: state.graph, wantGoal: state.wantGoal, carryTo: state.carryTo.startsWith('jar:') ? 'ask' : state.carryTo, carrySince: state.carrySince });

  /* =================================================================
     The full site. Accounts, bills, people and reports all read the
     same `state`, so one expense shows up everywhere it belongs.
     ================================================================= */
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const addDays = (iso, n) => { const d = asDate(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const shortDay = (iso) => asDate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC', ...(iso.slice(0, 4) === TODAY.slice(0, 4) ? {} : { year: 'numeric' }) });
  const whenDue = (iso) => iso < TODAY ? `was due ${shortDay(iso)}` : iso === TODAY ? 'due today' : iso === addDays(TODAY, 1) ? 'due tomorrow' : `due ${shortDay(iso)}`;
  /** A number for something new. Made from the clock, so two devices never give out the same one. */
  const newId = (list) => Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), ...list.map((x) => x.id + 1));
  const MONTH_END = `${SCULPTURE_MONTH}-${String(DAY_COUNT).padStart(2, '0')}`;

  /* ---------- fields that several forms use ---------- */
  function fail(id, message) {
    $(id + 'Error').textContent = message; $(id).setAttribute('aria-invalid', String(!!message));
    if (message) $(id).focus();
    return !message;
  }
  /** The rupees typed in a field, or null with a message under it. */
  function readMoney(id, { zero = false } = {}) {
    const rupees = parseAmount($(id).value || (zero ? '0' : ''));
    const wrong = !(zero ? rupees >= 0 : rupees > 0) ? `Enter an amount${zero ? '' : ' above zero'}, using numbers only.` : rupees > 1e8 ? `Enter an amount under ${money(1e8)}.` : '';
    return fail(id, wrong) ? round2(rupees) : null;
  }
  const subOf = (id) => state.subs.find((x) => x.id === id);
  const catName = (e) => subOf(e.sub)?.name || CAT[e.cat].name;
  const parseCat = (value) => value.startsWith('s:') ? { cat: subOf(value.slice(2))?.group || 'other', sub: value.slice(2) } : { cat: value };
  const catValue = (e) => subOf(e.sub) ? 's:' + e.sub : e.cat;
  const catOptions = () => [...CATEGORIES.map((c) => el('option', { value: c.id, text: c.name })),
    ...(state.subs.length ? [el('optgroup', { label: 'Your own' }, ...state.subs.map((x) => el('option', { value: 's:' + x.id, text: x.name })))] : [])];
  const acctOptions = () => state.accounts.map((a) => el('option', { value: a.id, text: a.name }));
  function refill(select, options, fallback) {
    const was = select.value;
    select.replaceChildren(...options);
    select.value = was; if (select.selectedIndex < 0) select.value = fallback ?? select.options[0]?.value ?? '';
  }
  const labelsIn = (note) => [...new Set((note.match(/#[\p{L}\d_-]+/gu) || []).map((t) => t.toLowerCase()))];
  const ownKey = () => JSON.stringify([state.subs, state.accounts.map((a) => [a.id, a.name]), state.people, [...new Set(state.expenses.flatMap((e) => labelsIn(e.note)))].sort()]);
  let filled = '';
  /** Every list of categories, accounts and people, rebuilt only when one of them changes. */
  function renderChoices() {
    const key = ownKey();
    if (key === filled) return;
    filled = key;
    for (const node of document.querySelectorAll('.cat-select')) refill(node, catOptions(), node.id === 'billCat' ? 'bills' : 'eating');
    for (const node of document.querySelectorAll('.acct-select')) refill(node, acctOptions(), node.id === 'moveTo' ? state.accounts[1]?.id : undefined);
    refill($('shPaid'), [el('option', { value: 'me', text: 'I paid' }), ...state.people.map((p) => el('option', { value: p.id, text: `${p.name} paid` }))]);
    for (const old of $('picks').querySelectorAll('.own')) old.remove();
    $('picks').append(...state.subs.map((x) => el('label', { class: 'pick own' }, el('input', { type: 'radio', name: 'cat', value: 's:' + x.id }), el('span', { class: 'face' }, swatch(x.group), x.name))));
    const off = new Set([...$('shWith').querySelectorAll('input:not(:checked)')].map((i) => i.value));
    $('shWith').replaceChildren(...[{ id: 'me', name: 'Me' }, ...state.people].map((p) => {
      const input = el('input', { type: 'checkbox', value: p.id }); input.checked = !off.has(String(p.id));
      return el('label', {}, input, el('span', { text: p.name }));
    }));
    const labels = [...new Set(state.expenses.flatMap((e) => labelsIn(e.note)))].sort();
    $('filter').replaceChildren(el('option', { value: 'all', text: 'Everything' }), ...catOptions(),
      el('optgroup', { label: 'Paid from' }, ...state.accounts.map((a) => el('option', { value: 'a:' + a.id, text: a.name }))),
      ...(labels.length ? [el('optgroup', { label: 'Labels' }, ...labels.map((t) => el('option', { value: t, text: t })))] : []));
  }
  function matches(e, filter) {
    if (filter === 'all') return true;
    if (filter[0] === '#') return labelsIn(e.note).includes(filter);
    if (filter.startsWith('a:')) return acctOf(e).id === +filter.slice(2);
    if (filter.startsWith('s:')) return e.sub === filter.slice(2);
    return e.cat === filter;
  }
  const filterName = () => $('filter').selectedOptions[0]?.textContent || 'everything';

  /* ---------- accounts ---------- */
  const KIND = { bank: ['Bank or UPI', '#2459C9'], cash: ['Cash', '#F5A81C'], wallet: ['Wallet', '#F0609E'], card: ['Credit card', '#7A4FC4'] };
  const acctOf = (e) => state.accounts.find((a) => a.id === e.acct) || state.accounts[0];
  function balance(a) {
    return round2(a.start + sum(state.income.filter((x) => acctOf(x) === a)) - sum(state.expenses.filter((x) => acctOf(x) === a))
      + sum(state.transfers.filter((t) => t.to === a.id)) - sum(state.transfers.filter((t) => t.from === a.id)));
  }
  const holds = (a) => { const b = balance(a); return b < 0 ? (a.kind === 'card' ? `${money(-b)} owed` : `${money(-b)} below zero`) : money(b); };
  function actions(...buttons) {
    return el('span', { class: 'row-actions' }, ...buttons.map(([kind, label, fn]) => {
      const b = iconButton(kind, label, ''); b.removeAttribute(`data-${kind}`);
      b.addEventListener('click', fn); return b;
    }));
  }
  /** Take something out of one of the lists in `state`, with a way back. */
  function drop(list, item, name) {
    const at = state[list].indexOf(item);
    state[list].splice(at, 1); commit();
    toast(`Deleted ${name}`, 'Undo', () => { state[list].splice(at, 0, item); commit(); });
    $('toastBtn').focus({ preventScroll: true });
  }
  const line = (color, title, note, amount, ...rest) => el('li', { class: 'expense' }, el('span', { class: 'swatch', style: `--c:${color}`, 'aria-hidden': 'true' }),
    el('div', { class: 'what' }, el('b', { text: title }), el('span', { text: note })), el('span', { class: 'amt num', text: amount }), ...rest);
  const none = (text) => el('li', { class: 'none', text });

  let editAcct = null;
  function renderAccounts() {
    const total = sum(state.accounts.map((a) => ({ amount: balance(a) })));
    $('accountsLead').textContent = `Together that is ${money(total)}${state.accounts.some((a) => balance(a) < 0) ? ', after what you owe' : ''}. Each expense comes out of the place it was paid from.`;
    $('purses').replaceChildren(...state.accounts.map((a) => el('li', { class: 'purse', style: `--c:${KIND[a.kind][1]}` },
      el('h3', { text: a.name }), el('p', { text: KIND[a.kind][0] }), el('b', { text: holds(a) }),
      actions(['edit', `Edit ${a.name}`, () => startAcct(a)], ...(state.accounts.length > 1 ? [['remove', `Delete ${a.name}`, () => removeAcct(a)]] : [])))));
    const name = (id) => state.accounts.find((a) => a.id === id)?.name || 'a deleted account';
    const list = [...state.income.map((x) => ({ x, date: x.date, list: 'income' })), ...state.transfers.map((x) => ({ x, date: x.date, list: 'transfers' }))]
      .sort((a, b) => b.date.localeCompare(a.date) || b.x.id - a.x.id).slice(0, 12);
    $('moves').replaceChildren(...(list.length ? list.map(({ x, list: from }) => {
      const title = from === 'income' ? x.note || 'Money in' : `${name(x.from)} to ${name(x.to)}`;
      return line(from === 'income' ? '#0C8F86' : '#8796B2', title, `${shortDay(x.date)}${from === 'income' ? `, into ${acctOf(x).name}` : ', moved'}`, (from === 'income' ? '+' : '') + money(x.amount), actions(['remove', `Delete ${title}`, () => drop(from, x, title)]));
    }) : [none('Nothing yet. Add your salary or pocket money above.')]));
    for (const node of document.querySelectorAll('.sign')) node.textContent = CURRENCIES[state.currency].symbol;
  }
  function removeAcct(a) {
    const before = { accounts: [...state.accounts], transfers: [...state.transfers] };
    // What was paid from it moves to the first account that is left
    state.accounts = state.accounts.filter((x) => x !== a);
    state.transfers = state.transfers.filter((t) => t.from !== a.id && t.to !== a.id);
    if (editAcct === a.id) endAcct();
    commit();
    toast(`Deleted ${a.name}. Its expenses now count under ${state.accounts[0].name}.`, 'Undo', () => { Object.assign(state, before); commit(); });
  }
  const acctLabel = () => { $('acctBalanceLabel').textContent = $('acctKind').value === 'card' ? 'What you owe on it now' : 'What is in it now'; };
  function startAcct(a) {
    editAcct = a.id;
    $('acctFormTitle').textContent = `Edit ${a.name}`; $('acctSubmit').textContent = 'Save changes'; $('acctCancel').hidden = false;
    $('acctName').value = a.name; $('acctKind').value = a.kind; acctLabel();
    const b = balance(a); $('acctBalance').value = (b < 0 && a.kind !== 'card' ? '-' : '') + plain(Math.abs(b));
    $('acctName').focus();
  }
  function endAcct() {
    editAcct = null; $('acctForm').reset(); acctLabel();
    $('acctFormTitle').textContent = 'Add an account'; $('acctSubmit').textContent = 'Add this account'; $('acctCancel').hidden = true;
    fail('acctName', ''); fail('acctBalance', '');
  }
  function saveAcct(e) {
    e.preventDefault();
    const name = $('acctName').value.trim(), old = state.accounts.find((a) => a.id === editAcct), kind = $('acctKind').value;
    if (!fail('acctName', name ? '' : 'Give the account a name.')) return;
    const below = $('acctBalance').value.trim().startsWith('-');
    const typed = $('acctBalance').value; if (below) $('acctBalance').value = typed.trim().slice(1);
    let now = readMoney('acctBalance', { zero: true }); $('acctBalance').value = typed;
    if (now === null) return;
    if (below || kind === 'card') now = -now;
    if (old) { old.start = round2(old.start + now - balance(old)); Object.assign(old, { name, kind }); }
    else state.accounts.push({ id: newId(state.accounts), name, kind, start: now });
    endAcct(); commit(); toast(old ? 'Changes saved' : `Added ${name}`);
  }

  /* ---------- bills ---------- */
  const EVERY = { month: 'Every month', week: 'Every week', quarter: 'Every 3 months', year: 'Every year' };
  function after(b, iso) {
    if (b.every === 'week') return addDays(iso, 7);
    const [y, m] = iso.split('-').map(Number), on = m + { month: 1, quarter: 3, year: 12 }[b.every], next = [y + Math.floor((on - 1) / 12), (on - 1) % 12 + 1];
    const month = `${next[0]}-${String(next[1]).padStart(2, '0')}`;
    return `${month}-${String(Math.min(b.day, daysIn(month))).padStart(2, '0')}`;      // the 31st becomes the 30th in a short month
  }
  function dues(b, until) {
    const list = [];
    for (let d = b.next; d <= until && list.length < (b.times || 60); d = after(b, d)) list.push(d);
    return list;
  }
  const stillDue = () => sum(allBills().map((b) => ({ amount: b.amount * dues(b, MONTH_END).length })));
  const byNext = () => allBills().sort((a, b) => a.next.localeCompare(b.next) || a.id - b.id);
  function payBill(b) {
    if (b.loan) return payLoan(b.loan);
    const was = b.next, trial = b.trial, id = newId(state.expenses);
    state.expenses.push({ id, date: TODAY, cat: b.cat, ...(b.sub ? { sub: b.sub } : {}), amount: b.amount, note: b.name, acct: b.acct });
    b.next = after(b, b.next); if (trial) b.trial = false; commit();
    toast(`Paid ${b.name}`, 'Undo', () => { state.expenses = state.expenses.filter((e) => e.id !== id); b.next = was; if (trial) b.trial = trial; commit(); });
  }
  function payButton(b) {
    const button = el('button', { class: 'soft-btn main pay', type: 'button', 'aria-label': `Mark ${b.name} as paid`, text: 'Paid' });
    button.addEventListener('click', () => payBill(b)); return button;
  }
  const billLine = (b, ...rest) => {
    const due = whenDue(b.next), li = line(CAT[b.cat].color, b.name, b.trial ? `Free trial, first payment ${shortDay(b.next)}` : `${EVERY[b.every]}, ${due}`, money(b.amount), el('span', { class: 'row-actions' }, payButton(b), ...rest));
    li.classList.toggle('late', b.next < TODAY); return li;
  };
  let editBill = null;
  function renderBills() {
    const list = byNext(), due = stillDue(), rows = list.filter((b) => !isPlan(b)), plans = plansOn();
    $('billsLead').textContent = !list.length ? 'Add what you pay again and again, and it will be set aside before you spend.'
      : due > 0 ? `${money(due)} is still to pay in ${MONTH_NAME}. The overview takes it off before it says what is free.` : `Everything due in ${MONTH_NAME} is paid.`;
    $('billSubs').replaceChildren(...(plans.length ? [`${plural(plans.length, 'subscription')} on top, about ${money(Math.round(sum(plans.map((b) => ({ amount: yearly(b) }))) / 12))} a month. `, el('a', { href: '#subs', text: 'Open subscriptions' })] : []));
    $('billList').replaceChildren(...(rows.length ? rows.map((b) => billLine(b, ...(b.loan ? [] : actions(
      ['edit', `Edit ${b.name}`, () => startBill(b)], ['remove', `Delete ${b.name}`, () => drop('bills', b, b.name)]).children))) : [none('No bills yet. Add the first one with the form.')]));
    const year = sum(allBills().map((b) => ({ amount: b.amount * TIMES[b.every] })));
    $('billCost').textContent = year ? `Bills, EMIs and subscriptions come to about ${money(Math.round(year / 12))} a month, or ${money(Math.round(year))} a year.` : '';
    const first = addDays(TODAY, -((asDate(TODAY).getUTCDay() + 6) % 7)), last = addDays(first, 34);
    const on = {}; for (const b of list) for (const d of dues(b, last)) (on[d < first ? first : d] ||= []).push(b);
    $('billCal').replaceChildren(...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => el('li', { class: 'dow', 'aria-hidden': 'true', text: d })),
      ...Array.from({ length: 35 }, (_, i) => {
        const d = addDays(first, i), n = dayOf(d);
        return el('li', { class: d < TODAY ? 'gone' : d === TODAY ? 'now' : '', 'aria-label': `${dayLabel(d)}${on[d] ? ': ' + on[d].map((b) => b.name).join(', ') : ''}` },
          n === 1 || !i ? `${n} ${asDate(d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}` : String(n),
          ...(on[d] || []).slice(0, 3).map((b) => el('span', { style: `--c:${CAT[b.cat].color}`, title: `${b.name}, ${money(b.amount)}`, text: b.name })));
      }));
  }
  function startBill(b) {
    editBill = b.id;
    $('billFormTitle').textContent = `Edit ${b.name}`; $('billSubmit').textContent = 'Save changes'; $('billCancel').hidden = false;
    $('billName').value = b.name; $('billAmount').value = plain(b.amount); $('billEvery').value = b.every; $('billNext').value = b.next; $('billCat').value = catValue(b); $('billAcct').value = acctOf(b).id;
    $('billName').focus();
  }
  function endBill() {
    editBill = null; $('billForm').reset(); $('billNext').value = addDays(TODAY, 7); $('billCat').value = 'bills';
    $('billFormTitle').textContent = 'Add a bill'; $('billSubmit').textContent = 'Add this bill'; $('billCancel').hidden = true;
    for (const id of ['billName', 'billAmount', 'billNext']) fail(id, '');
  }
  function saveBill(e) {
    e.preventDefault();
    const name = $('billName').value.trim(), next = $('billNext').value;
    if (!fail('billName', name ? '' : 'Give the bill a name.')) return;
    const old = state.bills.find((b) => b.id === editBill);
    const amount = old && $('billAmount').value === plain(old.amount) ? old.amount : readMoney('billAmount');
    if (amount === null || !fail('billNext', next >= addDays(TODAY, -366) && next <= addDays(TODAY, 800) ? '' : 'Pick the next date it is due.')) return;
    const { cat, sub } = parseCat($('billCat').value);
    const bill = { name, amount, cat, sub, every: $('billEvery').value, next, day: old && old.next === next ? old.day : dayOf(next), acct: +$('billAcct').value };
    if (old) Object.assign(old, bill); else state.bills.push({ id: newId(state.bills), ...bill });
    endBill(); commit(); toast(old ? 'Changes saved' : `Added ${name}`);
  }

  /* ---------- shared: who owes who ---------- */
  const FACE = ['#7CCBEE', '#A9DE80', '#F0609E', '#CFBDF7', '#FFC233', '#93DFCB'];
  /** Above zero: they owe you. Below: you owe them. */
  function owes(id) {
    let total = 0;
    for (const x of state.shared) {
      const part = x.amount / x.with.length;
      if (x.paid === 'me' && x.with.includes(id)) total += part;
      if (x.paid === id && x.with.includes('me')) total -= part;
    }
    return round2(total - sum(state.settled.filter((x) => x.person === id)));
  }
  const faceOf = (i) => FACE[i % FACE.length];
  const owing = (b) => Math.abs(b) < 0.01 ? 'All settled' : b > 0 ? `owes you ${money(b)}` : `is owed ${money(-b)} by you`;
  const peopleNodes = new Map();
  function personNode(p) {
    const field = el('input', { class: 'num', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `Amount paid back, ${p.name}` });
    const n = { field, face: el('span', { class: 'face-coin', 'aria-hidden': 'true', text: [...p.name][0].toUpperCase() }), text: el('p', { role: 'status' }), sign: el('span'), error: el('p', { class: 'field-error', role: 'alert' }), shown: null };
    n.button = el('button', { class: 'soft-btn', type: 'submit' });
    n.form = el('form', { novalidate: '' }, el('div', { class: 'money-in' }, n.sign, field), n.button, n.error);
    n.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const b = owes(p.id), rupees = field.value === n.typed ? Math.abs(b) : round2(parseAmount(field.value));
      const wrong = !(rupees > 0) ? 'Enter an amount above zero, using numbers only.' : rupees > Math.abs(b) + 0.01 ? `Only ${money(Math.abs(b))} is owed.` : '';
      n.error.textContent = wrong; if (wrong) return field.focus();
      const item = { id: newId(state.settled), person: p.id, amount: b > 0 ? rupees : -rupees, date: TODAY };
      state.settled.push(item); commit();
      toast(b > 0 ? `${p.name} paid you ${money(rupees)}` : `You paid ${p.name} ${money(rupees)}`, 'Undo', () => { state.settled = state.settled.filter((x) => x !== item); commit(); });
    });
    n.li = el('li', {}, n.face, el('div', {}, el('h3', { text: p.name }), n.text), actions(['remove', `Remove ${p.name}`, () => removePerson(p)]), n.form);
    return n;
  }
  function removePerson(p) {
    if (Math.abs(owes(p.id)) >= 0.01) return toast(`Settle up with ${p.name} first.`);
    const before = { people: [...state.people], shared: [...state.shared], settled: [...state.settled] };
    state.people = state.people.filter((x) => x !== p);
    state.settled = state.settled.filter((x) => x.person !== p.id);
    // Parts that others owe stay as they were, so nobody else's balance moves
    state.shared = state.shared.filter((x) => x.paid !== p.id).map((x) => ({ ...x }));
    commit(); toast(`Removed ${p.name}`, 'Undo', () => { Object.assign(state, before); commit(); });
  }
  const personName = (id) => id === 'me' ? 'you' : state.people.find((p) => p.id === id)?.name || 'someone removed';
  const listed = (names) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  function renderShared() {
    const all = state.people.map((p) => owes(p.id)), to = sum(all.filter((b) => b > 0).map((amount) => ({ amount }))), from = -sum(all.filter((b) => b < 0).map((amount) => ({ amount })));
    $('sharedLead').textContent = !state.people.length ? 'Add the people you split things with. Dinners, cabs, rent, or money you lent.'
      : to || from ? [to && `You will get back ${money(to)}.`, from && `You owe ${money(from)}.`].filter(Boolean).join(' ') : 'Nobody owes anybody anything.';
    for (const [id, n] of peopleNodes) if (!state.people.some((p) => p.id === id)) { n.li.remove(); peopleNodes.delete(id); }
    state.people.forEach((p, i) => {
      if (!peopleNodes.has(p.id)) peopleNodes.set(p.id, personNode(p));
      const n = peopleNodes.get(p.id), b = owes(p.id), key = `${b}${state.currency}`;
      n.li.style.setProperty('--c', faceOf(i)); n.text.textContent = owing(b); n.sign.textContent = CURRENCIES[state.currency].symbol;
      n.form.hidden = Math.abs(b) < 0.01; n.button.textContent = b > 0 ? 'They paid' : 'I paid';
      if (n.shown !== key) { n.shown = key; n.field.value = n.typed = plain(Math.abs(b)); n.error.textContent = ''; }
      if ($('people').children[i] !== n.li) $('people').insertBefore(n.li, $('people').children[i]);
    });
    const list = [...state.shared].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    $('sharedList').replaceChildren(...(list.length ? list.map((x) => {
      const who = personName(x.paid), only = x.with.length === 1;
      return line(faceOf(Math.max(0, state.people.findIndex((p) => p.id === x.paid))), x.note, `${shortDay(x.date)}, ${who} paid for ${listed(x.with.map(personName))}${only ? '' : `, ${money(round2(x.amount / x.with.length))} each`}`, money(x.amount), actions(['remove', `Delete ${x.note}`, () => drop('shared', x, x.note)]));
    }) : [none('Nothing shared yet.')]));
    renderSplit();
  }
  const splitWith = () => [...$('shWith').querySelectorAll('input:checked')].map((i) => i.value === 'me' ? 'me' : +i.value);
  function renderSplit() {
    const list = splitWith(), rupees = parseAmount($('shAmount').value);
    $('shEach').textContent = rupees > 0 && list.length ? `${list.length > 1 ? `That is ${money(round2(rupees / list.length))} each.` : `${list[0] === 'me' ? 'It is all yours' : `${personName(list[0])} owes all of it`}.`}`
      : 'Lending someone money? Untick yourself and they owe all of it.';
    $('shMineRow').hidden = !list.includes('me');
  }
  function saveShared(e) {
    e.preventDefault();
    const note = $('shNote').value.trim(), list = splitWith(), paid = $('shPaid').value === 'me' ? 'me' : +$('shPaid').value;
    if (!fail('shNote', note ? '' : 'Say what it was.')) return;
    const amount = readMoney('shAmount'); if (amount === null) return;
    const wrong = !state.people.length ? 'Add a person first, above.' : !list.length ? 'Tick at least one person.' : list.length === 1 && list[0] === paid ? 'Tick someone other than the person who paid.' : '';
    $('shWithError').textContent = wrong; if (wrong) return;
    const item = { id: newId(state.shared), date: TODAY, note, amount, paid, with: list };
    state.shared.push(item);
    let mine = null;
    if (list.includes('me') && $('shMine').checked) {
      mine = { id: newId(state.expenses), date: TODAY, ...parseCat($('shCat').value), amount: round2(amount / list.length), note, acct: state.accounts[0].id };
      state.expenses.push(mine);
    }
    $('shNote').value = $('shAmount').value = '';
    commit();
    toast(mine ? `Split ${note}. Your part is ${money(mine.amount)}` : `Added ${note}`, 'Undo', () => { state.shared = state.shared.filter((x) => x !== item); state.expenses = state.expenses.filter((x) => x !== mine); commit(); });
  }

  /* ---------- shared budgets: one amount, several accounts ---------- */
  // These live on the server only, never in `state`, because other people change them too
  const INVITED = 'jarlume-invited';
  const joint = { list: null, at: null, month: SCULPTURE_MONTH, whose: null, off: '', editing: null, invitation: null, asked: 0 };
  const jointNow = () => joint.list?.find((b) => b.id === joint.at) || joint.list?.[0] || null;
  const invited = () => stored(true, INVITED)?.code || '';
  async function loadJoint(month = joint.month) {
    if (joint.whose !== (me?.user.id ?? null)) Object.assign(joint, { list: null, at: null, whose: me?.user.id ?? null, editing: null, invitation: null });
    if (!signedIn()) return renderJoint();
    const from = me, turn = ++joint.asked, code = invited();
    try {
      const got = await api('/api/budgets?month=' + month);
      if (someoneElse(from) || turn !== joint.asked) return;
      if (!joint.off && !code && month === joint.month && JSON.stringify(got) === JSON.stringify(joint.list)) return;
      Object.assign(joint, { list: got, month, off: '' });
      if (code && !joint.invitation) {
        const x = await api('/api/budgets/invitations/' + encodeURIComponent(code)).catch((error) => { if (error.status === 404) { forget(true, INVITED); toast(error.message); } return null; });
        if (someoneElse(from) || turn !== joint.asked) return;
        if (x?.joined) { forget(true, INVITED); toast(`You are already in ${x.budget}.`); } else joint.invitation = x;
      }
    } catch (error) { if (someoneElse(from) || turn !== joint.asked) return; joint.off = error.message; }
    renderJoint();
  }
  const memberColor = (b, id) => { const i = b.members.findIndex((m) => m.id === id); return i < 0 ? '#8796B2' : faceOf(i); };
  function renderJoint() {
    const on = signedIn(), b = on ? jointNow() : null, form = $('jointSet');
    $('jointAccount').hidden = on; $('jointOff').hidden = !on || !joint.off; $('jointOff').textContent = joint.off;
    $('jointInvite').hidden = !on || !joint.invitation;
    if (joint.invitation) $('jointInviteText').textContent = `${joint.invitation.from} invited you to ${joint.invitation.budget}`;
    $('joint').hidden = !b;
    form.hidden = !on || !joint.list || (joint.editing === null && (!!b || !!joint.invitation)); $('jsNo').hidden = !b;
    $('jointNew').hidden = !b || joint.editing !== null;
    $('jointTabs').hidden = !b || joint.list.length < 2;
    for (const sign of [form, $('jointForm')]) sign.querySelector('.sign').textContent = CURRENCIES[state.currency].symbol;
    if (!b) return;
    $('jointTabs').replaceChildren(...joint.list.map((x) => {
      const input = el('input', { type: 'radio', name: 'jointAt', value: x.id }); input.checked = x.id === b.id;
      return el('label', {}, input, el('span', { text: x.name, translate: 'no' }));
    }));
    const spent = round2(sum(b.spends)), left = round2(b.amount - spent), by = new Map();
    for (const x of b.spends) by.set(x.by ?? 0, (by.get(x.by ?? 0) || 0) + x.amount);
    $('jointName').textContent = b.name; $('jointMonth').textContent = monthLabel(joint.month); $('jointNext').disabled = joint.month >= SCULPTURE_MONTH;
    $('jointLeft').textContent = left < 0 ? `${money(-left)} over` : `${money(left)} left`; $('jointLeft').classList.toggle('over', left < 0);
    $('jointOf').textContent = `${money(spent)} spent of ${money(b.amount)}`;
    $('jointBar').replaceChildren(...[...by].map(([id, amount]) => el('i', { style: `--c:${memberColor(b, id)};width:${amount / Math.max(b.amount, spent) * 100}%` })));
    const gone = by.get(0);
    $('jointPeople').replaceChildren(...b.members.map((m) => {
      const name = el('span', {}, el('i', { class: 'swatch', style: `--c:${memberColor(b, m.id)}`, 'aria-hidden': 'true' }), el('span', { text: m.name, translate: 'no' }), ...(m.me ? [el('small', { text: 'You' })] : m.inCharge ? [el('small', { text: 'In charge' })] : []));
      return el('li', {}, name, el('b', { text: money(round2(by.get(m.id) || 0)) }), ...(b.mine && !m.me ? [actions(['remove', `Remove ${m.name}`, () => sure(`Remove ${m.name}?`, 'Remove', () => changeJoint(`/${b.id}/members/${m.id}`, 'DELETE', null, `Removed ${m.name}`))])] : []));
    }), ...(gone ? [el('li', {}, el('span', {}, el('i', { class: 'swatch', style: '--c:#8796B2', 'aria-hidden': 'true' }), el('span', { text: 'People who left' })), el('b', { text: money(round2(gone)) }))] : []));
    $('jointList').replaceChildren(...(b.spends.length ? b.spends.map((x) => {
      const title = x.note || CAT[x.cat].name, who = x.mine ? 'You' : x.name || 'Someone who left';
      const row = line(memberColor(b, x.by), title, `${shortDay(x.date)}, ${who}`, money(x.amount), ...(x.mine || b.mine ? [actions(['remove', `Delete ${title}`, () => removeJoint(b, x, title)])] : []));
      if (x.note) row.querySelector('b').translate = false;           // their own words stay as typed
      return row;
    }) : [none('Nothing spent from it yet.')]));
    $('jointAsk').hidden = $('jointEdit').hidden = !b.mine; $('jointGo').textContent = b.mine ? 'Delete it' : 'Leave it';
    if (+$('jointLink').dataset.of !== b.id) $('jointLink').hidden = true;
  }
  /** Asks once more, for things that cannot be taken back. */
  function sure(question, yes, fn) { toast(question, yes, fn); $('toastBtn').focus({ preventScroll: true }); }
  /** One change on the server, then everything afresh. False, with a message, when it did not work. */
  async function changeJoint(path, method, body, said) {
    try { await api('/api/budgets' + path, { method, body }); if (said) toast(said); await loadJoint(); return true; }
    catch (error) { toast(error.message || 'Something went wrong. Please try again.'); if (error.status === 404) loadJoint(); return false; }
  }
  function removeJoint(b, x, title) {
    if (!x.mine) return sure(`Delete ${title}?`, 'Delete', () => changeJoint(`/${b.id}/spends/${x.id}`, 'DELETE', null, `Deleted ${title}`));
    changeJoint(`/${b.id}/spends/${x.id}`, 'DELETE').then((ok) => {
      if (ok) toast(`Deleted ${title}`, 'Undo', () => changeJoint(`/${b.id}/spends`, 'POST', { date: x.date, amount: x.amount, cat: x.cat, note: x.note }));
    });
  }
  function editJoint(b) {
    joint.editing = b ? b.id : 0; renderJoint();
    $('jointSetTitle').textContent = b ? 'Change this budget' : 'Start a shared budget'; $('jsGo').textContent = b ? 'Save' : 'Start it';
    $('jsName').value = b ? b.name : ''; $('jsAmount').value = b ? plain(b.amount) : ''; joint.typed = $('jsAmount').value; $('jsName').focus();
  }
  function wireJoint() {
    $('jbDate').value = $('jbDate').max = TODAY;
    $('jointTabs').addEventListener('change', (e) => { joint.at = +e.target.value; joint.editing = null; renderJoint(); $('jointTabs').querySelector(':checked')?.focus(); });
    for (const [id, by] of [['jointPrev', -1], ['jointNext', 1]]) $(id).addEventListener('click', () => loadJoint(shiftMonth(joint.month, by)));
    $('jointForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const b = jointNow(), from = me; $('jbError').textContent = ''; if (!b) return;
      const amount = readMoney('jbAmount'); if (amount === null) return;
      const note = $('jbNote').value.trim(), picked = $('jbDate').value, date = picked && picked <= TODAY && picked >= '2000-01-01' ? picked : TODAY, cat = parseCat($('jbCat').value), own = $('jbMine').checked;
      await busy($('jbGo'), async () => {
        let saved;
        try { saved = await api(`/api/budgets/${b.id}/spends`, { method: 'POST', body: { date, amount, cat: cat.cat, note } }); }
        catch (error) { $('jbError').textContent = error.message || 'Something went wrong. Please try again.'; if (error.status === 404) loadJoint(); return; }
        if (someoneElse(from)) return;
        const mine = own ? { id: newId(state.expenses), date, ...cat, amount, note, acct: state.accounts[0].id } : null;
        if (mine) { state.expenses.push(mine); commit(); }
        $('jbNote').value = $('jbAmount').value = ''; await loadJoint(date.slice(0, 7));
        toast(`Added ${note || CAT[cat.cat].name}`, 'Undo', () => { if (mine) { state.expenses = state.expenses.filter((x) => x.id !== mine.id); commit(); } changeJoint(`/${b.id}/spends/${saved.id}`, 'DELETE'); });
      });
    });
    $('jointAsk').addEventListener('click', () => busy($('jointAsk'), async () => {
      const b = jointNow();
      try {
        const { url } = await api(`/api/budgets/${b.id}/invite`, { method: 'POST' }), words = put(`Join our budget in Jarlume: ${b.name}`);
        $('jointUrl').value = url; $('jointLink').dataset.of = b.id; $('jointLink').hidden = false; $('jointWhatsApp').href = `https://wa.me/?text=${encodeURIComponent(words + ' ' + url)}`;
        $('jointSend').hidden = !navigator.share; $('jointSend').onclick = () => navigator.share({ title: words, url }).catch(() => {}); $('jointCopy').focus();
      } catch (error) { toast(error.message || 'Something went wrong. Please try again.'); }
    }));
    $('jointCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('jointUrl').value); $('jointCopy').textContent = 'Copied'; setTimeout(() => { $('jointCopy').textContent = 'Copy'; }, 2500); } catch { $('jointUrl').select(); } });
    $('jointEdit').addEventListener('click', () => editJoint(jointNow())); $('jointNew').addEventListener('click', () => editJoint(null));
    $('jsNo').addEventListener('click', () => { joint.editing = null; renderJoint(); $('jointNew').focus(); });
    $('jointGo').addEventListener('click', () => {
      const b = jointNow(), own = b.members.find((m) => m.me);
      if (b.mine) sure(`Delete ${b.name} for everyone in it?`, 'Delete', () => changeJoint(`/${b.id}`, 'DELETE', null, `Deleted ${b.name}`));
      else sure(`Leave ${b.name}? What you added stays in it.`, 'Leave', () => changeJoint(`/${b.id}/members/${own.id}`, 'DELETE', null, `You left ${b.name}`));
    });
    $('jointSet').addEventListener('submit', async (e) => {
      e.preventDefault(); const name = $('jsName').value.trim(), id = joint.editing || 0; $('jsError').textContent = '';
      if (!fail('jsName', name ? '' : 'Give it a name.')) return;
      const typed = readMoney('jsAmount'); if (typed === null) return;
      // Not touched: the exact amount stays, whatever currency it was set in
      const amount = id && $('jsAmount').value === joint.typed ? jointNow().amount : typed;
      await busy($('jsGo'), async () => {
        let made;
        try { made = await api('/api/budgets' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: { name, amount } }); } catch (error) { $('jsError').textContent = error.message || 'Something went wrong. Please try again.'; return; }
        joint.editing = null; $('jsName').value = $('jsAmount').value = '';
        if (made) joint.at = made.id;
        await loadJoint(); renderJoint();
        toast(id ? 'Changes saved' : 'Your shared budget is ready. Now invite someone.');
      });
    });
    $('jointJoin').addEventListener('click', () => busy($('jointJoin'), async () => {
      const had = new Set((joint.list || []).map((b) => b.id)), name = joint.invitation.budget;
      try { await api('/api/budgets/join', { method: 'POST', body: { code: invited() } }); }
      catch (error) { toast(error.message); if (error.status !== 404) return; forget(true, INVITED); joint.invitation = null; return renderJoint(); }
      forget(true, INVITED); joint.invitation = null; await loadJoint();
      const made = joint.list?.find((b) => !had.has(b.id)); if (made) { joint.at = made.id; renderJoint(); }
      toast(`You joined ${name}`);
    }));
    $('jointNo').addEventListener('click', () => { forget(true, INVITED); joint.invitation = null; renderJoint(); });
  }

  /* ---------- overview ---------- */
  function renderOverview() {
    const d = sculptureData(), due = stillDue(), free = round2(d.left - due), n = d.daysLeft;
    $('freeNow').textContent = money(Math.max(0, free));
    $('freeDay').textContent = free > 0 ? `That is ${money(Math.floor(free / n))} a day for ${plural(n, 'day')}.` : free === 0 ? 'Every bit is spoken for.' : `You are ${money(-free)} short once the bills are paid.`;
    $('freeSum').replaceChildren(...[['For the month', money(state.budget)], ...(d.budget > state.budget ? [['Carried over', '+' + money(round2(d.budget - state.budget))]] : []), ['Already spent', '−' + money(d.total)], [`Bills still due in ${MONTH_NAME}`, '−' + money(due)], ['Free to spend', money(free)]]
      .map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }))));
    const bills = byNext().slice(0, 4);
    $('ovBills').replaceChildren(...(bills.length ? bills.map((b) => billLine(b)) : [none('No bills yet. Add rent, a recharge or a subscription on the Bills page.')]));
    const latest = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 8);
    $('ovLatest').replaceChildren(...(latest.length ? latest.map((e) => line(CAT[e.cat].color, e.note || catName(e), `${e.date === TODAY ? 'Today' : shortDay(e.date)}, ${catName(e)}`, money(e.amount))) : [none('Nothing recorded yet.')]));

    const notes = [], say = (bad, color, href, text) => notes.push([bad, color, href, text]);
    for (const b of byNext()) if (b.next <= addDays(TODAY, 1) && !soonPlans().includes(b)) say(b.next < TODAY, CAT[b.cat].color, 'bills', `${b.name} ${b.next < TODAY ? '' : 'is '}${whenDue(b.next)}: ${money(b.amount)}.`);
    for (const b of soonPlans()) say(false, '#FF9BAA', 'subs', `${b.name}: ${renews(b).replace(/^./, (c) => c.toLowerCase())}. Keep it or stop it?`);
    for (const a of soonCards()) say(false, KIND.card[1], 'loans', `${money(owedOn(a))} on ${a.name} is due ${shortDay(cardDueOn(a))}.`);
    for (const w of warnings(nearly())) say(w.over, w.color, 'plan', w.text);
    for (const a of state.accounts) if (a.kind !== 'card' && balance(a) < 0) say(true, KIND[a.kind][1], 'accounts', `${a.name} is below zero. Check what is really in it.`);
    for (const g of state.goals) if (g.saved >= g.target) say(false, g.color, 'goals', `The ${g.name} jar is full.`);
    const last = leftOver(monthAt(-1)); if (last > 0 && inMonth(monthAt(-1)).length) say(false, '#F5A81C', 'leftover', `${money(last)} was left over last month. Put it to use.`);
    const usual = d.total / dayOf(TODAY);
    if (free > 0 && usual > free / n * 1.2 && notes.length < 5) say(false, '#8796B2', 'reports', `You usually spend ${money(Math.round(usual))} a day. ${money(Math.floor(free / n))} is free now.`);
    $('ovNotes').replaceChildren(...(notes.length ? notes.slice(0, 5).map(([bad, color, href, text]) => el('li', { class: bad ? 'bad' : '' }, el('a', { href: '#' + href, style: `--c:${color}` }, el('i', { 'aria-hidden': 'true' }), el('span', { text })))) : [none('All good. Nothing is late or running low.')]));
    const pair = (a, b, small) => el('li', {}, el('span', {}, a, ...(small ? [el('small', { text: small })] : [])), el('b', { text: b }));
    $('ovAccounts').replaceChildren(...state.accounts.map((a) => pair(a.name, holds(a))));
    const open = state.people.map((p) => [p, owes(p.id)]).filter(([, b]) => Math.abs(b) >= 0.01);
    $('ovShared').replaceChildren(...(open.length ? open.map(([p, b]) => pair(p.name, money(Math.abs(b)), b > 0 ? 'owes you' : 'you owe')) : [none(state.people.length ? 'Nobody owes anybody anything.' : 'Nobody added yet.')]));
    $('ovGoals').replaceChildren(...(state.goals.length ? state.goals.slice(0, 4).map((g) => el('li', { style: `--c:${g.color}` }, el('div', {}, el('span', { text: g.name }), el('span', { text: `${money(g.saved)} of ${money(g.target)}` })), el('div', { class: 'track' }, el('i', { style: `width:${Math.min(100, g.saved / g.target * 100)}%` })))) : [none('No jars yet.')]));
  }

  /* ---------- reports ---------- */
  const shiftMonth = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  let range = 'this';
  /** One column per item, stacked from its parts, with a tip on hover and on keyboard focus. */
  function columns(box, items, { limit = 0, label, count = false }) {
    const width = box.clientWidth, height = 250, bottom = 26, topPad = 14;
    if (!width) return;
    const unit = count ? 1 : CURRENCIES[state.currency].rupees, max = Math.max(limit, ...items.map((d) => d.total)) / unit;
    const step = max > 0 ? Math.max(count ? 1 : 0, niceStep(max, 3)) : 1, top = max > 0 ? Math.ceil(max / step) * step : 3;
    const tick = (v) => { if (count) return String(v); const t = money(v * unit); return Number.isInteger(v) ? t.replace(/\.00$/, '') : t; };
    const ticks = max > 0 ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) : [0];
    const left = Math.max(...ticks.map((t) => tick(t).length)) * 7.4 + 10, y0 = height - bottom, plot = y0 - topPad;
    const y = (rupees) => y0 - rupees / unit / top * plot, slot = (width - left) / items.length, bar = count ? slot - 2 : Math.min(56, slot * 0.62);
    const said = (d) => d.said || money(round2(d.total)), every = count ? Math.ceil((Math.max(...items.map((d) => d.name.length + (d.open ? 1 : 0))) * 7.8 + 8) / slot) : 1;
    const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}` }), tip = el('div', { class: 'tip num' }); tip.hidden = true;
    for (const t of ticks) { const ty = y(t * unit); svg.append(s('line', { class: t ? 'grid' : 'base', x1: left, x2: width, y1: ty, y2: ty }), s('text', { x: left - 8, y: ty + 4.5, 'text-anchor': 'end', class: 'num' }, tick(t))); }
    items.forEach((d, i) => {
      const x = left + i * slot + (slot - bar) / 2; let run = 0;
      d.parts.forEach((p, k) => {
        const yb = y(run) - (k ? 1 : 0); run += p.total;
        const h = Math.max(1, yb - y(run) - (k < d.parts.length - 1 ? 1 : 0)), r = k === d.parts.length - 1 ? Math.min(4, h) : 0, t = yb - h;
        svg.append(s('path', { fill: p.color, d: `M${x} ${yb}V${t + r}q0 ${-r} ${r} ${-r}H${x + bar - r}q${r} 0 ${r} ${r}V${yb}z` }));
      });
      // A histogram names the edges between its bars, other charts name the bars
      if (!count) svg.append(s('text', { x: x + bar / 2, y: height - 6, 'text-anchor': 'middle' }, d.name));
      else if (d.open) svg.append(s('text', { x: width, y: height - 6, 'text-anchor': 'end' }, d.name + '+'));
      else {
        const last = items[items.length - 1], room = last.open ? items.length - 1 - Math.max(1, every) : items.length;
        if (i % every === 0 && (i <= room || !last.open)) svg.append(s('text', { x: left + i * slot, y: height - 6, 'text-anchor': i ? 'middle' : 'start' }, d.name));
        if (i === items.length - 1 && (i + 1) % every === 0) svg.append(s('text', { x: width, y: height - 6, 'text-anchor': 'end' }, d.end));
      }
      const hit = s('rect', { class: 'slot', x: left + i * slot, y: topPad, width: slot, height: plot, rx: 6, tabindex: 0, role: 'img', 'aria-label': `${d.full}: ${said(d)}` });
      const open = () => {
        tip.replaceChildren(el('b', { text: `${d.full}: ${said(d)}` }), ...(d.parts.length > 1 ? [...d.parts].sort((a, b) => b.total - a.total).map((p) => el('div', { text: `${p.name} ${money(round2(p.total))}` })) : []));
        tip.hidden = false;
        tip.style.left = Math.max(0, Math.min(width - tip.offsetWidth, left + (i + 0.5) * slot - tip.offsetWidth / 2)) + 'px';
        tip.style.top = Math.max(-20, y(d.total) - tip.offsetHeight - 10) + 'px';
      };
      hit.addEventListener('pointerenter', open); hit.addEventListener('focus', open);
      for (const type of ['pointerleave', 'blur']) hit.addEventListener(type, () => { tip.hidden = true; });
      svg.append(hit);
    });
    if (limit) svg.append(s('line', { class: 'limit', x1: left, x2: width, y1: y(limit), y2: y(limit) }));
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    box.replaceChildren(svg, tip);
  }
  function renderReports() {
    const span = { this: 1, last: 1, three: 3, year: 12 }[range], end = range === 'last' ? shiftMonth(SCULPTURE_MONTH, -1) : SCULPTURE_MONTH;
    const start = shiftMonth(end, 1 - span), before = [shiftMonth(start, -span), shiftMonth(start, -1)];
    const within = (list, a, b) => list.filter((e) => e.date.slice(0, 7) >= a && e.date.slice(0, 7) <= b);
    const now = within(state.expenses, start, end), then = within(state.expenses, ...before), came = sum(within(state.income, start, end)), total = sum(now);
    const first = [start + '-01', ...now.map((e) => e.date)].sort()[0], begun = now.length ? [...now].map((e) => e.date).sort()[0] : first;
    const lastDay = end === SCULPTURE_MONTH ? TODAY : `${end}-${daysIn(end)}`, from = span === 1 ? start + '-01' : begun;
    const days = Math.max(1, Math.round((asDate(lastDay) - asDate(from)) / 864e5) + 1);
    $('figures').replaceChildren(...[['Spent', money(total)], ['Came in', money(came)], [came - total < 0 ? 'Short by' : 'Kept', money(Math.abs(round2(came - total)))], ['A day, on average', money(Math.round(total / days))]]
      .map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }))));

    const oldest = [...state.expenses.map((e) => e.date.slice(0, 7)), SCULPTURE_MONTH].sort()[0];
    const months = Array.from({ length: 12 }, (_, i) => shiftMonth(SCULPTURE_MONTH, i - 11)).filter((m) => m >= oldest || m >= shiftMonth(SCULPTURE_MONTH, -2)).slice(innerWidth < 640 ? -6 : -12);
    const parts = (list) => CATEGORIES.map((c) => ({ name: c.name, color: c.color, total: sum(list.filter((e) => e.cat === c.id)) })).filter((p) => p.total);
    columns($('monthsChart'), months.map((m) => { const list = inMonth(m); return { name: asDate(m + '-01').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), full: monthLabel(m), total: sum(list), parts: parts(list) }; }),
      { limit: state.budget, label: `Spending in each month, by category. The dashed line is your ${money(state.budget)}.` });
    $('monthsKey').replaceChildren(...CATEGORIES.map((c) => el('li', {}, swatch(c.id), c.name)), el('li', { text: `The dashed line is your ${money(state.budget)}` }));

    const old = then.length > 0, row = (name, list, was, color, own) => {
      const a = sum(list), diff = round2(a - sum(was)), cell = (text) => el('td', { text });
      return el('tr', { class: own ? 'own' : '' }, el('td', {}, el('span', {}, ...(color ? [swatch(color)] : []), name)), cell(money(round2(a))), cell(total ? Math.round(a / total * 100) + '%' : '0%'),
        cell(!old ? 'Nothing to compare' : Math.abs(diff) < 0.01 ? 'The same' : `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'}`));
    };
    const rows = CATEGORIES.map((c) => ({ c, list: now.filter((e) => e.cat === c.id), was: then.filter((e) => e.cat === c.id) })).filter((r) => r.list.length || r.was.length).sort((a, b) => sum(b.list) - sum(a.list));
    $('whereTable').replaceChildren(el('thead', {}, el('tr', {}, ...['Category', 'Spent', 'Share', span === 1 ? 'Against the month before' : `Against the ${span} months before`].map((text) => el('th', { scope: 'col', text })))),
      el('tbody', {}, ...rows.flatMap(({ c, list, was }) => [row(c.name, list, was, c.id), ...state.subs.filter((x) => x.group === c.id && list.some((e) => e.sub === x.id)).map((x) => row(x.name, list.filter((e) => e.sub === x.id), was.filter((e) => e.sub === x.id), null, true))]),
        ...(rows.length ? [] : [el('tr', {}, el('td', { colspan: 4, text: 'Nothing recorded for this time.' }))])));

    const week = Array.from({ length: 7 }, () => ({ total: 0, n: 0 }));
    for (let i = 0, d = from; i < days; i++, d = addDays(d, 1)) week[(asDate(d).getUTCDay() + 6) % 7].n++;
    for (const e of now) if (e.date >= from) week[(asDate(e.date).getUTCDay() + 6) % 7].total += e.amount;
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    columns($('weekChart'), week.map((w, i) => { const avg = w.n ? w.total / w.n : 0; return { name: names[i].slice(0, 3), full: names[i], total: avg, parts: avg ? [{ name: '', color: '#2459C9', total: avg }] : [] }; }), { label: 'Average spent on each day of the week' });

    const group = (list, key) => { const map = new Map(); for (const e of list) for (const k of key(e)) { const g = map.get(k) || { name: k, n: 0, total: 0 }; g.n++; g.total += e.amount; map.set(k, g); } return [...map.values()].sort((a, b) => b.total - a.total); };
    const show = (id, list, empty) => $(id).replaceChildren(...(list.length ? list.map((g) => el('li', {}, el('span', {}, g.name, el('small', { text: g.n === 1 ? 'Once' : `${g.n} times` })), el('b', { text: money(round2(g.total)) }))) : [none(empty)]));
    show('topBuys', group(now, (e) => e.note ? [e.note] : []).slice(0, 7), 'Nothing recorded for this time.');
    show('labelList', group(now, (e) => labelsIn(e.note)).slice(0, 12), 'No labels used in this time.');
  }

  /* ---------- summary: a week, a month, 3 months, 6 months or a year ---------- */
  // Longer spans are whole weeks, so every point on the line covers the same number of days
  const SPANS = { week: [7, 1, '7 days'], month: [30, 1, '30 days'], three: [91, 7, '3 months'], six: [182, 7, '6 months'], year: [364, 7, 'year'] };
  const GRAPHS = { line: 'Up and down', bars: 'Bar by bar', pie: 'Slice by slice', hist: 'Small buys and big buys' };
  const look = { span: 'month', back: 0, mode: 'each' };
  let summaryText = '';
  const tickMoney = (rupees) => money(rupees).replace(/\.0+(?=\D*$)/, '');
  const between = (list, a, b) => list.filter((e) => e.date >= a && e.date <= b);
  const dayText = (iso, year) => asDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(year ? { year: 'numeric' } : {}) });
  const spanText = (a, b) => a === b ? dayText(a, a.slice(0, 4) !== TODAY.slice(0, 4)) : `${dayText(a, a.slice(0, 4) !== b.slice(0, 4))} to ${dayText(b, true)}`;

  /** Spending over time as one line, with the time before it behind. */
  function lineChart(box, now, was, label) {
    const width = box.clientWidth, height = width < 500 ? 250 : 310, bottom = 28, topPad = 16;
    if (!width) return;
    const unit = CURRENCIES[state.currency].rupees, max = Math.max(...now.map((p) => p.total), ...(was || []).map((p) => p.total)) / unit;
    const step = max > 0 ? niceStep(max, 4) : 1, top = max > 0 ? Math.ceil(max / step - 1e-9) * step : 4;
    const ticks = max > 0 ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) : [0];
    const left = Math.max(...ticks.map((t) => tickMoney(t * unit).length)) * 7.6 + 12, y0 = height - bottom, right = width - 10;
    const y = (v) => y0 - v / unit / top * (y0 - topPad), x = (i) => left + (now.length > 1 ? i / (now.length - 1) : 0.5) * (right - left);
    const path = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join('');
    const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}` }), tip = el('div', { class: 'tip num' }); tip.hidden = true;
    const fade = s('linearGradient', { id: 'lineFade', x1: 0, x2: 0, y1: 0, y2: 1 });
    fade.append(s('stop', { offset: 0, 'stop-color': '#2459C9', 'stop-opacity': 0.26 }), s('stop', { offset: 1, 'stop-color': '#2459C9', 'stop-opacity': 0.03 }));
    const defs = s('defs', {}); defs.append(fade); svg.append(defs);
    for (const t of ticks) { const ty = y(t * unit); svg.append(s('line', { class: t ? 'grid' : 'base', x1: left, x2: width, y1: ty, y2: ty }), s('text', { x: left - 8, y: ty + 4.5, 'text-anchor': 'end', class: 'num' }, tickMoney(t * unit))); }
    if (was) svg.append(s('path', { class: 'was-line', d: path(was) }));
    svg.append(s('path', { fill: 'url(#lineFade)', d: `${path(now)}L${x(now.length - 1)} ${y0}L${x(0)} ${y0}z` }), s('path', { class: 'now-line', d: path(now) }));
    const gap = Math.max(1, Math.ceil((now.length - 1) / Math.max(1, Math.floor((right - left) / 86))));
    for (let i = now.length - 1; i >= 0; i -= gap) svg.append(s('text', { x: x(i), y: height - 6, 'text-anchor': i === now.length - 1 ? 'end' : x(i) - left < 24 ? 'start' : 'middle' }, dayText(now[i].from)));
    const hair = s('line', { class: 'hair', y1: topPad, y2: y0 }), dot = s('circle', { class: 'dot', r: 6.5 }), aim = s('rect', { class: 'aim', x: left, y: 0, width: right - left, height: y0, tabindex: 0, role: 'slider', 'aria-label': 'Move along the line', 'aria-valuemin': 1, 'aria-valuemax': now.length });
    let at = now.length - 1;
    const rest = () => { tip.hidden = true; hair.style.display = 'none'; dot.setAttribute('cx', x(now.length - 1)); dot.setAttribute('cy', y(now[now.length - 1].total)); };
    const go = (i) => {
      at = Math.max(0, Math.min(now.length - 1, i));
      const p = now[at], px = x(at);
      hair.style.display = ''; hair.setAttribute('x1', px); hair.setAttribute('x2', px); dot.setAttribute('cx', px); dot.setAttribute('cy', y(p.total));
      tip.replaceChildren(el('b', { text: money(round2(p.total)) }), el('div', { text: p.name }), ...(was ? [el('div', { text: `${money(round2(was[at].total))} the time before` })] : []));
      tip.hidden = false;
      tip.style.left = (px + 14 + tip.offsetWidth > width ? Math.max(0, px - 14 - tip.offsetWidth) : px + 14) + 'px'; tip.style.top = topPad + 'px';
      aim.setAttribute('aria-valuenow', at + 1); aim.setAttribute('aria-valuetext', `${p.name}: ${money(round2(p.total))}`);
    };
    const aimAt = (e) => go(Math.round((e.clientX - box.getBoundingClientRect().left - left) / (right - left) * (now.length - 1)));
    aim.addEventListener('pointermove', aimAt); aim.addEventListener('pointerdown', aimAt);
    aim.addEventListener('pointerleave', rest); aim.addEventListener('blur', rest); aim.addEventListener('focus', () => { if (aim.matches(':focus-visible')) go(at); });
    aim.addEventListener('keydown', (e) => { const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: now.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); go(to); } });
    svg.append(hair, dot, aim); rest(); aim.setAttribute('aria-valuenow', now.length); aim.setAttribute('aria-valuetext', `${now[now.length - 1].name}: ${money(round2(now[now.length - 1].total))}`);
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    box.replaceChildren(svg, tip);
  }

  /** The categories as one round coin, cut into slices. */
  function pieChart(box, parts, total) {
    const R = 98, C = 115, svg = s('svg', { viewBox: `0 0 ${C * 2} ${C * 2}` }), tip = el('div', { class: 'tip num' }); tip.hidden = true;
    svg.append(s('circle', { class: 'rim', cx: C, cy: C, r: C - 5 }));
    if (!total) svg.append(s('circle', { cx: C, cy: C, r: R, fill: '#E4EBF5' }));
    const spot = (turn, r) => [C + r * Math.sin(turn * 2 * Math.PI), C - r * Math.cos(turn * 2 * Math.PI)];
    const text = []; let run = 0;
    for (const p of parts) {
      const share = p.total / total, a = run, b = run += share, mid = (a + b) / 2, percent = Math.round(share * 100);
      const [x1, y1] = spot(a, R), [x2, y2] = spot(b, R);
      const shape = share > 0.9999 ? s('circle', { cx: C, cy: C, r: R }) : s('path', { d: `M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${share > 0.5 ? 1 : 0} 1 ${x2} ${y2}z` });
      for (const [k, v] of Object.entries({ class: 'slice', fill: p.color, tabindex: 0, role: 'img', 'aria-label': `${p.name}: ${money(round2(p.total))}, ${percent}%` })) shape.setAttribute(k, v);
      const open = () => {
        tip.replaceChildren(el('b', { text: money(round2(p.total)) }), el('div', { text: `${p.name}, ${percent}%` })); tip.hidden = false;
        const k = box.clientWidth / (C * 2), [tx, ty] = share > 0.9999 ? [C, C] : spot(mid, R * 0.72);
        tip.style.left = Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, tx * k - tip.offsetWidth / 2)) + 'px'; tip.style.top = ty * k - tip.offsetHeight - 14 + 'px';
      };
      shape.addEventListener('pointerenter', open); shape.addEventListener('focus', open);
      for (const type of ['pointerleave', 'blur']) shape.addEventListener(type, () => { tip.hidden = true; });
      svg.append(shape);
      if (percent >= 8) { const [tx, ty] = share > 0.9999 ? [C, C] : spot(mid, R * 0.68); text.push(s('text', { x: tx, y: ty + 6, 'text-anchor': 'middle', style: `fill:${['groceries', 'home'].includes(p.id) ? '#14274E' : '#fff'}` }, percent + '%')); }
    }
    svg.append(...text);
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Spending by category');
    box.replaceChildren(svg, tip);
  }

  /** How many things cost how much, in equal steps of price. */
  function priceSteps(list) {
    const unit = CURRENCIES[state.currency].rupees, prices = list.map((e) => e.amount / unit).sort((a, b) => a - b);
    if (!prices.length) return [];
    const most = prices[prices.length - 1], usual = prices[Math.floor((prices.length - 1) * 0.93)], step = niceStep(usual, 7);
    const all = Math.floor(most / step + 1e-9) + 1, n = Math.min(all, 9), bins = Array.from({ length: n }, () => 0);
    for (const p of prices) bins[Math.min(n - 1, Math.floor(p / step + 1e-9))]++;
    return bins.map((count, i) => {
      const open = i === n - 1 && all > n, a = tickMoney(i * step * unit), b = tickMoney((i + 1) * step * unit);
      return { name: a, full: open ? `${a} or more` : i ? `${a} up to ${b}` : `Under ${b}`, end: open ? '' : b, open, total: count, said: `${count} ${count === 1 ? 'thing' : 'things'}`, parts: count ? [{ name: '', color: '#D43822', total: count }] : [] };
    });
  }

  function renderLookBack() {
    const [days, size, words] = SPANS[look.span], end = addDays(TODAY, -look.back * days), start = addDays(end, 1 - days);
    const oldest = [...state.expenses.map((e) => e.date), TODAY].sort()[0], wasEnd = addDays(start, -1), wasStart = addDays(start, -days);
    const now = between(state.expenses, start, end), was = oldest <= wasStart ? between(state.expenses, wasStart, wasEnd) : null;
    const total = sum(now), before = was && sum(was), came = sum(between(state.income, start, end)), diff = was && round2(total - before);
    const begun = oldest > start && oldest <= end ? oldest : start, counted = Math.round((asDate(end) - asDate(begun)) / 864e5) + 1;
    const change = !was ? '' : Math.abs(diff) < 0.01 ? 'the same as' : `${money(Math.abs(diff))} ${diff > 0 ? 'more than' : 'less than'}`;
    const parts = CATEGORIES.map((c) => ({ id: c.id, name: c.name, color: c.color, total: sum(now.filter((e) => e.cat === c.id)) })).filter((p) => p.total).sort((a, b) => b.total - a.total);
    const time = look.back ? `these ${words === 'year' ? '12 months' : words}` : `the last ${words}`;

    for (const b of $('spans').children) b.setAttribute('aria-pressed', String(b.value === look.span));
    for (const b of $('lineMode').children) b.setAttribute('aria-pressed', String(b.value === look.mode));
    $('lineMode').children[0].textContent = size === 1 ? 'Each day' : 'Each week';
    $('sumDates').textContent = spanText(start, end); $('sumNext').disabled = !look.back; $('sumBack').disabled = start <= oldest;
    const lead = !now.length ? `Nothing was recorded in ${time}.` : `You spent ${money(round2(total))} in ${time}${was ? `, ${change} the ${words} before` : ''}. ${parts.length > 1 ? 'Most of it' : 'All of it'} went on ${parts[0].name === 'Everything else' ? 'everything else' : parts[0].name.toLowerCase()}.`;
    $('sumLead').textContent = parts.length > 1 && parts[0].total <= total / 2 ? lead.replace('Most of it went', 'The biggest part went') : lead;
    const figures = [['Spent', money(round2(total)), was ? `${change === 'the same as' ? 'The same as' : change} before` : ''], ['A day, on average', money(Math.round(total / counted)), begun > start ? `since ${dayText(begun)}` : ''], ['Things you bought', String(now.length), was ? `${was.length} before` : ''], ['Came in', money(came), came ? `${money(Math.abs(round2(came - total)))} ${came < total ? 'short' : 'kept'}` : '']];
    $('sumFigures').replaceChildren(...figures.map(([a, b, c]) => el('div', {}, el('dt', { text: a }), el('dd', {}, b, ...(c ? [el('small', { text: c })] : [])))));

    const box = $('graph'), nothing = () => box.replaceChildren(el('p', { class: 'none', text: 'Nothing recorded for this time.' }));
    const kind = GRAPHS[state.graph] ? state.graph : 'line', key = (cls, text) => el('li', {}, el('i', { class: cls }), text);
    for (const b of $('graphs').children) b.setAttribute('aria-pressed', String(b.value === kind));
    box.classList.toggle('pie', kind === 'pie'); $('lineMode').hidden = kind !== 'line'; $('graphTitle').textContent = GRAPHS[kind];
    const points = (list, from) => { let run = 0; return Array.from({ length: days / size }, (_, i) => { const a = addDays(from, i * size), b = addDays(a, size - 1), t = sum(between(list, a, b)); run += t; return { from: a, name: look.mode === 'added' ? `By ${dayText(b)}` : size === 1 ? shortDay(a) : spanText(a, b), total: look.mode === 'added' ? run : t }; }); };
    let note = '', keys = [];
    if (kind === 'line') {
      lineChart(box, points(now, start), was && points(was, wasStart), `Spending ${look.mode === 'added' ? 'added up' : size === 1 ? 'on each day' : 'in each week'}, ${spanText(start, end)}`);
      note = look.mode === 'added' ? 'How the total grew.' : `What you spent ${size === 1 ? 'each day' : 'each week'}.`;
      keys = [key('stroke', spanText(start, end)), was ? key('stroke was', `${spanText(wasStart, wasEnd)}, for comparison`) : el('li', { text: `There are no records for the whole ${words} before, so there is nothing to compare with.` })];
    } else if (kind === 'bars') {
      const run = { week: 1, month: 1, three: 7, six: 7, year: 28 }[look.span], n = days / run, every = Math.max(1, Math.ceil(66 / ((box.clientWidth - 60) / n)));
      columns(box, Array.from({ length: n }, (_, i) => {
        const from = addDays(start, i * run), to = addDays(from, run - 1), list = between(now, from, to);
        return { name: (n - 1 - i) % every ? '' : dayText(from), full: run === 1 ? shortDay(from) : spanText(from, to), total: sum(list), parts: CATEGORIES.map((c) => ({ name: c.name, color: c.color, total: sum(list.filter((e) => e.cat === c.id)) })).filter((p) => p.total) };
      }), { label: `Spending by category, ${spanText(start, end)}` });
      note = `What you spent ${run === 1 ? 'each day' : run === 7 ? 'each week' : 'every 4 weeks'}, by category.`;
      keys = parts.map((p) => el('li', {}, swatch(p.id), p.name));
    } else if (kind === 'pie') {
      pieChart(box, parts, total); note = 'How the money was split between categories.'; keys = parts.map((p) => el('li', {}, swatch(p.id), p.name));
    } else {
      const steps = priceSteps(now), high = steps.length ? steps.reduce((a, b) => b.total > a.total ? b : a) : null;
      note = high ? `How many things cost how much. Most often it was ${high.full.replace('Under', 'under').replace(' up to ', ' to ')}.` : 'How many things cost how much.';
      if (steps.length) columns(box, steps, { label: 'How many things cost how much', count: true }); else nothing();
    }
    $('graphNote').textContent = note; $('graphKey').replaceChildren(...keys);
    $('pieList').replaceChildren(...(parts.length ? parts.map((p) => el('li', {}, el('span', {}, swatch(p.id), p.name), el('b', { text: `${money(round2(p.total))}, ${Math.round(p.total / total * 100)}%` }))) : [none('Nothing recorded for this time.')]));

    const byDay = new Map(); for (const e of now) byDay.set(e.date, (byDay.get(e.date) || 0) + e.amount);
    const peak = [...byDay].sort((a, b) => b[1] - a[1])[0], big = [...now].sort((a, b) => b.amount - a.amount)[0];
    const often = new Map(); for (const e of now) if (e.note) often.set(e.note, (often.get(e.note) || 0) + 1);
    const usual = [...often].sort((a, b) => b[1] - a[1])[0];
    const facts = now.length ? [['Biggest buy', `${big.note || catName(big)}, ${money(big.amount)}`], ['Day you spent most', `${shortDay(peak[0])}, ${money(round2(peak[1]))}`], ['Days you spent nothing', `${counted - byDay.size} of ${counted}`],
      ...(usual && usual[1] > 1 ? [['Bought most often', `${usual[0]}, ${usual[1]} times`]] : []), ['Usual price of one thing', money(round2([...now].map((e) => e.amount).sort((a, b) => a - b)[Math.floor(now.length / 2)]))], ...(came ? [[came < total ? 'Short by' : 'Kept from what came in', money(Math.abs(round2(came - total)))]] : [])] : [];
    $('sumFacts').replaceChildren(...(facts.length ? facts.map(([a, b]) => el('li', {}, el('span', { text: a }), el('b', { text: b }))) : [none('Pick another time, or add an expense.')]));
    $('sumCopy').hidden = !now.length;
    summaryText = [`My spending, ${spanText(start, end)}`, $('sumLead').textContent, '', ...parts.map((p) => `${p.name}: ${money(round2(p.total))} (${Math.round(p.total / total * 100)}%)`), '', ...facts.map(([a, b]) => `${a}: ${b}`)].join('\n');
    if (!now.length) $('sumText').hidden = $('sumTextBox').hidden = true; else if (!$('sumText').hidden) $('sumText').value = summaryText;
  }
  function wireSummary() {
    $('spans').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { look.span = b.value; look.back = 0; renderLookBack(); } });
    $('lineMode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { look.mode = b.value; renderLookBack(); } });
    $('graphs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.graph = b.value; renderLookBack(); writeStore(); } });
    $('sumBack').addEventListener('click', () => { look.back++; renderLookBack(); }); $('sumNext').addEventListener('click', () => { look.back = Math.max(0, look.back - 1); renderLookBack(); });
    $('sumCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(summaryText); toast('Copied. Paste it anywhere'); }
      catch { $('sumText').hidden = $('sumTextBox').hidden = false; $('sumText').value = summaryText; $('sumText').focus(); $('sumText').select(); toast('Select all and copy it from here'); }
    });
    let wide = 0; new ResizeObserver(() => { const w = $('summary').querySelector('.sheet').clientWidth; if (w && w !== wide) { wide = w; renderLookBack(); } }).observe($('summary').querySelector('.sheet'));
  }

  /* ---------- carrying unspent money over ---------- */
  const nextMonth = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1)).toISOString().slice(0, 7);
  /** What was carried into a month from the ones before it. */
  const carriedInto = (month) => round2(sum(state.carried.filter((c) => c.to === 'month:' + month)));
  const budgetOf = (month) => round2(state.budget + carriedInto(month));
  const movedOut = (month) => sum(state.carried.filter((c) => c.from === month));
  const leftOver = (month) => round2(budgetOf(month) - sum(inMonth(month)) - movedOut(month));
  const jarOf = (to) => to.startsWith('jar:') ? state.goals.find((g) => g.id === +to.slice(4)) : null;
  const placeName = (to) => to.startsWith('month:') ? asDate(to.slice(6) + '-01').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) : jarOf(to) ? `the ${jarOf(to).name} jar` : 'a jar';
  function carry(from, to, auto) {
    const item = { id: newId(state.carried), from, to, amount: leftOver(from), ...(auto ? { auto: true } : {}) }, jar = jarOf(to);
    if (!(item.amount > 0)) return null;
    state.carried.push(item); if (jar) jar.saved = round2(jar.saved + item.amount);
    return item;
  }
  function uncarry(item) {
    const jar = jarOf(item.to); if (jar) jar.saved = Math.max(0, round2(jar.saved - item.amount));
    // One that was moved by itself is kept as an empty note, so that it is not moved again
    if (item.auto) item.amount = 0; else state.carried = state.carried.filter((c) => c !== item);
  }
  /** Moves what is left of each finished month, if the person asked for that. */
  function carryByItself() {
    if (state.carryTo === 'ask' || (state.carryTo !== 'month' && !jarOf(state.carryTo))) return;
    for (let m = state.carrySince, n = 0; m < SCULPTURE_MONTH && n < 60; m = nextMonth(m), n++)
      if (inMonth(m).length && !state.carried.some((c) => c.from === m)) carry(m, state.carryTo === 'month' ? 'month:' + nextMonth(m) : state.carryTo, true);
  }
  function renderLeftOver() {
    const months = MONTHS.filter((m) => m < SCULPTURE_MONTH && inMonth(m).length).slice(-6).reverse(), into = carriedInto(SCULPTURE_MONTH);
    $('leftoverText').textContent = into > 0 ? `${money(into)} was carried into ${MONTH_NAME}, so you have ${money(budgetOf(SCULPTURE_MONTH))} to spend instead of ${money(state.budget)}.` : `Put money you didn’t spend to work: add it to ${MONTH_NAME}, or keep it in a jar.`;
    const places = () => [el('option', { value: 'month:' + SCULPTURE_MONTH, text: `Add to ${MONTH_NAME}` }), ...(state.goals.length ? [el('optgroup', { label: 'Put in a jar' }, ...state.goals.map((g) => el('option', { value: 'jar:' + g.id, text: g.name })))] : [])];
    $('leftList').replaceChildren(...(months.length ? months.flatMap((m) => {
      const left = leftOver(m), name = monthLabel(m), gone = state.carried.filter((c) => c.from === m && c.amount > 0), rows = [];
      for (const c of gone) {
        const undo = el('button', { class: 'text-btn', type: 'button', text: 'Take it back', 'aria-label': `Take back the money from ${name}` });
        undo.addEventListener('click', () => { uncarry(c); commit(); toast(`Took back ${money(c.amount || 0) === money(0) ? 'the money' : money(c.amount)} from ${placeName(c.to)}`); });
        rows.push(el('li', {}, el('div', {}, el('b', { text: name }), `${money(c.amount)} went to ${placeName(c.to)}`), undo));
      }
      if (left > 0) {
        const pick = el('select', { class: 'input', 'aria-label': `Where to put what was left of ${name}` }, ...places()), form = el('form', {}, pick, el('button', { class: 'soft-btn main', type: 'submit', text: 'Move' }));
        form.addEventListener('submit', (e) => {
          e.preventDefault(); const to = pick.value, item = carry(m, to); if (!item) return;
          commit(); toast(`Moved ${money(item.amount)} to ${placeName(to)}`, 'Undo', () => { uncarry(item); commit(); });
        });
        rows.push(el('li', {}, el('div', {}, el('b', { text: name }), `${money(left)} left`), form));
      } else if (!gone.length) rows.push(el('li', {}, el('div', {}, el('b', { text: name }), left < 0 ? `${money(-left)} over, so nothing to move` : 'Nothing left')));
      return rows;
    }) : [none('Your first finished month will show up here.')]));
    $('carryTo').replaceChildren(el('option', { value: 'ask', text: 'Let me choose each time' }), el('option', { value: 'month', text: 'Add it to the next month' }), ...(state.goals.length ? [el('optgroup', { label: 'Put it in a jar' }, ...state.goals.map((g) => el('option', { value: 'jar:' + g.id, text: g.name })))] : []));
    $('carryTo').value = state.carryTo; if ($('carryTo').selectedIndex < 0) $('carryTo').value = 'ask';
    $('carryNote').textContent = $('carryTo').value === 'ask' ? 'Nothing moves until you say so.' : `This happens by itself when a new month starts. ${asDate(state.carrySince + '-01').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })} is the first month it counts for.`;
  }

  /* ---------- loans and EMIs ---------- */
  /** One EMI: the month's interest, what is paid, and what is still owed after it, all to the paisa.
      The last EMI also takes the few paise that rounding leaves over, as banks do. */
  function oneEmi(left, rate, emi) {
    const interest = round2(left * rate / 1200), all = round2(left + interest), pay = all - emi < Math.min(1, emi / 2) ? all : emi;
    return { interest, pay, left: round2(all - pay) };
  }
  /** How many payments are left, and how much interest they add. */
  function runDown(left, rate, emi) {
    let owed = left, interest = 0, n = 0;
    while (owed > 0.005 && n < 600) { const one = oneEmi(owed, rate, emi); if (one.left >= owed) return null; interest += one.interest; owed = one.left; n++; }
    return owed > 0.005 ? null : { n, interest: round2(interest) };
  }
  const emiOf = (l) => oneEmi(l.left, l.rate, l.emi).pay;
  /** An EMI is a bill that comes every month until the loan is paid off. */
  const loanBills = () => state.loans.filter((l) => l.left > 0).map((l) => ({ id: 1e6 + l.id, name: `${l.name} EMI`, amount: emiOf(l), cat: 'bills', every: 'month', next: l.next, day: l.day, acct: l.acct, times: runDown(l.left, l.rate, l.emi)?.n, loan: l }));
  const allBills = () => [...state.bills.filter((b) => !b.stopped), ...loanBills()];
  function payLoan(l) {
    const was = { left: l.left, next: l.next }, id = newId(state.expenses), { pay: amount, left } = oneEmi(l.left, l.rate, l.emi);
    state.expenses.push({ id, date: TODAY, cat: 'bills', amount, note: `${l.name} EMI`, acct: l.acct });
    l.left = left; l.next = after({ every: 'month', day: l.day }, l.next); commit();
    toast(l.left ? `Paid ${money(amount)}. ${money(l.left)} to go` : `${l.name} is paid off`, 'Undo', () => { state.expenses = state.expenses.filter((e) => e.id !== id); Object.assign(l, was); commit(); });
  }
  const monthYear = (iso) => asDate(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const endOf = (l, n) => { let d = l.next; for (let i = 1; i < n; i++) d = after({ every: 'month', day: l.day }, d); return monthYear(d); };
  let editLoan = null, loanBy = 'months';
  function renderLoans() {
    const open = state.loans.filter((l) => l.left > 0), owed = sum(open.map((l) => ({ amount: l.left })));
    const last = open.map((l) => [l, runDown(l.left, l.rate, l.emi)]).filter(([, r]) => r).sort((a, b) => b[1].n - a[1].n)[0];
    $('loansLead').textContent = !state.loans.length ? 'Add a loan or a card to see what its interest costs and when you will be free of it.' : !open.length ? 'Every loan is paid off.'
      : `You still owe ${money(round2(owed))} on loans, and ${money(sum(open.map((l) => ({ amount: emiOf(l) }))))} goes to EMIs each month. The last one ends in ${endOf(last[0], last[1].n)}.`;
    $('loanList').replaceChildren(...(state.loans.length ? state.loans.map((l) => {
      const run = runDown(l.left, l.rate, l.emi), paid = round2(l.total - l.left), lit = l.left ? Math.min(19, Math.floor(paid / l.total * 20)) : 20;
      const pair = (a, b) => el('li', {}, el('span', { text: a }), el('b', { text: b }));
      const top = el('div', { class: 'loan-top' }, el('div', {}, el('h3', { text: l.name }), el('p', { class: 'loan-owed num', text: l.left ? money(l.left) : 'Paid off' })),
        actions(['edit', `Edit ${l.name}`, () => startLoan(l)], ['remove', `Delete ${l.name}`, () => drop('loans', l, l.name)]));
      const coins = el('div', { class: 'loan-coins', role: 'img', 'aria-label': `${money(paid)} of ${money(l.total)} paid back` }, ...Array.from({ length: 20 }, (_, i) => el('i', i < lit ? { class: 'in' } : {})));
      const box = el('div', { class: 'loan' }, top, coins, el('p', { class: 'cell-note num', text: `${money(paid)} of ${money(l.total)} is paid back.` }));
      if (!l.left) return box;
      box.append(el('ul', { class: 'pairs num' }, pair(whenDue(l.next).replace(/^./, (c) => c.toUpperCase()), money(emiOf(l))), pair('EMIs to go', `${run.n}, until ${endOf(l, run.n)}`), pair('Interest still to come', l.rate ? `${money(run.interest)}, at ${l.rate}%` : 'None')));
      const pay = el('button', { class: 'soft-btn main pay', type: 'button', text: 'Paid this EMI', 'aria-label': `Mark the ${l.name} EMI as paid` }); pay.addEventListener('click', () => payLoan(l)); box.append(pay);
      if (run.n > 1) {
        const slide = el('input', { type: 'range', min: 0, max: 10, step: 1, value: 0, id: 'more-' + l.id }), label = el('label', { for: 'more-' + l.id }), says = el('p', { role: 'status', class: 'num' });
        const show = () => {
          const extra = round2(l.emi * slide.value / 10), quick = runDown(l.left, l.rate, l.emi + extra), sooner = run.n - quick.n, less = round2(run.interest - quick.interest);
          label.textContent = extra ? `Pay ${money(extra)} more each month` : 'What if you paid a little more each month?';
          says.textContent = !extra ? 'Slide to see how much sooner you would be done.' : `${sooner ? `Done in ${endOf(l, quick.n)}, ${plural(sooner, 'month')} sooner` : 'Done in the same month'}${less > 0 ? `, with ${money(less)} less interest` : ''}.`;
          slide.setAttribute('aria-valuetext', label.textContent);
        };
        slide.addEventListener('input', show); show(); box.append(el('div', { class: 'more' }, label, slide, says));
      }
      return box;
    }) : [el('p', { class: 'cell none', text: 'No loans. Add one with the form, even a small one from a friend.' })]));
  }
  const typedMoney = (id) => { const v = parseAmount($(id).value); return v > 0 ? round2(v) : 0; };
  const typedRate = () => { const v = $('loanRate').value.trim(); return v === '' ? 0 : /^\d+(\.\d+)?$/.test(v) && +v <= 100 ? +v : NaN; };
  /** Months fill in the EMI, and an EMI fills in the months. */
  function sumLoan() {
    const left = typedMoney('loanLeft') || typedMoney('loanTotal'), rate = typedRate(), months = Math.round(+$('loanMonths').value), c = CURRENCIES[state.currency];
    if (loanBy === 'months' && left && rate >= 0 && months > 0 && months <= 600) {
      const r = rate / 1200, exact = r ? left * r / (1 - (1 + r) ** -months) : left / months, digits = c.digits || (state.currency === 'INR' ? 2 : 0);
      // Rounded up, so that the last EMI is never a few paise too small
      const up = Math.ceil(exact / c.rupees * 10 ** digits - 1e-6) / 10 ** digits; $('loanEmi').value = state.currency === 'INR' ? String(up) : up.toFixed(digits);
    }
    const emi = typedMoney('loanEmi'), run = left && emi && rate >= 0 ? runDown(left, rate, emi) : null;
    if (loanBy === 'emi') $('loanMonths').value = run ? run.n : '';
    $('loanSum').textContent = run ? `${plural(run.n, 'EMI')}${run.interest ? `, with ${money(run.interest)} of interest in all` : ', with no interest'}.` : left && emi && rate >= 0 ? `This only covers the interest. It has to be more than ${money(round2(left * rate / 1200))}.` : 'Fill in the months and the EMI is worked out for you.';
    return run;
  }
  function startLoan(l) {
    editLoan = l.id; loanBy = 'emi';
    $('loanFormTitle').textContent = `Edit ${l.name}`; $('loanSubmit').textContent = 'Save changes'; $('loanCancel').hidden = false;
    $('loanName').value = l.name; $('loanTotal').value = plain(l.total); $('loanLeft').value = plain(l.left); $('loanRate').value = l.rate || ''; $('loanEmi').value = plain(l.emi); $('loanNext').value = l.next; $('loanAcct').value = acctOf(l).id;
    sumLoan(); $('loanName').focus();
  }
  function endLoan() {
    editLoan = null; loanBy = 'months'; $('loanForm').reset(); $('loanNext').value = after({ every: 'month', day: dayOf(TODAY) }, TODAY);
    $('loanFormTitle').textContent = 'Add a loan'; $('loanSubmit').textContent = 'Add this loan'; $('loanCancel').hidden = true;
    for (const id of ['loanName', 'loanTotal', 'loanLeft', 'loanRate', 'loanEmi', 'loanNext']) fail(id, '');
    sumLoan();
  }
  function saveLoan(e) {
    e.preventDefault();
    const name = $('loanName').value.trim(), next = $('loanNext').value, old = state.loans.find((l) => l.id === editLoan);
    const amount = (id, was, zero) => old && $(id).value === plain(was) ? was : readMoney(id, { zero });
    if (!fail('loanName', name ? '' : 'Say what the loan is for.')) return;
    const total = amount('loanTotal', old?.total); if (total === null) return;
    const left = $('loanLeft').value.trim() === '' ? total : amount('loanLeft', old?.left, true); if (left === null) return;
    if (!fail('loanLeft', left > total ? 'This is more than you borrowed.' : '')) return;
    const rate = typedRate(); if (!fail('loanRate', rate >= 0 ? '' : 'Enter a rate from 0 to 100.')) return;
    const emi = amount('loanEmi', old?.emi); if (emi === null) return;
    if (!fail('loanEmi', left && !runDown(left, rate, emi) ? `This only covers the interest. Enter more than ${money(round2(left * rate / 1200))}.` : '')) return;
    if (!fail('loanNext', next >= addDays(TODAY, -366) && next <= addDays(TODAY, 800) ? '' : 'Pick the date of the next EMI.')) return;
    const loan = { name, total, left, rate, emi, next, day: old && old.next === next ? old.day : dayOf(next), acct: +$('loanAcct').value };
    if (old) Object.assign(old, loan); else state.loans.push({ id: newId(state.loans), ...loan });
    endLoan(); commit(); toast(old ? 'Changes saved' : `Added ${name}`);
  }

  /* ---------- needs and wants ---------- */
  const noteKey = (note) => note.trim().toLowerCase();
  /** Marked on this one, or on anything with the same name, or else by its category. */
  const isNeed = (e) => e.need ?? state.kinds[noteKey(e.note || '')] ?? (state.bills.some((b) => isPlan(b) && noteKey(b.name) === noteKey(e.note || '')) ? false : null) ?? (['groceries', 'bills', 'transport'].includes(e.cat) || /medicine|doctor|hospital|school|college|fees|notebook|health/i.test(`${e.note} ${subOf(e.sub)?.name || ''}`));
  let needMonth = SCULPTURE_MONTH, tilt = 0, tilting = 0, allMarks = false;
  const pointsFor = (over) => Math.round(50 * Math.max(0, 1 - Math.max(0, over) / 0.5));
  /** 50 points for keeping wants under the limit, 50 for keeping to the monthly amount. */
  function scoreOf(month) {
    const list = inMonth(month), total = sum(list), wants = sum(list.filter((e) => !isNeed(e))), share = total ? wants / total : 0;
    const pace = month === SCULPTURE_MONTH ? dayOf(TODAY) / DAY_COUNT : 1, allowed = budgetOf(month) * pace;
    const a = pointsFor(share - state.wantGoal / 100), b = pointsFor(total / allowed - 1);
    return { list, total, wants, needs: round2(total - wants), share, allowed, a, b, score: a + b };
  }
  function drawScales(at, d) {
    const svg = $('scales'), R = 172, cx = 280, cy = 62, dx = R * Math.cos(at), dy = R * Math.sin(at), node = [];
    node.push(s('ellipse', { cx, cy: 318, rx: 118, ry: 12, fill: '#D97BC2' }), s('path', { d: `M${cx - 9} 60h18l10 236h-38z`, fill: '#14274E' }), s('rect', { x: cx - 84, y: 290, width: 168, height: 24, rx: 12, fill: '#14274E' }));
    node.push(s('path', { d: `M${cx - dx} ${cy + dy}L${cx + dx} ${cy - dy}`, stroke: '#14274E', 'stroke-width': 13, 'stroke-linecap': 'round' }), s('circle', { cx, cy, r: 23, fill: '#FFC233', stroke: '#14274E', 'stroke-width': 6 }));
    for (const [side, share, color, edge, name] of [[-1, 1 - d.share, '#2459C9', '#173F96', 'Needs'], [1, d.share, '#D43822', '#A32715', 'Wants']]) {
      const x = cx + side * dx, y = cy - side * dy, base = y + 122, coins = d.total ? Math.round(share * 24) : 0;
      node.push(s('path', { d: `M${x} ${y}L${x - 78} ${base}M${x} ${y}L${x + 78} ${base}`, stroke: '#14274E', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }));
      for (let i = 0; i < coins; i++) { const px = x + (i % 3 - 1) * 45, py = base - 7 - Math.floor(i / 3) * 10.5; node.push(s('ellipse', { cx: px, cy: py + 4, rx: 21, ry: 8, fill: '#A86A12' }), s('ellipse', { cx: px, cy: py, rx: 21, ry: 8, fill: '#F7C75E' }), s('ellipse', { cx: px, cy: py, rx: 13, ry: 4.6, fill: '#EDF1F0' })); }
      node.push(s('path', { d: `M${x - 88} ${base}H${x + 88}Q${x + 70} ${base + 30} ${x + 36} ${base + 30}H${x - 36}Q${x - 70} ${base + 30} ${x - 88} ${base}z`, fill: color, stroke: edge, 'stroke-width': 0 }));
      node.push(s('text', { x, y: base + 58 }, name), s('text', { class: 'small num', x, y: base + 84 }, d.total ? `${Math.round(share * 100)}%` : ''));
    }
    svg.replaceChildren(...node);
  }
  const needChoice = (name, need, label, fn) => el('div', { class: 'nw', role: 'radiogroup', 'aria-label': label }, ...[['Need', true], ['Want', false]].map(([text, value]) => {
    const input = el('input', { type: 'radio', name, value: value ? 'need' : 'want' }); input.checked = need === value;
    input.addEventListener('change', () => fn(value)); return el('label', { class: value ? '' : 'w' }, input, el('span', { text }));
  }));
  function renderNeeds() {
    if (!MONTHS.includes(needMonth)) needMonth = SCULPTURE_MONTH;
    const d = scoreOf(needMonth), at = MONTHS.indexOf(needMonth), now = needMonth === SCULPTURE_MONTH, focus = $('markList').contains(document.activeElement) ? [document.activeElement.name, document.activeElement.value] : null;
    $('needMonth').textContent = monthLabel(needMonth); $('needBack').disabled = at <= 0; $('needNext').disabled = now;
    $('scoreNow').replaceChildren(...(d.total ? [String(d.score), el('small', { text: ' of 100' })] : ['None yet']));
    $('scoreWord').textContent = !d.total ? 'Add an expense and the scales will move.' : d.score >= 85 ? 'Very good. Money is going where it should.' : d.score >= 65 ? 'Good, with some room to do better.' : d.score >= 40 ? 'Wants or total spending are running ahead.' : 'Time to slow down on the wants.';
    const row = (a, b) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }));
    $('scoreWhy').replaceChildren(...(d.total ? [row(`Wants were ${Math.round(d.share * 100)}%, and your limit is ${state.wantGoal}%`, `${d.a} of 50`), row(`You spent ${money(d.total)}, and ${money(Math.round(d.allowed))} ${now ? 'would be right by today' : 'was the plan'}`, `${d.b} of 50`)] : []));
    $('scales').setAttribute('aria-label', d.total ? `Needs ${money(d.needs)}, wants ${money(d.wants)}` : 'Empty scales');
    const to = d.total ? Math.max(-1, Math.min(1, (0.5 - d.share) * 3)) * 0.2 : 0, from = tilt, t0 = performance.now(); cancelAnimationFrame(tilting);
    const step = (t) => { const k = calm.matches || page !== 'needs' ? 1 : Math.min(1, (t - t0) / 650), ease = 1 - (1 - k) ** 3 * Math.cos(k * 7); tilt = k === 1 ? to : from + (to - from) * ease; drawScales(tilt, d); if (k < 1) tilting = requestAnimationFrame(step); };
    step(t0);

    const groups = new Map();
    for (const e of d.list) { const name = e.note || catName(e), g = groups.get(name) || { name, note: e.note, total: 0, n: 0, items: [], e }; g.total += e.amount; g.n++; g.items.push(e); groups.set(name, g); }
    const list = [...groups.values()].sort((a, b) => b.total - a.total), shown = allMarks ? list : list.slice(0, 10);
    $('markList').replaceChildren(...(shown.length ? shown.map((g, i) => el('li', {}, el('span', {}, g.name, el('small', { text: `${money(round2(g.total))}${g.n > 1 ? `, ${g.n} times` : ''}` })),
      needChoice('mark-' + i, isNeed(g.e), g.name, (need) => {
        if (g.note) { state.kinds[noteKey(g.note)] = need; for (const e of state.expenses) if (noteKey(e.note || '') === noteKey(g.note)) delete e.need; } else for (const e of g.items) e.need = need;
        commit();
      }))) : [none('Nothing recorded this month.')]));
    $('markAll').hidden = list.length <= 10; $('markAll').textContent = allMarks ? 'Show fewer' : `Show all ${list.length}`;
    if (focus) for (const i of $('markList').querySelectorAll('input')) if (i.name === focus[0] && i.value === focus[1]) i.focus({ preventScroll: true });
    $('wantGoal').value = String(state.wantGoal);
    columns($('needChart'), MONTHS.slice(-6).map((m) => { const q = scoreOf(m); return { name: asDate(m + '-01').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), full: monthLabel(m), total: q.total, parts: [{ name: 'Needs', color: '#2459C9', total: q.needs }, { name: 'Wants', color: '#D43822', total: q.wants }].filter((p) => p.total) }; }), { label: 'Needs and wants in each month' });
  }
  /** The pills in the expense form follow the note and the category until one is picked. */
  function renderNeedPick() {
    const need = isNeed({ need: state.draft.need, cat: state.draft.cat, sub: state.draft.sub, note: $('note').value });
    for (const r of document.querySelectorAll('input[name=need]')) r.checked = (r.value === 'need') === need;
  }
  function wireExtra() {
    $('loanForm').addEventListener('submit', saveLoan); $('loanCancel').addEventListener('click', endLoan);
    $('loanForm').addEventListener('input', (e) => { if (e.target.id === 'loanMonths') loanBy = 'months'; if (e.target.id === 'loanEmi') loanBy = 'emi'; sumLoan(); });
    endLoan();
    $('needBack').addEventListener('click', () => { needMonth = MONTHS[Math.max(0, MONTHS.indexOf(needMonth) - 1)]; renderNeeds(); });
    $('needNext').addEventListener('click', () => { needMonth = MONTHS[Math.min(MONTHS.length - 1, MONTHS.indexOf(needMonth) + 1)]; renderNeeds(); });
    $('markAll').addEventListener('click', () => { allMarks = !allMarks; renderNeeds(); });
    $('wantGoal').addEventListener('change', (e) => { state.wantGoal = +e.target.value; commit(); });
    for (const r of document.querySelectorAll('input[name=need]')) r.addEventListener('change', () => { state.draft.need = r.value === 'need'; writeStore(); });
    for (const type of ['input', 'change']) $('note').closest('form').addEventListener(type, () => renderNeedPick());
    $('carryForm').addEventListener('submit', (e) => e.preventDefault());
    $('carryTo').addEventListener('change', (e) => { state.carryTo = e.target.value; state.carrySince = SCULPTURE_MONTH; commit(); toast('Changes saved'); });
    let wide = 0; new ResizeObserver(() => { const w = $('needChart').clientWidth; if (w && w !== wide) { wide = w; renderNeeds(); } }).observe($('needChart'));
  }

  /* ---------- subscriptions: bills with a plan, a trial and a way out ---------- */
  const POPULAR = ['Netflix', 'JioHotstar', 'Amazon Prime', 'YouTube Premium', 'Spotify', 'ChatGPT', 'Google One', 'iCloud+', 'Gym'];
  const TIMES = { week: 52, month: 12, quarter: 4, year: 1 }, PER = { week: 'a week', month: 'a month', quarter: 'every 3 months', year: 'a year' };
  const isPlan = (b) => b.plan === true, plansOn = () => state.bills.filter((b) => isPlan(b) && !b.stopped);
  const yearly = (b) => round2(b.amount * TIMES[b.every]);
  let editPlan = null;
  function stopPlan(b) {
    b.stopped = TODAY; if (editPlan === b.id) endPlan(); commit();
    toast(`Stopped ${b.name} here. Cancel it with them too`, 'Undo', () => { delete b.stopped; commit(); });
  }
  function restartPlan(b) {
    const was = { stopped: b.stopped, next: b.next };
    delete b.stopped; for (let n = 0; b.next < TODAY && n < 600; n++) b.next = after(b, b.next);
    commit(); toast(`${b.name} is back`, 'Undo', () => { Object.assign(b, was); commit(); });
  }
  /** Notes paid once a month, for the same price, in each of the last three full months or the ones around now. */
  function findPlans() {
    const known = new Set(state.bills.map((b) => noteKey(b.name)).concat(state.loans.map((l) => noteKey(l.name + ' EMI')), state.notPlans)), groups = new Map();
    const months = [monthAt(-2), monthAt(-1), SCULPTURE_MONTH], before = [monthAt(-3), monthAt(-2), monthAt(-1)];
    for (const e of state.expenses) if (e.note && e.date.slice(0, 7) >= before[0] && !known.has(noteKey(e.note))) { const k = noteKey(e.note); groups.set(k, [...(groups.get(k) || []), e]); }
    return [...groups.values()].filter((list) => [months, before].some((want) => want.every((m) => { const q = list.filter((e) => e.date.startsWith(m)); return q.length === 1 && Math.abs(q[0].amount - list[list.length - 1].amount) < 0.01; })))
      .map((list) => [...list].sort((a, b) => b.date.localeCompare(a.date))[0]);
  }
  function renderPlans() {
    const list = plansOn().sort((a, b) => a.next.localeCompare(b.next) || a.id - b.id), year = sum(list.map((b) => ({ amount: yearly(b) })));
    $('subMonth').textContent = money(Math.round(year / 12));
    $('subYear').textContent = list.length ? `a month for ${plural(list.length, 'subscription')}. That is ${money(Math.round(year))} a year.` : 'Nothing yet. Add the first one with the form.';
    const months = Array.from({ length: 12 }, (_, i) => monthAt(i)), last = `${months[11]}-31`, cost = new Map();
    for (const b of list) for (const d of dues(b, last)) { const m = d < TODAY ? months[0] : d.slice(0, 7), c = cost.get(m) || new Map(); c.set(b, (c.get(b) || 0) + b.amount); cost.set(m, c); }
    const shown = innerWidth < 640 ? months.slice(0, 6) : months;
    columns($('subChart'), shown.map((m) => { const parts = [...(cost.get(m) || [])].map(([b, total]) => ({ name: b.name, color: '#14274E', total })); return { name: asDate(m + '-01').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), full: monthLabel(m), total: sum(parts.map((p) => ({ amount: p.total }))), parts }; }), { label: 'What subscriptions will cost in the months to come' });

    const focus = $('passes').contains(document.activeElement) && document.activeElement.name ? [document.activeElement.name, document.activeElement.value] : null;
    $('passes').replaceChildren(...(list.length ? list.map((b, i) => {
      const save = money(yearly(b)), old = b.was?.[b.was.length - 1], up = old && b.amount > old.amount, notes = [];
      if (up) notes.push([true, `Went up from ${money(old.amount)} in ${monthYear(old.date)}.`]);
      if (b.use === 'hardly') notes.push([true, `You hardly use it. Stopping saves ${save} a year.`]);
      else if (b.every !== 'year') notes.push([false, `That is ${save} a year.`]);
      const use = el('div', { class: 'nw' }, ...[['often', 'Often'], ['some', 'Sometimes'], ['hardly', 'Hardly']].map(([value, text]) => {
        const input = el('input', { type: 'radio', name: 'use-' + b.id, value }); input.checked = b.use === value;
        input.addEventListener('change', () => { b.use = value; commit(); });
        return el('label', { class: value === 'hardly' ? 'w' : '' }, input, el('span', { text }));
      }));
      const stop = el('button', { class: 'soft-btn', type: 'button', text: 'Stop it', 'aria-label': `Stop ${b.name}` }); stop.addEventListener('click', () => stopPlan(b));
      const soon = soonPlans().includes(b), keepIt = el('button', { class: 'soft-btn', type: 'button', text: 'Keep it', 'aria-label': `Keep ${b.name}` }); keepIt.addEventListener('click', () => keepPlan(b));
      return el('li', { class: 'pass', style: `--c:${faceOf(i)}` },
        el('div', { class: 'pass-top' }, el('span', { class: 'face-coin', 'aria-hidden': 'true', text: [...b.name][0].toUpperCase() }), el('div', {}, el('h3', { text: b.name }), el('p', { text: b.trial ? `First payment ${shortDay(b.next)}` : renews(b) })),
          actions(['edit', `Edit ${b.name}`, () => startPlan(b)], ['remove', `Delete ${b.name}`, () => drop('bills', b, b.name)])),
        ...(b.trial ? [el('span', { class: 'trial num', text: b.next < TODAY ? 'The free trial is over' : `Free for ${plural(Math.round((asDate(b.next) - asDate(TODAY)) / 864e5), 'more day')}` })] : []),
        el('p', { class: 'pass-price num' }, money(b.amount), el('small', { text: ' ' + PER[b.every] })),
        ...notes.map(([warn, text]) => el('p', { class: 'pass-note num' + (warn ? ' warn' : ''), text })),
        ...(soon ? [el('p', { class: 'soon', text: b.trial ? 'The trial is almost over. Keep it or stop it?' : 'This renews soon. Keep it or stop it?' })] : []),
        el('fieldset', {}, el('legend', { text: 'How often do you use it?' }), use),
        el('div', { class: 'pass-foot' }, soon ? keepIt : payButton(b), stop));
    }) : [none('Add Netflix, a gym or a phone plan below, and see what they cost you in a year.')]));
    if (focus) for (const i of $('passes').querySelectorAll('input')) if (i.name === focus[0] && i.value === focus[1]) i.focus({ preventScroll: true });

    $('remindDays').value = String(state.remind);
    const found = findPlans();
    $('subFound').replaceChildren(...(found.length ? found.map((e) => {
      const yes = el('button', { class: 'soft-btn main', type: 'button', text: 'Add', 'aria-label': `Add ${e.note} as a subscription` }), no = el('button', { class: 'soft-btn', type: 'button', text: 'Not one', 'aria-label': `${e.note} is not a subscription` });
      yes.addEventListener('click', () => {
        const plan = { id: newId(state.bills), name: e.note, amount: e.amount, cat: e.cat, sub: e.sub, every: 'month', next: e.date, day: dayOf(e.date), acct: acctOf(e).id, plan: true };
        do plan.next = after(plan, plan.next); while (plan.next < TODAY);
        state.bills.push(plan); commit(); toast(`Added ${e.note}`, 'Undo', () => { state.bills = state.bills.filter((b) => b !== plan); commit(); });
      });
      no.addEventListener('click', () => { const k = noteKey(e.note); state.notPlans.push(k); commit(); toast(`${e.note} won’t be shown here again`, 'Undo', () => { state.notPlans = state.notPlans.filter((x) => x !== k); commit(); }); });
      return el('li', {}, el('div', {}, el('b', { text: e.note }), `${money(e.amount)}, last paid ${shortDay(e.date)}`), el('span', { class: 'chips' }, yes, no));
    }) : [none('Nothing new found.')]));
    const off = state.bills.filter((b) => isPlan(b) && b.stopped);
    $('subSaved').textContent = off.length ? `Stopping ${off.length === 1 ? 'this' : 'these'} saves you ${money(sum(off.map((b) => ({ amount: yearly(b) }))))} a year.` : 'The ones you stop will be listed here, with what you save.';
    $('subStopped').replaceChildren(...off.map((b) => {
      const back = el('button', { class: 'text-btn', type: 'button', text: 'Start again', 'aria-label': `Start ${b.name} again` }); back.addEventListener('click', () => restartPlan(b));
      return el('li', {}, el('div', {}, el('b', { text: b.name }), `${money(b.amount)} ${PER[b.every]}, stopped ${shortDay(b.stopped)}`), back);
    }));
  }
  const trialWords = () => { $('subNextLabel').textContent = $('subTrial').checked ? 'Free until' : 'Next payment'; };
  function startPlan(b) {
    editPlan = b.id; $('subFormTitle').textContent = `Edit ${b.name}`; $('subSubmit').textContent = 'Save changes'; $('subCancel').hidden = false; $('subPicksBox').hidden = true;
    $('subName').value = b.name; $('subAmount').value = plain(b.amount); $('subEvery').value = b.every; $('subNext').value = b.next; $('subAcct').value = acctOf(b).id; $('subTrial').checked = !!b.trial; trialWords();
    $('subName').focus();
  }
  function endPlan() {
    editPlan = null; $('subForm').reset(); $('subNext').value = after({ every: 'month', day: dayOf(TODAY) }, TODAY); trialWords();
    $('subFormTitle').textContent = 'Add a subscription'; $('subSubmit').textContent = 'Add this subscription'; $('subCancel').hidden = true; $('subPicksBox').hidden = false;
    for (const id of ['subName', 'subAmount', 'subNext']) fail(id, '');
  }
  function savePlan(e) {
    e.preventDefault();
    const name = $('subName').value.trim(), next = $('subNext').value, old = state.bills.find((b) => b.id === editPlan);
    if (!fail('subName', name ? '' : 'Give it a name.')) return;
    const amount = old && $('subAmount').value === plain(old.amount) ? old.amount : readMoney('subAmount'); if (amount === null) return;
    if (!fail('subNext', next >= addDays(TODAY, -366) && next <= addDays(TODAY, 800) ? '' : 'Pick the date of the next payment.')) return;
    const plan = { name, amount, every: $('subEvery').value, next, day: old && old.next === next ? old.day : dayOf(next), acct: +$('subAcct').value, plan: true, trial: $('subTrial').checked };
    if (old) { if (amount !== old.amount && plan.every === old.every) old.was = [...(old.was || []), { amount: old.amount, date: TODAY }].slice(-5); else if (plan.every !== old.every) delete old.was; Object.assign(old, plan); }
    else state.bills.push({ id: newId(state.bills), cat: 'bills', ...plan });
    endPlan(); commit(); toast(old ? 'Changes saved' : `Added ${name}`);
  }
  function wirePlans() {
    $('subForm').addEventListener('submit', savePlan); $('subCancel').addEventListener('click', endPlan); $('subTrial').addEventListener('change', trialWords);
    $('subPicks').append(...POPULAR.map((name) => { const b = el('button', { type: 'button', text: name }); b.addEventListener('click', () => { $('subName').value = name; fail('subName', ''); $('subAmount').focus(); }); return b; }));
    endPlan(); wireCards();
    $('remindDays').addEventListener('change', (e) => { state.remind = +e.target.value; commit(); toast('Changes saved'); }); $('toCalendar').addEventListener('click', saveCalendar);
    let wide = 0; new ResizeObserver(() => { const w = $('subChart').clientWidth; if (w && w !== wide) { wide = w; renderPlans(); } }).observe($('subChart'));
  }

  /* ---------- credit cards: what the interest comes to ---------- */
  const cards = () => state.accounts.filter((a) => a.kind === 'card'), owedOn = (a) => Math.max(0, round2(-balance(a)));
  const CARD_LEAST = 200; // rupees: most cards do not ask for less than about this
  const cardCost = (a, owed = owedOn(a)) => owed * a.rate / 100 * (1 + (a.tax || 0) / 100);
  const leastOf = (a, owed = owedOn(a)) => { const cost = cardCost(a, owed); return Math.min(owed + cost, Math.max(CARD_LEAST, owed * (a.min || 5) / 100 + cost)); };
  /** Months and interest to clear a card. `pay` is a fixed amount, or nothing for the minimum each time. */
  function clearCard(a, pay) {
    let owed = owedOn(a), cost = 0, n = 0;
    while (owed > 0.005 && n < 600) { const c = cardCost(a, owed), p = pay || leastOf(a, owed); if (p <= c + 1e-9) return null; cost += c; owed = Math.max(0, owed + c - p); n++; }
    return owed > 0.005 ? null : { n, cost: round2(cost) };
  }
  /** The next day the card's bill has to be paid, from its day of the month. */
  function cardDueOn(a) { const at = (n) => { const m = monthAt(n), [y, q] = m.split('-').map(Number); return `${m}-${String(Math.min(a.due, new Date(Date.UTC(y, q, 0)).getUTCDate())).padStart(2, '0')}`; }; return at(0) >= TODAY ? at(0) : at(1); }
  const cardPaid = (a) => state.transfers.some((t) => t.to === a.id && t.date > addDays(cardDueOn(a), -21));
  const forLong = (n) => n < 24 ? plural(n, 'month') : `${plural(Math.floor(n / 12), 'year')}${n % 12 ? ` ${plural(n % 12, 'month')}` : ''}`;
  function payCard(a, amount) {
    const from = state.accounts.find((x) => x.id === a.from && x !== a) || state.accounts.find((x) => x.kind !== 'card');
    if (!from) return toast('Add a bank account first, so the money has a place to come from.');
    const move = { id: newId(state.transfers), date: TODAY, amount: round2(amount), from: from.id, to: a.id };
    state.transfers.push(move); commit();
    toast(`Paid ${money(move.amount)} from ${from.name}`, 'Undo', () => { state.transfers = state.transfers.filter((t) => t !== move); commit(); });
  }
  function addCardInterest(a) {
    const amount = round2(cardCost(a)), id = newId(state.expenses);
    state.expenses.push({ id, date: TODAY, cat: 'bills', amount, note: `${a.name} interest`, acct: a.id }); commit();
    toast(`Added ${money(amount)} of interest`, 'Undo', () => { state.expenses = state.expenses.filter((e) => e.id !== id); commit(); });
  }
  function renderCards() {
    const list = cards();
    $('cardNone').hidden = list.length > 0; $('cardFields').hidden = !list.length;
    const was = $('cardPick').value; $('cardPick').replaceChildren(...list.map((a) => el('option', { value: a.id, text: a.name }))); if (list.some((a) => String(a.id) === was)) $('cardPick').value = was;
    const from = $('cardFrom').value; $('cardFrom').replaceChildren(...state.accounts.filter((a) => a.kind !== 'card').map((a) => el('option', { value: a.id, text: a.name }))); if (from) $('cardFrom').value = from;
    if ($('cardFrom').selectedIndex < 0) $('cardFrom').selectedIndex = 0;
    if ($('cardPick').value !== was) fillCard();
    $('cardList').replaceChildren(...list.map((a) => {
      const owed = owedOn(a), button = (text, main, fn, label) => { const b = el('button', { class: 'soft-btn' + (main ? ' main' : ''), type: 'button', text, 'aria-label': label || `${text}, ${a.name}` }); b.addEventListener('click', fn); return b; };
      const box = el('div', { class: 'loan card-box' }, el('div', { class: 'loan-top' }, el('div', {}, el('h3', { text: a.name }), el('p', { class: 'loan-owed num', text: owed ? money(owed) : 'Nothing owed' })), actions(['edit', `Edit the interest on ${a.name}`, () => startCard(a)])));
      if (!(a.rate > 0)) { box.append(el('p', { class: 'cell-note', text: 'Add its interest rate to see what carrying this costs.' }), el('div', { class: 'card-row' }, button('Add the rate', true, () => startCard(a), `Add the interest rate of ${a.name}`))); return box; }
      const rate = `${+a.rate.toFixed(2)}% a month, ${+(a.rate * 12).toFixed(1)}% a year${a.tax ? `, and ${a.tax}% tax on top` : ''}`;
      box.append(el('p', { class: 'cell-note num', text: `${rate}.${a.due ? ` ${cardPaid(a) ? 'Next bill due' : 'Bill due'} ${shortDay(cardDueOn(a))}.` : ''}` }));
      if (!owed) return box;
      const least = round2(leastOf(a)), slow = clearCard(a), way = (name, note, cost) => el('li', {}, el('span', {}, el('b', { text: name }), note), el('span', { text: cost }));
      box.append(el('ul', { class: 'card-ways num' }, way(`Pay all ${money(owed)}`, 'By the due date', 'No interest'),
        ...(slow ? [way('Pay only the minimum', `About ${money(least)} next, done in ${forLong(slow.n)}`, `${money(slow.cost)} interest`)] : []),
        way('Pay nothing', 'And late fees on top', `${money(round2(cardCost(a)))} a month`)),
        el('div', { class: 'card-row' }, button('Paid it all', true, () => payCard(a, owed)), button('Paid the minimum', false, () => payCard(a, Math.min(owed, least))), button('Add a month’s interest', false, () => addCardInterest(a))));
      const top = owed + cardCost(a), slide = el('input', { type: 'range', min: 1, max: 20, step: 1, value: 5, id: 'card-' + a.id }), label = el('label', { for: 'card-' + a.id }), says = el('p', { role: 'status', class: 'num' });
      const show = () => { const pay = round2(top * slide.value / 20), run = clearCard(a, pay); label.textContent = `Pay ${money(pay)} each month`; says.textContent = run ? `Clear in ${forLong(run.n)}, with ${money(run.cost)} of interest.` : 'This only covers the interest, so it never clears.'; slide.setAttribute('aria-valuetext', label.textContent); };
      slide.addEventListener('input', show); show();
      box.append(el('div', { class: 'more' }, label, slide, says), el('p', { class: 'cell-note', text: 'An estimate, if you buy nothing more on it. Banks count day by day from each purchase, so the first month can cost more.' }));
      return box;
    }));
    // Everything that carries interest, the dearest first
    const rows = [...list.filter((a) => a.rate > 0 && owedOn(a)).map((a) => ({ name: a.name, owed: owedOn(a), year: a.rate * 12, month: cardCost(a), all: clearCard(a)?.cost, how: 'on the minimum' })),
      ...state.loans.filter((l) => l.left > 0).map((l) => ({ name: l.name, owed: l.left, year: l.rate, month: l.left * l.rate / 1200, all: runDown(l.left, l.rate, l.emi)?.interest, how: 'with the EMIs' }))].sort((a, b) => b.year - a.year);
    $('owedSheet').hidden = !rows.length; const add = (k) => round2(rows.reduce((t, r) => t + (r[k] || 0), 0));
    const cells = (kind, ...x) => el('tr', {}, ...x.map((t, i) => el(i && kind === 'td' ? 'td' : 'th', { scope: kind === 'th' ? 'col' : i ? undefined : 'row', text: t })));
    $('owedTable').replaceChildren(el('thead', {}, cells('th', 'Owed on', 'Still to pay', 'Rate a year', 'Next month', 'Until it is paid')),
      el('tbody', {}, ...rows.map((r) => cells('td', r.name, money(r.owed), r.year ? `${+r.year.toFixed(1)}%` : 'None', money(round2(r.month)), r.all == null ? 'Never clears' : money(r.all))), ...(rows.length > 1 ? [cells('td', 'All together', money(add('owed')), '', money(add('month')), money(add('all')))] : [])));
    const top = rows[0]; $('owedTip').textContent = !top ? '' : top.year ? `${rows.length > 1 && top.year > rows[1].year ? `Pay extra on ${top.name} first. It has the highest rate, so each payment there saves the most. ` : ''}${rows.some((r) => r.how === 'on the minimum') ? 'Card interest includes its tax, and assumes you pay the minimum.' : ''}` : 'None of these charge interest.';
  }
  function fillCard() {
    const a = cards().find((x) => String(x.id) === $('cardPick').value); if (!a) return;
    $('cardRate').value = a.rate ? String(+a.rate.toFixed(4)) : ''; $('cardPer').value = 'month'; $('cardTax').value = a.tax ?? (state.currency === 'INR' ? 18 : ''); $('cardDue').value = a.due || ''; $('cardMin').value = a.min || '';
    if (a.from) $('cardFrom').value = a.from; if ($('cardFrom').selectedIndex < 0) $('cardFrom').selectedIndex = 0;
    for (const id of ['cardRate', 'cardTax', 'cardDue', 'cardMin']) fail(id, '');
  }
  function startCard(a) { $('cardPick').value = a.id; fillCard(); $('cardRate').focus(); }
  function saveCard(e) {
    e.preventDefault();
    const a = cards().find((x) => String(x.id) === $('cardPick').value); if (!a) return;
    const num = (id) => { const v = $(id).value.trim(); return v === '' ? 0 : /^\d+(\.\d+)?$/.test(v) ? +v : NaN; };
    const year = $('cardPer').value === 'year', rate = num('cardRate') / (year ? 12 : 1), tax = num('cardTax'), due = num('cardDue'), min = num('cardMin');
    if (!fail('cardRate', rate > 0 && rate <= 20 ? '' : year ? 'Enter a rate up to 240.' : 'Enter a rate up to 20. Yours may be the rate for a year.')) return;
    if (!fail('cardTax', tax >= 0 && tax <= 100 ? '' : 'Enter a number from 0 to 100.')) return;
    if (!fail('cardDue', due === 0 || (Number.isInteger(due) && due <= 31) ? '' : 'Enter a day from 1 to 31.')) return;
    if (!fail('cardMin', min >= 0 && min <= 100 ? '' : 'Enter a number from 0 to 100.')) return;
    Object.assign(a, { rate, tax, due: due || undefined, min: min || 5, from: +$('cardFrom').value || undefined });
    fillCard(); commit(); toast(`Saved the interest on ${a.name}`);
  }
  function wireCards() { $('cardForm').addEventListener('submit', saveCard); $('cardPick').addEventListener('change', fillCard); fillCard(); }

  /* ---------- reminders: a card on any page, and a file for the phone's calendar ---------- */
  const later = new Set();
  const soonPlans = () => state.remind ? plansOn().filter((b) => b.next <= addDays(TODAY, state.remind) && b.kept !== b.next).sort((a, b) => a.next.localeCompare(b.next) || a.id - b.id) : [];
  const soonCards = () => state.remind ? cards().filter((a) => a.due && owedOn(a) && !cardPaid(a) && cardDueOn(a) <= addDays(TODAY, state.remind)) : [];
  const renews = (b) => `${b.trial ? 'Free trial ends' : b.next < TODAY ? 'Was due to renew' : 'Renews'} ${b.next === TODAY ? 'today' : b.next === addDays(TODAY, 1) ? 'tomorrow' : shortDay(b.next)}`;
  function keepPlan(b) { const was = b.kept; b.kept = b.next; commit(); toast(`Keeping ${b.name}`, 'Undo', () => { b.kept = was; commit(); }); }
  function renderNudge() {
    const list = [...soonPlans().map((b) => ({ key: `p${b.id} ${b.next}`, b })), ...soonCards().map((a) => ({ key: `c${a.id} ${cardDueOn(a)}`, a }))].filter((x) => !later.has(x.key)), now = list[0], box = $('nudge'), had = box.contains(document.activeElement);
    box.hidden = !now; document.body.classList.toggle('has-nudge', !!now); if (!now) return;
    const { a, b } = now, more = list.length > 1 ? ` ${plural(list.length - 1, 'more reminder')} after this.` : '';
    $('nudgeTitle').textContent = b ? `Keep ${b.name}?` : `Pay your ${a.name} bill`;
    $('nudgeText').textContent = (b ? `${renews(b)}, then ${money(b.amount)} ${PER[b.every]}. ${b.use === 'hardly' ? 'You said you hardly use it.' : `Stopping saves ${money(yearly(b))} a year.`}` : `${money(owedOn(a))} is due ${shortDay(cardDueOn(a))}.${a.rate ? ` Pay all of it and there is no interest.` : ''}`) + more;
    $('nudgeYes').textContent = b ? 'Keep it' : 'Paid it all'; $('nudgeNo').textContent = b ? 'Stop it' : 'See my choices';
    $('nudgeYes').onclick = () => b ? keepPlan(b) : payCard(a, owedOn(a));
    $('nudgeNo').onclick = () => { if (b) return stopPlan(b); later.add(now.key); renderNudge(); location.hash = 'loans'; };
    $('nudgeLater').onclick = () => { later.add(now.key); renderNudge(); };
    if (had) $('nudgeYes').focus({ preventScroll: true });
  }
  const icsText = (t) => t.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, ' ');
  /** Lines in a calendar file may not be longer than 75 bytes. */
  const icsFold = (line) => { let out = '', size = 0; for (const c of line) { const n = new TextEncoder().encode(c).length; if (size + n > 74) { out += '\r\n '; size = 1; } out += c; size += n; } return out; };
  function toCalendar() {
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), days = state.remind || 3, rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jarlume//Renewals//EN', 'CALSCALE:GREGORIAN'];
    const monthly = (day, step) => `FREQ=MONTHLY${step > 1 ? `;INTERVAL=${step}` : ''};${day > 28 ? `BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join()};BYSETPOS=-1` : `BYMONTHDAY=${day}`}`;
    const event = (id, date, rule, title, note) => rows.push('BEGIN:VEVENT', `UID:${id}@jarlume.invalid`, `DTSTAMP:${stamp}`, `DTSTART:${date.replace(/-/g, '')}T100000`, 'DURATION:PT15M', `RRULE:${rule}`, `SUMMARY:${icsText(title)}`, `DESCRIPTION:${icsText(note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`, `TRIGGER:-P${days}D`, 'END:VALARM', 'END:VEVENT');
    for (const b of plansOn()) { let next = b.next; for (let n = 0; next < TODAY && n < 600; n++) next = after(b, next); event(`plan-${b.id}`, next, b.every === 'week' ? 'FREQ=WEEKLY' : b.every === 'year' ? 'FREQ=YEARLY' : monthly(b.day, b.every === 'quarter' ? 3 : 1), `${b.name} renews, ${money(b.amount)}`, b.trial ? 'The free trial ends. Keep it or cancel it?' : 'Keep it or cancel it?'); }
    for (const a of cards()) if (a.due) event(`card-${a.id}`, cardDueOn(a), monthly(a.due, 1), `${a.name} bill is due`, 'Pay all of it and there is no interest.');
    return [...rows, 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
  }
  async function saveCalendar() {
    if (!plansOn().length && !cards().some((a) => a.due)) return toast('Add a subscription first.');
    saveFile('renewals.ics', toCalendar(), 'text/calendar'); toast('Saved. Open the file to add the renewals to your calendar');
  }

  /* ---------- languages: the page is written in English, and its words are swapped as they appear ---------- */
  const LANGS = { en: 'English', hi: 'हिन्दी', de: 'Deutsch', ja: '日本語', es: 'Español', fr: 'Français' };
  const WORDS = window.SITE_WORDS, ALSO = Object.keys(WORDS.to);
  const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const YESTERDAY = { hi: 'कल', de: 'gestern', ja: '昨日', es: 'ayer', fr: 'hier' };
  let lang = 'en', heard = new Map();
  const same = new Map(), shapes = new Map(), anyShape = [];
  WORDS.keys.forEach((key, i) => {
    if (!/\{\d!?\}|\((?:s|th)\)/.test(key)) { same.set(key, i); return; }
    const holes = [], count = key.match(/\{(\d)\} (?:[a-z]+ )?[A-Za-z]+\(s\)/)?.[1], source = key.replace(/[.*+?^$|[\]\\()]/g, '\\$&').replace(/\\\(s\\\)/g, 's?').replace(/\\\(th\\\)/g, '(?:st|nd|rd|th)').replace(/\{(\d)(!?)\}/g, (_, n, strict) => { holes.push(+n); return n === count ? '([\\d,]+)' : strict ? '((?:(?!, ).)+?)' : '(.+?)'; });
    const shape = { i, holes, re: new RegExp(`^${source}$`, 's'), size: key.replace(/\{\d!?\}/g, '').length }, start = key.slice(0, 3);
    if (start.includes('{')) anyShape.push(shape); else shapes.set(start, [...(shapes.get(start) || []), shape]);
  });
  for (const list of [anyShape, ...shapes.values()]) list.sort((a, b) => b.size - a.size);
  const dateIn = (d, parts) => new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...parts }).format(d);
  /** "Fri, 1 Jan 2027", "December", "Mon" and the like. */
  function dateWords(t) {
    let m = t.match(/^(?:([A-Z][a-z]+),? )?(\d{1,2}) ([A-Z][a-z]+)(?: (\d{4}))?$/), at = (name) => EN_MONTHS.findIndex((x) => x === name || (name.length >= 3 && x.startsWith(name) && name.length <= 4));
    if (m && at(m[3]) >= 0 && (!m[1] || EN_DAYS.some((d) => d.startsWith(m[1])))) {
      const year = m[4] || (m[1] ? [0, -1, 1, -2, 2].map((n) => +TODAY.slice(0, 4) + n).find((y) => EN_DAYS[new Date(Date.UTC(y, at(m[3]), +m[2])).getUTCDay()].startsWith(m[1])) : 0) || TODAY.slice(0, 4), long = EN_MONTHS.includes(m[3]) && (m[3] !== 'May' || !m[1] || m[1].length > 3);
      return dateIn(new Date(Date.UTC(+year, at(m[3]), +m[2])), { day: 'numeric', month: long ? 'long' : 'short', ...(m[1] ? { weekday: m[1].length > 3 ? 'long' : 'short' } : {}), ...(m[4] ? { year: 'numeric' } : {}) });
    }
    m = t.match(/^([A-Z][a-z]+)(?: (\d{4}))?$/); if (!m) return null;
    if (at(m[1]) >= 0) return dateIn(new Date(Date.UTC(+(m[2] || 2026), at(m[1]), 15)), { month: EN_MONTHS.includes(m[1]) && m[1] !== 'May' ? 'long' : 'short', ...(m[2] ? { year: 'numeric' } : {}) });
    const day = m[2] ? -1 : EN_DAYS.findIndex((d) => d === m[1] || d.slice(0, 3) === m[1]);
    return day < 0 ? null : dateIn(new Date(Date.UTC(2023, 0, 1 + day)), { weekday: m[1].length > 3 ? 'long' : 'short' });
  }
  function fill(shape, m) {
    let to = WORDS.to[lang][shape.i]; const got = {}; shape.holes.forEach((n, i) => { got[n] = m[i + 1]; });
    if (to.includes('~')) { const [one, many] = to.split('~'), count = Object.values(got).find((v) => /^\d+$/.test(v)); to = count === '1' ? one : many; }
    return to.replace(/\{(\d)\}/g, (_, n) => put(got[n]));
  }
  const put = (t) => lang === 'en' ? t : say(t) ?? t;
  /** The words in the chosen language, or null where there are none for them. */
  function say(t) {
    if (heard.has(t)) return heard.get(t);
    heard.set(t, null); let out = null;
    if (same.has(t)) out = WORDS.to[lang][same.get(t)];
    if (out === null && /[A-Za-z]/.test(t)) {
      out = dateWords(t);
      // "groceries" inside a sentence is the category Groceries
      if (out === null && /^[a-z]/.test(t)) { const big = t[0].toUpperCase() + t.slice(1); if (same.has(big)) { out = WORDS.to[lang][same.get(big)]; if (lang === 'es' || lang === 'fr') out = out[0].toLowerCase() + out.slice(1); } }
      const span = out === null && t.match(/^(\S+(?: \S+)?) to (\S+(?: \S+){0,2})$/); if (span && /\d/.test(span[1]) && /\d/.test(span[2]) && !/ up$/.test(span[1])) out = `${put(span[1])}–${put(span[2])}`;
      const listed = () => { const parts = t.split(/, (?!\d{1,2} [A-Z][a-z]{2})/); if (parts.length < 2) return null; const said = parts.map(say); return said.some((x) => x !== null) ? said.map((x, i) => x ?? parts[i]).join(lang === 'ja' ? '、' : ', ') : null; };
      const near = out === null ? [...(shapes.get(t.slice(0, 3)) || []), ...anyShape] : [], first = same.has(t.split(', ')[0]);
      // Long sentence shapes, then lists of known words, then the short loose shapes
      for (const part of [near.filter((x) => x.size >= 12), null, near.filter((x) => x.size < 12)]) if (out === null && !part) out = first ? listed() : null; else if (out === null) for (const shape of part) { const m = t.match(shape.re); if (m && !m.slice(1).some((x) => /[.?!] /.test(x))) { out = fill(shape, m); break; } }
      // Several sentences, or a list with commas: each part by itself
      if (out === null || /[.?!।。] [A-Z]/.test(out)) { const parts = t.split(/(?<=[.?!]) (?=\S)/); if (parts.length > 1) { const said = parts.map(say); if (said.some((x) => x !== null)) out = said.map((x, i) => x ?? parts[i]).join(lang === 'ja' ? '' : ' '); } }
      if (out === null) { const at = t.indexOf(': '), name = at > 0 ? say(t.slice(0, at)) : null; if (name !== null) out = `${name}${lang === 'fr' ? ' : ' : lang === 'ja' ? '：' : ': '}${put(t.slice(at + 2))}`; }
      out ??= listed();
    }
    heard.set(t, out); return out;
  }
  const ATTRS = ['aria-label', 'placeholder', 'title', 'label', 'aria-valuetext', 'aria-roledescription'], wrote = new WeakMap();
  function swap1(key, holder, read, write) {
    const now = read(), all = wrote.get(holder) || {}, was = all[key];
    const src = was && was.out === now ? was.src : now, out = lang === 'en' ? src : translate(src);
    if (out !== src) { all[key] = { src, out }; wrote.set(holder, all); } else if (was) delete all[key];
    if (out !== now) write(out);
  }
  function translate(src) {
    const t = src.replace(/\s+/g, ' ').trim(); if (!t || !/[A-Za-z]/.test(t)) return src;
    const said = say(t); return said === null ? src : (/^\s/.test(src) && !/^[।。.,、]/.test(said) ? ' ' : '') + said + (/\s$/.test(src) ? ' ' : '');
  }
  const leave = (el) => !el || el.closest('script,style,textarea,noscript,[translate="no"]');
  const wordsOf = (node) => { if (!leave(node.parentElement)) swap1('text', node, () => node.data, (v) => { node.data = v; }); };
  function attrsOf(el) { if (!el.closest('[translate="no"]')) for (const a of ATTRS) if (el.hasAttribute(a)) swap1(a, el, () => el.getAttribute(a), (v) => el.setAttribute(a, v)); }
  function wordsIn(root) {
    if (root.nodeType === 3) return wordsOf(root); if (root.nodeType !== 1) return;
    attrsOf(root); const walk = document.createTreeWalker(root, 5); let n; while ((n = walk.nextNode())) n.nodeType === 3 ? wordsOf(n) : attrsOf(n);
  }
  const watch = new MutationObserver((list) => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(wordsIn); else if (m.type === 'characterData') wordsOf(m.target); else attrsOf(m.target); });
  function setLang(to) {
    const next = LANGS[to] ? to : 'en'; if (next === lang) return;
    lang = next; heard = new Map(); document.documentElement.lang = lang;
    const font = { ja: 'family=Mochiy+Pop+One&family=M+PLUS+Rounded+1c:wght@500;800' }[lang], id = 'font-' + lang;
    if (font && !$(id)) document.head.append(el('link', { id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?${font}&display=swap` }));
    // Currency names come from the browser
    if (lang !== 'en') try { const names = new Intl.DisplayNames(lang, { type: 'currency' }); for (const [code, c] of Object.entries(CURRENCIES)) { const name = names.of(code); if (name && name !== code) { heard.set(`${code}, ${c.name}`, `${code}, ${name}`); heard.set(c.name, name); } } } catch { /* English names stay */ }
    watch.disconnect(); wordsIn(document.body);
    if (lang !== 'en') watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    if (document.fonts) Promise.allSettled([document.fonts.load('700 40px "Baloo 2"', 'दिसंबर'), document.fonts.ready]).then(() => listeners.forEach((fn) => fn('lang')));
  }
  function renderLang() { setLang(state.lang); $('setLang').value = lang; }

  /* ---------- quick add: "chai 20, auto 50 yesterday" ---------- */
  const HINTS = {
    groceries: 'milk fruit vegetable veg sabzi grocery groceries bread egg eggs atta rice dal snacks biscuit doodh supermarket kirana blinkit zepto bigbasket',
    eating: 'chai tea coffee lunch dinner breakfast food restaurant cafe pizza burger biryani samosa dosa idli thali juice swiggy zomato momos ice cream meal',
    transport: 'auto cab taxi uber ola rapido metro bus train petrol diesel fuel parking toll flight rickshaw ticket bike',
    bills: 'rent recharge electricity wifi internet bill netflix spotify prime subscription gas water insurance emi maid',
    home: 'shirt tshirt shoes socks clothes dress jeans amazon flipkart myntra bag headphones phone charger furniture shopping kurta',
    other: 'gift medicine doctor haircut movie book notebook donation gym fees printouts pharmacy',
  };
  function guessCat(note) {
    const known = lang === 'en' ? -1 : WORDS.to[lang].findIndex((w) => w.toLowerCase() === note.trim().toLowerCase()); if (known >= 0) note = WORDS.keys[known];
    const text = note.toLowerCase(), words = text.split(/[^\p{L}\d-]+/u).filter(Boolean);
    const past = [...state.expenses].reverse(), same = past.find((e) => e.note.toLowerCase() === text);
    if (same) return catValue(same);
    const own = state.subs.find((x) => words.includes(x.name.toLowerCase())); if (own) return 's:' + own.id;
    for (const [cat, list] of Object.entries(HINTS)) if (words.some((w) => list.split(' ').includes(w))) return cat;
    const near = past.find((e) => e.note.toLowerCase().split(/\s+/).some((w) => w.length > 3 && words.includes(w)));
    return near ? catValue(near) : 'other';
  }
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function parseQuick(text) {
    // 1,200 and 1,20,000 are one number, not two things
    for (const w of Object.values(YESTERDAY)) text = text.replace(new RegExp(w === '昨日' ? w : `(?<![\\p{L}\\p{M}])${w}(?![\\p{L}\\p{M}])`, 'giu'), ' yesterday ');
    const joined = text.replace(/(\d),(?=\d{2,3}(?!\d))/g, '$1');
    const pieces = joined.split(/[,;\n]+/).flatMap((p) => { const and = p.split(/\s+and\s+/i); return and.length > 1 && and.every((q) => /\d/.test(q)) ? and : [p]; }).filter((p) => p.trim());
    const list = pieces.map((piece) => {
      let rest = ` ${piece} `, date = null, acct = null;
      const take = (re, fn) => { const m = rest.match(re); if (m) { const got = fn(m); if (got) { date = got; rest = rest.replace(m[0], ' '); } } };
      take(/\bday before yesterday\b/i, () => addDays(TODAY, -2)); if (!date) take(/\byesterday\b/i, () => addDays(TODAY, -1)); if (!date) take(/\btoday\b/i, () => TODAY);
      const month = `(${MON.join('|')})[a-z]*`, dated = (d, m) => { if (d < 1 || d > 31) return null; let iso = `${TODAY.slice(0, 4)}-${String(MON.indexOf(m.toLowerCase()) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (iso > TODAY) iso = `${+iso.slice(0, 4) - 1}${iso.slice(4)}`; return dayOf(iso) <= daysIn(iso.slice(0, 7)) ? iso : null; };
      if (!date) take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? ${month}\\b`, 'i'), (m) => dated(+m[1], m[2]));
      if (!date) take(new RegExp(`\\b(?:on )?${month} (\\d{1,2})(?:st|nd|rd|th)\\b`, 'i'), (m) => dated(+m[2], m[1]));
      if (!date) take(new RegExp(`\\b(?:on |last )?(${DAYS.join('|')})\\b`, 'i'), (m) => addDays(TODAY, -(((asDate(TODAY).getUTCDay() - DAYS.indexOf(m[1].toLowerCase()) + 6) % 7) + 1)));
      for (const a of state.accounts) { const at = rest.toLowerCase().search(new RegExp(`\\b(from|by|with|in|on) ${a.name.toLowerCase().replace(/[^\p{L}\d ]/gu, '.')}`, 'u')); if (at >= 0) { acct = a.id; rest = rest.slice(0, at) + ' ' + rest.slice(at).replace(/^\S+ /, '').slice(a.name.length); break; } }
      const marked = rest.match(/(?:₹|\$|€|£|\brs\.?|\binr)\s*(\d+(?:\.\d+)?)/i), found = marked ? [marked] : [...rest.matchAll(/(?<![\p{L}\d#.-])(\d+(?:\.\d+)?)(?![\d\p{L}-])/gu)], hit = found[found.length - 1];
      if (hit) rest = rest.slice(0, hit.index) + ' ' + rest.slice(hit.index + hit[0].length);
      const note = rest.replace(/[₹$€£]|\b(rs|rupees|rupee|inr|spent|paid|bought|for|on|of|at)\b\.?/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      return { note: note && note[0].toUpperCase() + note.slice(1), rupees: hit ? round2(parseAmount(hit[1])) : NaN, date, acct, cat: guessCat(note) };
    });
    const only = list.filter((x) => x.date);
    return list.map((x) => ({ ...x, date: x.date || (only.length === 1 && list.length > 1 && only[0] !== list[list.length - 1] && only[0] !== list[0] ? TODAY : only.length === 1 ? only[0].date : TODAY) }));
  }
  let quickPicks = [];
  function renderQuick() {
    const list = parseQuick($('quickText').value);
    $('quickList').replaceChildren(...list.map((x, i) => {
      const chosen = quickPicks[i] || x.cat, pick = el('select', { class: 'input', 'aria-label': `Category for ${x.note || 'this'}` }, ...catOptions());
      pick.value = chosen; pick.addEventListener('change', () => { quickPicks[i] = pick.value; renderQuick(); $('quickList').children[i].querySelector('select').focus(); });
      return el('li', {}, swatch(parseCat(chosen).cat), el('b', { text: x.note || 'No name' }), el('span', { class: 'num', text: x.rupees > 0 ? money(x.rupees) : 'How much?' }),
        el('div', {}, pick, `${x.date === TODAY ? 'Today' : shortDay(x.date)}, from ${(state.accounts.find((a) => a.id === x.acct) || state.accounts[0]).name}`));
    }));
    $('quickAdd').textContent = list.length > 1 ? `Add all ${list.length}` : 'Add'; $('quickError').textContent = '';
    return list;
  }
  function openQuick() { quickPicks = []; renderQuick(); $('quick').showModal(); $('quickText').focus(); }
  function saveQuick(e) {
    e.preventDefault();
    const list = renderQuick(), bad = list.find((x) => !(x.rupees > 0 && x.rupees <= 1e7));
    if (!list.length || bad) { $('quickError').textContent = !list.length ? 'Type something such as chai 20.' : bad.rupees > 1e7 ? `Enter an amount under ${money(1e7)}.` : `Add an amount for ${bad.note || 'each one'}.`; return $('quickText').focus(); }
    const added = list.map((x, i) => ({ id: newId(state.expenses) + i, date: x.date, ...parseCat(quickPicks[i] || x.cat), amount: x.rupees, note: x.note, acct: x.acct || state.accounts[0].id }));
    state.expenses.push(...added); state.month = added[0].date.slice(0, 7);
    $('quickText').value = ''; $('quick').close(); commit();
    toast(added.length > 1 ? `Added ${added.length} expenses` : `Added ${money(added[0].amount)}`, 'Undo', () => { state.expenses = state.expenses.filter((x) => !added.includes(x)); commit(); });
  }

  /* ---------- your own categories, and moving data in and out ---------- */
  function renderOwn() {
    $('ownCats').replaceChildren(...state.subs.map((x) => el('li', {}, swatch(x.group), el('span', {}, x.name, ' ', el('small', { text: `in ${CAT[x.group].name}` })), ...actions(['remove', `Delete ${x.name}`, () => drop('subs', x, x.name)]).children)));
  }
  function addOwn(e) {
    e.preventDefault();
    const name = $('ownName').value.trim(), taken = [...CATEGORIES, ...state.subs].some((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!fail('ownName', !name ? 'Give the category a name.' : taken ? 'There is already one with that name.' : '')) return;
    state.subs.push({ id: 'c' + newId([]), name, group: $('ownGroup').value });
    $('ownName').value = ''; commit(); toast(`Added ${name}`);
  }
  const quote = (v) => { let t = String(v); if (/^[=+@\t\r-]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = "'" + t; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const toCsv = () => [['Date', 'Amount (INR)', 'Category', 'Own category', 'Paid from', 'Note', 'Need or want'], ...[...state.expenses].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
    .map((e) => [e.date, round2(e.amount / CURRENCIES.INR.rupees), CAT[e.cat].name, subOf(e.sub)?.name || '', acctOf(e).name, e.note, isNeed(e) ? 'Need' : 'Want'])].map((r) => r.map(quote).join(',')).join('\n');
  function exportCsv() { saveFile(`expenses-${TODAY}.csv`, '\uFEFF' + toCsv(), 'text/csv'); toast('Saved your expenses'); }
  function readCsv(text) {
    const rows = [[]]; let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"') quoted = true;
      else if (c === ',' || c === '\t' || c === ';') { rows[rows.length - 1].push(cell); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows.filter((r) => r.some((c) => c.trim()));
  }
  function importCsv(text) {
    const rows = readCsv(text.replace(/^\uFEFF/, '')), head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
    const col = (...names) => head.findIndex((h) => names.some((n) => h.startsWith(n))), at = { date: col('date', 'txn date', 'transaction date'), amount: col('amount', 'debit', 'withdrawal', 'spent', 'price'), cat: col('category'), sub: col('own category'), acct: col('paid from', 'account'), note: col('note', 'description', 'details', 'narration', 'name', 'title') };
    if (at.date < 0 || at.amount < 0) return toast('That file needs a Date column and an Amount column.');
    const inRupees = head[at.amount].includes('inr'), added = []; let skipped = 0, id = newId(state.expenses);
    const seen = new Set(state.expenses.map((e) => `${e.date}|${e.amount}|${e.note}`));
    for (const r of rows) {
      const raw = (r[at.date] || '').trim(), d = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/), date = d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : raw.slice(0, 10);
      const typed = (r[at.amount] || '').replace(/[^\d.]/g, ''), amount = round2(inRupees ? parseFloat(typed) * CURRENCIES.INR.rupees : parseAmount(typed)), note = at.note < 0 ? '' : (r[at.note] || '').replace(/^'/, '').trim().slice(0, 60);
      const real = /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) && date >= '2000-01-01' && date <= TODAY;
      if (!real || !(amount > 0 && amount <= 1e7) || seen.has(`${date}|${amount}|${note}`)) { skipped++; continue; }
      const c = (r[at.cat] || '').trim().toLowerCase(), known = CATEGORIES.find((q) => q.name.toLowerCase() === c), own = state.subs.find((x) => x.name.toLowerCase() === (r[at.sub] || '').trim().toLowerCase() || x.name.toLowerCase() === c);
      added.push({ id: id++, date, amount, note, ...(own ? { cat: own.group, sub: own.id } : known ? { cat: known.id } : parseCat(guessCat(note || c))), acct: state.accounts.find((a) => a.name.toLowerCase() === (r[at.acct] || '').trim().toLowerCase())?.id || state.accounts[0].id });
    }
    state.expenses.push(...added); commit();
    toast(`Added ${plural(added.length, 'expense')}${skipped ? `, left out ${skipped}` : ''}`, added.length ? 'Undo' : '', () => { state.expenses = state.expenses.filter((x) => !added.includes(x)); commit(); });
  }

  /* ---------- talking to the server ---------- */
  let lost = false;                    // the last request found no connection
  const wasLost = (now) => { if (lost !== now) { lost = now; renderOffline(); } };
  /** The strip that says there is no connection. Everything goes on working from the copy on this device. */
  function renderOffline() {
    const off = lost || navigator.onLine === false, bar = $('offline'); bar.hidden = !off; if (!off) return;
    bar.textContent = !me ? 'Offline. Jarlume still works here.' : me.keep ? 'Offline. Changes are kept here and saved later.' : 'Offline. Keep this page open to save your changes later.';
  }
  function workOffline() {
    addEventListener('offline', renderOffline); addEventListener('online', () => { if (!me) lost = false; renderOffline(); }); renderOffline();
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => { /* it then needs a connection to open, as before */ });
    // The first visit loads its fonts before sw.js is there. Asking for them again lets it keep them.
    if (!navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => document.fonts.ready.then(() => {
      const used = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href).concat(performance.getEntriesByType('resource').map((x) => x.name));
      for (const u of new Set(used)) if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)) fetch(u, { credentials: 'omit' }).catch(() => { /* the next visit keeps them */ });
    }), { once: true });
  }
  /** One request. Gives the reply, null for an empty one, or throws { status, message, fields }; status 0 is no connection. */
  async function api(path, { method = 'GET', body, file = false, keepalive = false } = {}) {
    const from = me, headers = { 'X-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone || '' };
    if (from?.token) headers.Authorization = 'Bearer ' + from.token;
    if (body) headers['Content-Type'] = 'application/json';
    let reply;
    try { reply = await fetch(path, { method, headers, body: body && JSON.stringify(body), keepalive, cache: 'no-store' }); }
    catch { wasLost(true); throw { status: 0, message: 'There is no connection to Jarlume right now. Try again in a moment.' }; }
    wasLost(false);
    if (reply.ok) return file ? reply.blob() : reply.status === 204 || reply.status === 202 ? null : reply.json();
    const error = await reply.json().catch(() => ({}));
    if (reply.status === 401 && from?.token && !path.startsWith('/api/auth/')) ranOut(from, reply.headers.get('X-Signed-Out') === 'everywhere');
    throw { status: reply.status, message: error.message || 'Something went wrong. Please try again.', fields: error.fieldErrors || error.fields };
  }

  /* ---------- keeping everything on the server ---------- */
  const KEEP = ['graph', 'warn', 'loans', 'carried', 'kinds', 'wantGoal', 'carryTo', 'carrySince', 'notPlans', 'remind', 'lang', 'budget', 'currency', 'pin', 'name', 'calm', 'shares', 'goals', 'accounts', 'income', 'transfers', 'bills', 'people', 'shared', 'settled', 'subs'];
  /*  base     what the server had when this browser last heard from it
      sent     a save whose reply never came, with its mark: the server may or may not have it
      dirty    there is something here the server does not have yet
      aside    expenses this page cannot show yet (dated tomorrow on a phone further east), kept safe  */
  const sync = { base: copy?.base || null, sent: copy?.sent || null, dirty: !!copy?.dirty, aside: copy?.aside || [], heard: false, failed: false, quiet: true, now: null, timer: 0, wait: 0 };

  /** The same thing always gives the same text: keys in order, empty ones left out. */
  const tidy = (v) => Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, tidy(x)])) : v;
  const asText = (v) => JSON.stringify(tidy(v));
  function byMonth(expenses) {
    const months = {};
    for (const e of [...expenses].sort((a, b) => a.id - b.id)) (months[e.date.slice(0, 7)] ||= []).push(e);
    return Object.fromEntries(Object.entries(months).map(([m, list]) => [m, asText(list)]));
  }
  const whatIsHere = () => ({ book: asText(Object.fromEntries(KEEP.map((k) => [k, state[k]]))), months: byMonth([...state.expenses, ...sync.aside]) });
  /** Before the server has said anything: whatever is typed from here on is a change. */
  const justOpened = () => { useRates(); return { version: -1, ...whatIsHere() }; };
  const sameAs = (a, b) => a.book === b.book && [...new Set([...Object.keys(a.months), ...Object.keys(b.months)])].every((m) => a.months[m] === b.months[m]);
  function keepCopy() { if (me && sync.base) store(me.keep, copyKey(), { state, base: sync.base, sent: sync.sent, dirty: sync.dirty, aside: sync.aside }); }

  /** Called after every change. */
  function touched() {
    if (!me || sync.quiet) return;
    sync.dirty = true; keepCopy();
    clearTimeout(sync.timer); sync.timer = setTimeout(saveNow, 900);
  }
  /** Saves what is not saved yet. True once the server has everything. */
  async function saveNow(opts) {
    while (sync.now) await sync.now;
    if (!me?.token) return false;
    if (sync.heard && !sync.dirty) return true;
    clearTimeout(sync.timer);
    const from = me, late = lost && sync.dirty; let error = null;
    sync.now = send(from, opts).catch((e) => { error = e; });
    await sync.now; sync.now = null;
    if (someoneElse(from)) return false;
    sync.failed = !!error; keepCopy(); renderSaved();
    if (error && (error.status === 0 || error.status === 429 || error.status >= 500)) { sync.wait = Math.min(60000, (sync.wait || 3000) * 2); sync.timer = setTimeout(saveNow, sync.wait); }
    else sync.wait = 0;
    if (error && !(error.status >= 0)) console.error(error);
    if (late && !error) toast('You are back online. Everything is saved to your account.');
    return !error;
  }
  async function send(from, { keepalive = false } = {}) {
    for (let tries = 0; tries < 6; tries++) {
      if (!sync.heard) await hear(from);
      if (someoneElse(from)) return;
      const here = whatIsHere(), { base } = sync, months = {};
      for (const m of new Set([...Object.keys(here.months), ...Object.keys(base.months)])) if (here.months[m] !== base.months[m]) months[m] = JSON.parse(here.months[m] || '[]');
      const book = here.book !== base.book || base.version === 0;
      sync.dirty = false;
      if (!book && !Object.keys(months).length) return;
      const mark = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sync.sent = { mark, ...here }; keepCopy();
      try {
        const body = { base: base.version, mark, months, ...(book ? { book: JSON.parse(here.book) } : {}) };
        const reply = await api('/api/data', { method: 'PUT', body, keepalive: keepalive && JSON.stringify(body).length < 50000 });
        if (someoneElse(from)) return;
        sync.base = { version: reply.version, ...here }; sync.sent = null;
        if (!sync.dirty) return;
      } catch (error) {
        if (someoneElse(from)) return;
        sync.dirty = true;
        if (error.status !== 409) { if (error.status >= 400) sync.sent = null; throw error; }
        sync.heard = false;
      }
    }
    throw { status: 409, message: '' };
  }
  /** The same, when there is nothing to save. */
  async function listen() {
    if (sync.dirty || sync.now) return void saveNow();
    sync.now = hear(me).catch(() => {}); await sync.now; sync.now = null;
  }
  /** Asks for anything newer than what this browser knows, and brings it in. */
  async function hear(from) {
    const got = await api('/api/data?have=' + sync.base.version);
    if (someoneElse(from)) return;
    if (got && got.version >= sync.base.version) bringIn(got);
    sync.heard = true; sync.failed = false; renderSaved();
  }
  function bringIn(got) {
    const theirs = { version: got.version, book: got.book ? asText(got.book) : '', months: byMonth(got.expenses) };
    // The save whose reply was lost did arrive: that is what both sides had in common
    const base = sync.sent && got.mark === sync.sent.mark ? sync.sent : sync.base, here = whatIsHere();
    sync.sent = null;
    const all = (x) => ({ book: x.book ? JSON.parse(x.book) : null, expenses: Object.values(x.months).flatMap((m) => JSON.parse(m)) });
    const next = !theirs.book || sameAs(here, theirs) ? all(here) : sameAs(here, base) ? all(theirs) : merge(all(base), all(here), all(theirs));
    sync.base = theirs;
    const was = state; state = restore({ ...state, ...next.book, expenses: next.expenses });
    const shown = new Set(state.expenses.map((e) => e.id)); sync.aside = next.expenses.filter((e) => !shown.has(e.id));
    sync.quiet = true; commit(); sync.quiet = false;
    if (was.draft.editing != null && !shown.has(was.draft.editing)) { state.draft = freshDraft(); renderForm(); }
    sync.dirty = !sameAs(whatIsHere(), theirs); keepCopy();
  }

  /* When two devices changed things at the same time, both changes are kept. base is what they
     started from. For the same thing changed on both, this device wins, except that money put
     into one jar, or paid off one loan, on both adds up. */
  function merge(base, mine, theirs) {
    const same = (a, b) => asText(a ?? null) === asText(b ?? null), pick = (b, m, t) => same(m, b) ? t : m;
    const old = base.book || {}, a = mine.book, b = theirs.book, out = {};
    // Both moved the same month's leftovers over: once is enough
    const had = new Set((old.carried || []).map((c) => c.id));
    a.carried = a.carried.filter((c) => {
      if (had.has(c.id) || !b.carried.some((x) => !had.has(x.id) && x.id !== c.id && x.from === c.from && x.to === c.to)) return true;
      const jar = c.to.startsWith('jar:') && a.goals.find((g) => g.id === +c.to.slice(4)); if (jar) jar.saved = round2(jar.saved - c.amount);
      return false;
    });
    const item = (o, m, t) => {
      if (!o || same(m, o)) return t; if (same(t, o)) return m;
      const one = {};
      for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
        const adds = (k === 'saved' || k === 'left') && !same(m[k], o[k]) && !same(t[k], o[k]);
        one[k] = adds ? Math.max(0, round2(m[k] + t[k] - o[k])) : pick(o[k], m[k], t[k]);
      }
      return one;
    };
    const list = (o = [], m = [], t = []) => {
      const by = (l) => new Map(l.map((x) => [x.id, x])), O = by(o), M = by(m), T = by(t), all = [];
      for (const x of t) { const m1 = M.get(x.id), o1 = O.get(x.id); if (m1) all.push(item(o1, m1, x)); else if (!o1 || !same(x, o1)) all.push(x); }
      for (const x of m) if (!T.has(x.id) && (!O.has(x.id) || !same(x, O.get(x.id)))) all.push(x);
      return all;
    };
    for (const k of KEEP) out[k] = Array.isArray(b[k]) && k !== 'notPlans' ? list(old[k], a[k], b[k]) : pick(old[k], a[k], b[k]);
    // The rate belongs to its currency
    const money = same(a.currency, old.currency) ? b : a; out.currency = money.currency; out.pin = money.pin;
    out.kinds = {}; for (const k of new Set([...Object.keys(a.kinds), ...Object.keys(b.kinds)])) { const v = pick(old.kinds?.[k], a.kinds[k], b.kinds[k]); if (v != null) out.kinds[k] = v; }
    out.notPlans = [...new Set([...a.notPlans, ...b.notPlans])].filter((x) => !(old.notPlans || []).includes(x) || (a.notPlans.includes(x) && b.notPlans.includes(x)));
    return { book: out, expenses: list(base.expenses, mine.expenses, theirs.expenses) };
  }

  /* ---------- signing in and out ---------- */
  const someoneElse = (from) => me?.user.id !== from.user.id;
  const signedIn = () => !!me?.token;
  function remember(next) { me = next; forget(!me.keep, ACCOUNT); store(me.keep, ACCOUNT, me); }
  /** What a visitor typed in themselves, without the sample around it. Their own things have long numbers. */
  function visitorsOwn() {
    const own = (list) => list.filter((x) => x.id > 1e12), next = emptyState(state);
    for (const k of ['expenses', 'income', 'transfers', 'bills', 'shared', 'settled', 'loans', 'goals', 'people']) next[k] = own(state[k]);
    next.subs = state.subs.filter((s) => +s.id.slice(1) > 1e12 || next.expenses.concat(next.bills).some((e) => e.sub === s.id));
    const met = new Set(next.shared.flatMap((x) => [x.paid, ...x.with]).concat(next.settled.map((x) => x.person)));
    next.people = state.people.filter((p) => p.id > 1e12 || met.has(p.id));
    const paid = new Set([...next.expenses, ...next.income, ...next.bills, ...next.loans].map((x) => x.acct).concat(next.transfers.flatMap((x) => [x.from, x.to])));
    next.accounts = state.accounts.filter((a) => a.id > 1e12 || a.id < 3 || paid.has(a.id)).map((a) => a.id > 1e12 ? a : { id: a.id, name: a.name, kind: a.kind, start: 0 });
    return next;
  }
  /** Opens an account on this device. */
  async function enter({ token, user }, keep, isNew) {
    const again = me?.user.id === user.id;                          // only the sign-in had run out
    clearTimeout(sync.timer); hideToast();
    let next = isNew ? visitorsOwn() : null; const came = next?.expenses.length;
    if (!again && me && !sync.dirty) forget(me.keep, copyKey());
    remember({ token, user, keep });
    if (!again) {
      const kept = stored(keep, copyKey());
      Object.assign(sync, { base: kept?.base || null, sent: kept?.sent || null, dirty: !!next || !!kept?.dirty, aside: kept?.aside || [] });
      if (next) { next.name = user.fullName.trim().split(/\s+/)[0].slice(0, 30); forget(true, STORE_KEY); }
      state = restore(next || kept?.state || emptyState(state));
      sync.base ||= justOpened();
    }
    Object.assign(sync, { heard: false, failed: false, quiet: true, wait: 0 });
    await hear(me).catch(() => { sync.failed = true; });
    if (sync.failed) commit();
    sync.quiet = false; saveNow();
    renderAccount(); renderTake();
    toast(!isNew ? `Welcome back, ${state.name || user.fullName}` : came ? `Your account is ready. ${came === 1 ? 'The expense you typed' : `The ${came} expenses you typed`} came along.` : 'Your account is ready. Add your first expense.');
  }
  /** The server no longer accepts this sign-in. What is not saved yet waits here for the same person. */
  function ranOut(from, everywhere) {
    if (someoneElse(from) || me.token !== from.token) return;
    if (everywhere) return signOut(); // asked for on another device, maybe because this one is lost: nothing stays here
    remember({ ...me, token: null }); mode = 'in'; keepCopy(); renderAccount(); renderTake();
    toast('Please sign in again to keep saving.', 'Sign in', () => show('account'));
  }
  /** Leaves nothing of this person in the browser, then starts afresh so nothing stays in the forms either. */
  function signOut() {
    const was = { ...emptyState(), lang: state.lang };
    clearTimeout(sync.timer); sync.quiet = true;
    forget(me.keep, copyKey()); forget(true, ACCOUNT); forget(false, ACCOUNT); me = null;
    if (!stored(true, STORE_KEY)) store(true, STORE_KEY, { ...freshState(), lang: was.lang });
    history.replaceState(null, '', '/'); location.reload();
  }

  /* ---------- the account page ---------- */
  // A sign-up that waits for the code from the email. Kept until the browser closes, because a phone may
  // reload this page while the person looks at their mail. The password is not in it.
  const SIGNUP = 'jarlume-signup';
  let signup = stored(false, SIGNUP); if (me || !(signup?.until > Date.now())) signup = null;
  let mode = me ? 'in' : signup ? 'code' : 'new', resetToken = '';
  const MODES = {
    new: { title: 'Open your account', text: '', go: 'Create account', rows: ['Name', 'Email', 'Pass', 'Keep', 'Remind'] },
    code: { title: 'Check your email', text: 'This shows that the email is really yours.', go: 'Finish', rows: ['Code'] },
    in: { title: 'Welcome back', text: 'Sign in and carry on where you stopped.', go: 'Sign in', rows: ['Email', 'Pass', 'Keep'] },
    forgot: { title: 'Forgot your password?', text: 'Type your email and we send you a link to choose a new one.', go: 'Send me the link', rows: ['Email'] },
    reset: { title: 'Choose a new password', text: 'After this, sign in with it on every device.', go: 'Save the password', rows: ['Pass'] },
  };
  /** The server emailed a code; the account is made once it is typed. */
  function waitForCode(id, email, keep, said) {
    signup = { id, email, keep, until: Date.now() + 86400000 }; store(false, SIGNUP, signup); $('accCode').value = '';
    setMode('code', said); $('accCode').focus();
  }
  function setMode(to, said = '') {
    if (to !== 'code') { signup = null; forget(false, SIGNUP); }
    mode = to; $('accSaid').textContent = said; $('accSaid').hidden = !said;
    for (const id of ['accName', 'accEmail', 'accPass', 'accCode']) { $(id + 'Error').textContent = ''; $(id).setAttribute('aria-invalid', 'false'); }
    $('accError').textContent = ''; $('accPass').value = ''; showPass(false); renderAccount();
  }
  function showPass(on) { $('accPass').type = on ? 'text' : 'password'; $('accShow').textContent = on ? 'Hide' : 'Show'; $('accShow').setAttribute('aria-pressed', String(on)); }
  function renderAccount() {
    const on = signedIn() && mode !== 'reset', way = MODES[mode], btn = $('meBtn');
    btn.classList.toggle('mine', on); $('meText').textContent = on ? (state.name || me.user.fullName).trim()[0].toUpperCase() : 'Sign in'; $('meText').translate = !on; $('meIcon').style.display = on ? 'none' : '';
    btn.setAttribute('aria-label', on ? 'Your account' : 'Sign in'); $('menuMe').textContent = on ? 'Your account' : 'Sign in';
    $('billMailRow').hidden = !on; $('billMail').checked = on && me.user.reminderEmails;
    $('accOut').hidden = on; $('accIn').hidden = !on;
    if (on) {
      $('accHello').textContent = `Hello, ${state.name || me.user.fullName}`; $('accMail').textContent = $('passUser').value = me.user.email;
      $('sumMail').checked = me.user.summaryEmails; $('remMail').checked = me.user.reminderEmails;
      const own = me.user.hasPassword !== false; $('passForm').hidden = !own; $('passNone').hidden = own;
      $('gonePassLabel').textContent = own ? 'Type your password to confirm' : 'Type your email to confirm'; $('gonePass').type = own ? 'password' : 'email'; $('gonePass').autocomplete = own ? 'current-password' : 'off';
      renderSaved(); return;
    }
    $('accTitle').textContent = way.title; $('accText').textContent = invited() && (mode === 'new' || mode === 'in') ? 'You are invited to a shared budget. Create an account or sign in, and you can join it.' : me && mode === 'in' ? 'You have been signed out for safety. Sign in again to go on.' : way.text; $('accGo').textContent = way.go;
    for (const row of ['Name', 'Email', 'Pass', 'Code', 'Keep', 'Remind']) $(`acc${row}Row`).hidden = !way.rows.includes(row);
    $('accTabs').hidden = mode !== 'new' && mode !== 'in';
    for (const b of $('accTabs').children) b.setAttribute('aria-pressed', String(b.value === mode));
    $('accPass').autocomplete = mode === 'in' ? 'current-password' : 'new-password'; $('accPassHelp').hidden = mode === 'in'; $('accPassLabel').textContent = mode === 'reset' ? 'New password' : 'Password';
    $('accGoogleRow').hidden = !googlePage || (mode !== 'new' && mode !== 'in') || !!googleLink;
    $('accForgot').hidden = mode !== 'in'; $('accBack').hidden = mode !== 'forgot' && mode !== 'reset'; $('accAgain').hidden = $('accOther').hidden = mode !== 'code'; $('accDrop').hidden = !me || mode !== 'in';
    if (mode === 'code' && !$('accSaid').textContent) { $('accSaid').textContent = codeSent(signup.email); $('accSaid').hidden = false; }
    if (me && !$('accEmail').value) $('accEmail').value = me.user.email;
  }
  const codeSent = (email) => `We sent a 6-digit code to ${email}. Type it here to finish. It works for 30 minutes. Look in the spam folder too.`;
  const PASS_HELP = 'Use 8 to 72 characters, with a letter and a number.';
  const goodPass = (p) => /^(?=.*\p{L})(?=.*\d).{8,72}$/su.test(p) && new TextEncoder().encode(p).length <= 72;
  const goodEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  /** Runs a request with the button held down, so that it cannot be sent twice. */
  async function busy(button, work) {
    if (button.getAttribute('aria-disabled') === 'true') return;
    button.setAttribute('aria-disabled', 'true'); button.classList.add('busy');
    // A free server that has been asleep takes up to a minute to wake
    const slow = setTimeout(() => toast('The server is waking up. This can take a minute.'), 5000);
    try { return await work(); } finally { clearTimeout(slow); button.removeAttribute('aria-disabled'); button.classList.remove('busy'); }
  }
  async function submitAccount(e) {
    e.preventDefault();
    const rows = MODES[mode].rows, name = $('accName').value.trim(), email = $('accEmail').value.trim(), password = $('accPass').value, keep = $('accKeep').checked, now = mode;
    $('accError').textContent = '';
    if (rows.includes('Name') && !fail('accName', name ? '' : 'What should we call you?')) return;
    if (rows.includes('Email') && !fail('accEmail', goodEmail(email) ? '' : 'Enter your email, such as name@example.com.')) return;
    if (rows.includes('Pass') && !fail('accPass', now === 'in' ? (password ? '' : 'Enter your password.') : goodPass(password) ? '' : PASS_HELP)) return;
    const code = $('accCode').value.replace(/\D/g, '');
    if (rows.includes('Code') && !fail('accCode', code.length === 6 ? '' : 'Type the 6 digits from the email.')) return;
    await busy($('accGo'), async () => {
      try {
        if (now === 'code') {
          const from = signup, auth = await api('/api/auth/register/confirm', { method: 'POST', body: { signup: from.id, code } });
          forget(false, SIGNUP); await arrive(auth, from.keep, true); setMode('in'); return;
        }
        if (now === 'new') {
          const { signup: id } = await api('/api/auth/register', { method: 'POST', body: { fullName: name, email, password, lang: state.lang, remember: keep, reminderEmails: $('accRemind').checked } });
          return waitForCode(id, email, keep, codeSent(email));
        }
        if (now === 'forgot') {
          await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
          return setMode('in', 'If there is an account with that email, a link is on its way. It works for 30 minutes. Look in the spam folder too.');
        }
        if (now === 'reset') {
          await api('/api/auth/reset-password', { method: 'POST', body: { token: resetToken, password } });
          resetToken = ''; if (me) remember({ ...me, token: null }); return setMode('in', 'Your new password is saved. Sign in with it now.');
        }
        const auth = await api('/api/auth/login', { method: 'POST', body: { email, password, remember: keep, ...(googleLink ? { google: googleLink } : {}) } });
        googleLink = null; await arrive(auth, keep, false);
      } catch (error) {
        if (!(error?.status >= 0)) { console.error(error); error = { message: 'Something went wrong. Please try again.' }; }
        const f = error.fields || {};
        if (f.email && rows.includes('Email')) fail('accEmail', 'Enter your email, such as name@example.com.'); else if (f.password) fail('accPass', PASS_HELP);
        else if (/leaked/.test(error.message) && rows.includes('Pass')) fail('accPass', error.message);
        else if (now === 'code' && error.status === 400) fail('accCode', error.message);
        else if (error.status === 409 && rows.includes('Email')) fail('accEmail', error.message); else $('accError').textContent = error.message;
      }
    });
  }
  async function arrive(auth, keep, isNew) {
    const other = me && me.user.id !== auth.user.id;
    await enter(auth, keep, isNew); $('accPass').value = '';
    if (other) { history.replaceState(null, '', invited() ? '/#shared' : '/#overview'); await saveNow(); return location.reload(); }
    await show(invited() ? 'shared' : 'overview');
  }

  /* ---------- signing in with Google ---------- */
  // The person goes to Google's own page and comes back to /google with a code that works once.
  // Our server swaps it for their name and email, so no script of Google's runs here.
  const GOOGLE = 'jarlume-google';
  let googlePage = null, googleLink = null, fromGoogle = null;     // Google's address with our key in it; a proof that waits for the password of an older account; what Google sent back
  const web64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const randomText = () => web64(crypto.getRandomValues(new Uint8Array(32)));
  async function askGoogle() {
    const got = await api('/api/auth/google').catch(() => null); googlePage = got?.page || null; renderAccount();
  }
  async function goToGoogle() {
    const state_ = randomText(), verifier = randomText(), challenge = web64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    store(false, GOOGLE, { state: state_, verifier, keep: $('accKeep').checked, remind: mode === 'new' && $('accRemind').checked });
    location.assign(`${googlePage}&${new URLSearchParams({ state: state_, code_challenge: challenge, code_challenge_method: 'S256' })}`);
  }
  async function backFromGoogle(q) {
    const asked = stored(false, GOOGLE); forget(false, GOOGLE); setMode('in');
    if (q.get('error') === 'access_denied') return void ($('accError').textContent = 'You did not finish signing in with Google. Try again when you like.');
    if (!asked || !q.get('code') || q.get('state') !== asked.state) return void ($('accError').textContent = 'Signing in with Google did not work. Please try again.');
    $('accKeep').checked = asked.keep;
    await busy($('accGoogle'), async () => {
      try {
        const got = await api('/api/auth/google', { method: 'POST', body: { code: q.get('code'), verifier: asked.verifier, lang: state.lang, remember: asked.keep, reminderEmails: asked.remind } });
        if (got.link) {
          googleLink = got.link; setMode('in', 'You already have an account with this email. Type its password once, and after that Google signs you in too.');
          $('accEmail').value = got.email; $('accPass').focus(); return;
        }
        await arrive({ token: got.token, user: got.user }, asked.keep, got.created);
      } catch (error) {
        if (!(error?.status >= 0)) { console.error(error); error = { message: 'Something went wrong. Please try again.' }; }
        $('accError').textContent = error.message;
      }
    });
  }
  function renderSaved() {
    const place = me ? (sync.failed || !me.token ? 'The last change is not saved to your account yet. It waits in this browser and is sent as soon as possible.' : 'Saved to your account, and only you can see it. Your settings are kept either way.') : 'It stays in this browser. Create an account to have it on every device. Your settings are kept either way.';
    $('savedWhere').textContent = place;
    if (me) $('accSync').textContent = sync.failed ? 'Not everything is saved yet. It waits here and is sent as soon as possible.' : 'Everything is saved.';
  }
  function saveFile(name, data, type) {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---------- a month to download or share ---------- */
  function renderTake() {
    const on = signedIn(), months = [...new Set([SCULPTURE_MONTH, ...state.expenses.map((e) => e.date.slice(0, 7))])].sort().reverse();
    $('takeText').textContent = on ? `From the first day to the last, as a PDF to keep or to send.${me.user.summaryEmails ? ' It also comes by email on the last evening of every month.' : ''}` : 'With an account you can download any month as a PDF or share it, and it comes by email on the last evening of every month.';
    $('takeRow').hidden = !on; $('takeJoin').hidden = on;
    $('setShareText').textContent = on ? 'Send anyone a link to one month’s totals. They never see your expenses, notes or accounts, and you can remove the link at any time.' : 'With an account you can share a month’s totals with anyone you choose.';
    $('setShareRow').hidden = !on; $('setShareJoin').hidden = on;
    for (const [id, was] of [['takeMonth', $('takeMonth').value], ['setShareMonth', $('setShareMonth').value]]) {
      $(id).replaceChildren(...months.map((m) => el('option', { value: m, text: monthLabel(m) }))); $(id).value = months.includes(was) ? was : SCULPTURE_MONTH;
    }
  }
  /** The PDF of the chosen month, made from everything up to this moment. */
  async function monthPdf(month) {
    if (!await saveNow()) throw { status: 0, message: 'There is no connection to Jarlume right now. Try again in a moment.' };
    return new File([await api(`/api/summary/${month}.pdf`, { file: true })], `Jarlume-${month}.pdf`, { type: 'application/pdf' });
  }
  const downloadMonth = () => busy($('takePdf'), async () => {
    try { const month = $('takeMonth').value, file = await monthPdf(month); saveFile(file.name, file); toast(`Downloaded ${monthLabel(month)}`); } catch (error) { toast(error.message || 'Something went wrong. Please try again.'); }
  });
  let links = [], shareMonth = SCULPTURE_MONTH;
  /** Opened from the Summary page and from Settings, each with its own month. */
  function openShare(month) {
    shareMonth = month; $('shareTitle').textContent = monthLabel(month); $('shareDone').hidden = true; $('shareError').textContent = '';
    let files = false; try { files = navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch { /* not on this browser */ }
    $('shareFile').hidden = !files; $('shareSend').hidden = !navigator.share;
    $('share').showModal();
    renderLinks(); api('/api/shares').then((got) => { links = got; renderLinks(); }).catch(() => {});
  }
  function renderLinks() {
    $('shareOld').hidden = !links.length;
    $('shareList').replaceChildren(...links.map((x) => {
      const off = el('button', { class: 'text-btn', type: 'button', text: 'Remove', 'aria-label': `Remove the link for ${monthLabel(x.month)}` });
      off.addEventListener('click', () => busy(off, async () => {
        try { await api('/api/shares/' + x.id, { method: 'DELETE' }); } catch (error) { if (error.status !== 404) { $('shareError').textContent = error.message; return; } }
        links = links.filter((l) => l !== x); if ($('shareUrl').value === x.url) $('shareDone').hidden = true; renderLinks(); $('shareClose').focus();
      }));
      return el('li', {}, el('span', {}, el('b', { text: monthLabel(x.month) }), x.showAmounts ? 'With amounts' : 'Only percentages'), el('a', { class: 'text-btn', href: x.url, target: '_blank', rel: 'noopener', text: 'Open' }), off);
    }));
  }
  function showLink(x) {
    const words = put(`My ${monthLabel(x.month)} in Jarlume`), url = encodeURIComponent(x.url), t = encodeURIComponent(words);
    $('shareUrl').value = x.url; $('shareDone').hidden = false;
    $('toWhatsApp').href = `https://wa.me/?text=${t}%20${url}`; $('toTelegram').href = `https://t.me/share/url?url=${url}&text=${t}`; $('toX').href = `https://twitter.com/intent/tweet?text=${t}&url=${url}`; $('toMail').href = `mailto:?subject=${t}&body=${url}`;
    $('shareSend').onclick = () => navigator.share({ title: words, url: x.url }).catch(() => {});
  }
  const makeLink = () => busy($('shareMake'), async () => {
    $('shareError').textContent = '';
    try {
      if (!await saveNow()) throw { message: 'There is no connection to Jarlume right now. Try again in a moment.' };
      const x = await api('/api/shares', { method: 'POST', body: { month: shareMonth, showName: $('shareName').checked, showAmounts: $('shareAmounts').checked } });
      links = [x, ...links.filter((l) => l.id !== x.id)]; showLink(x); renderLinks(); $('shareCopy').focus();
    } catch (error) { $('shareError').textContent = error.message || 'Something went wrong. Please try again.'; }
  });
  const sendPdf = () => busy($('shareFile'), async () => {
    $('shareError').textContent = '';
    try {
      const file = await monthPdf(shareMonth);
      try { await navigator.share({ files: [file], title: put(monthLabel(shareMonth)) }); } catch (error) { if (error?.name !== 'AbortError') { saveFile(file.name, file); toast('Downloaded instead. You can attach it anywhere.'); } }
    } catch (error) { $('shareError').textContent = error.message || 'Something went wrong. Please try again.'; }
  });

  function wireAccount() {
    $('accTabs').addEventListener('click', (e) => { if (e.target.value) setMode(e.target.value); });
    $('accForm').addEventListener('submit', submitAccount);
    $('accShow').addEventListener('click', () => showPass($('accPass').type === 'password'));
    $('accForgot').addEventListener('click', () => { setMode('forgot'); $('accEmail').focus(); }); $('accBack').addEventListener('click', () => setMode('in'));
    $('accOther').addEventListener('click', () => { $('accEmail').value = signup.email; setMode('new'); $('accEmail').focus(); });
    $('accAgain').addEventListener('click', () => busy($('accAgain'), async () => {
      const from = signup; $('accError').textContent = '';
      try { const { signup: id } = await api('/api/auth/register/new-code', { method: 'POST', body: { signup: from.id } }); waitForCode(id, from.email, from.keep, `We sent a new code to ${from.email}. It works for 30 minutes. Look in the spam folder too.`); }
      catch (error) { $('accError').textContent = error.message; }
    }));
    $('accDrop').addEventListener('click', signOut);
    $('accGoogle').addEventListener('click', () => busy($('accGoogle'), goToGoogle));
    $('passMail').addEventListener('click', () => busy($('passMail'), async () => {
      try { await api('/api/auth/forgot-password', { method: 'POST', body: { email: me.user.email } }); toast('A link to choose a password is on its way to your email.'); } catch (error) { toast(error.message); }
    }));
    $('accLeave').addEventListener('click', () => busy($('accLeave'), async () => {
      if (await saveNow()) return signOut();
      $('accLeaveError').textContent = 'Your last changes are not saved yet, because there is no connection. Try again in a moment.'; $('accLeaveAnyway').hidden = false;
    }));
    $('accLeaveAnyway').addEventListener('click', signOut);
    $('accLeaveAll').addEventListener('click', () => busy($('accLeaveAll'), async () => {
      $('accLeaveAllError').textContent = '';
      if (!await saveNow()) { $('accLeaveAllError').textContent = 'Your last changes are not saved yet, because there is no connection. Try again in a moment.'; return; }
      try { await api('/api/users/me/sign-out-everywhere', { method: 'POST' }); signOut(); } catch (error) { $('accLeaveAllError').textContent = error.message; }
    }));
    for (const [id, key] of [['sumMail', 'summaryEmails'], ['remMail', 'reminderEmails'], ['billMail', 'reminderEmails']]) $(id).addEventListener('change', async () => {
      const body = { summaryEmails: $('sumMail').checked, reminderEmails: $(id === 'billMail' ? id : 'remMail').checked }, on = $(id).checked;
      try { const user = await api('/api/users/me/emails', { method: 'PUT', body }); remember({ ...me, user }); renderAccount(); renderTake(); toast(on ? 'You will get these emails' : 'You will not get these emails any more'); }
      catch (error) { $(id).checked = me?.user[key]; toast(error.message); }
    });
    $('passForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const currentPassword = $('passOld').value, newPassword = $('passNew').value;
      if (!fail('passOld', currentPassword ? '' : 'Enter your password.') || !fail('passNew', goodPass(newPassword) ? '' : PASS_HELP)) return;
      await busy(e.submitter || $('passForm').querySelector('button'), async () => {
        try { remember({ ...me, ...await api('/api/users/me/password', { method: 'PUT', body: { currentPassword, newPassword } }) }); $('passForm').reset(); renderAccount(); toast('Your password is changed'); }
        catch (error) { fail(/different/.test(error.message) ? 'passNew' : 'passOld', error.message); }
      });
    });
    const gone = (open) => { $('goneForm').hidden = !open; $('goneOpen').hidden = open; $('goneOpen').setAttribute('aria-expanded', String(open)); $(open ? 'gonePass' : 'goneOpen').focus(); };
    $('goneOpen').addEventListener('click', () => gone(true)); $('goneNo').addEventListener('click', () => { $('goneForm').reset(); $('gonePassError').textContent = ''; gone(false); });
    $('goneForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const typed = $('gonePass').value.trim(), own = me.user.hasPassword !== false; if (!fail('gonePass', typed ? '' : own ? 'Enter your password.' : 'Enter your email, such as name@example.com.')) return;
      await busy(e.submitter || $('goneForm').querySelector('button'), async () => { try { await api('/api/users/me', { method: 'DELETE', body: own ? { password: $('gonePass').value } : { email: typed } }); signOut(); } catch (error) { fail('gonePass', error.message); } });
    });
    $('takePdf').addEventListener('click', downloadMonth); $('takeShare').addEventListener('click', () => openShare($('takeMonth').value)); $('setShare').addEventListener('click', () => openShare($('setShareMonth').value));
    for (const id of ['takeJoin', 'setShareJoin']) $(id).addEventListener('click', () => setMode('new'));
    $('shareForm').addEventListener('submit', (e) => { e.preventDefault(); makeLink(); }); $('shareFile').addEventListener('click', sendPdf);
    $('shareClose').addEventListener('click', () => $('share').close()); $('share').addEventListener('click', (e) => { if (e.target === $('share')) $('share').close(); });
    $('shareCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('shareUrl').value); $('shareCopy').textContent = 'Copied'; setTimeout(() => { $('shareCopy').textContent = 'Copy'; }, 2500); } catch { $('shareUrl').select(); } });
  }
  /** The links in our emails: /reset-password#code and /unsubscribe?u=…&t=… */
  function fromEmail() {
    const path = location.pathname, q = new URLSearchParams(location.search);
    if (path === '/reset-password') { resetToken = location.hash.slice(1); history.replaceState(null, '', '/#account'); mode = 'reset'; }
    if (path === '/join') { const code = location.hash.slice(1); if (/^\w{20}$/.test(code)) store(true, INVITED, { code }); history.replaceState(null, '', signedIn() ? '/#shared' : '/#account'); }
    if (path === '/google') { history.replaceState(null, '', '/#account'); fromGoogle = q; }
    if (path === '/unsubscribe') {
      history.replaceState(null, '', '/#account');
      api('/api/email/unsubscribe', { method: 'POST', body: { u: +q.get('u'), t: q.get('t') || '' } })
        .then(() => { if (me && me.user.id === +q.get('u')) remember({ ...me, user: { ...me.user, summaryEmails: false, reminderEmails: false } }); renderAccount(); toast('You will not get these emails any more'); }, (error) => toast(error.message));
    }
  }
  function connect() {
    if (me) { sync.base ||= justOpened(); sync.dirty ||= !sameAs(whatIsHere(), sync.base); }
    sync.quiet = false; loadRates();
    if (page === 'shared') loadJoint(); else renderJoint();
    if (signedIn()) {
      saveNow();
      const from = me; api('/api/users/me').then((user) => { if (!someoneElse(from)) { remember({ ...me, user }); renderAccount(); renderTake(); } }).catch(() => {});
    }
    // Something may have changed on another device
    const look = () => { if (signedIn() && !document.hidden) { listen(); if (page === 'shared') loadJoint(); } };
    setInterval(look, 60000); addEventListener('focus', look); addEventListener('online', look);
    // Signed in, out, or as someone else in another tab
    addEventListener('storage', (e) => {
      if (e.key !== ACCOUNT || (me && !me.keep)) return;
      const now = stored(true, ACCOUNT); if (now?.user.id !== me?.user.id) return location.reload();
      if (now) { me = now; renderAccount(); renderTake(); }
    });
  }

  function wireSeven() {
    wireAccount();
    for (const id of ['addBtn', 'fab']) $(id).addEventListener('click', openQuick);
    $('quickClose').addEventListener('click', () => $('quick').close());
    $('quick').addEventListener('click', (e) => { if (e.target === $('quick')) $('quick').close(); });
    $('quickText').addEventListener('input', () => { quickPicks = []; renderQuick(); });
    $('quickText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('quickForm').requestSubmit(); } });
    $('quickForm').addEventListener('submit', saveQuick);
    $('acctForm').addEventListener('submit', saveAcct); $('acctCancel').addEventListener('click', endAcct); $('acctKind').addEventListener('change', acctLabel);
    $('billForm').addEventListener('submit', saveBill); $('billCancel').addEventListener('click', endBill); $('billNext').value = addDays(TODAY, 7);
    $('incDate').value = TODAY;
    $('incomeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = readMoney('incAmount'); if (amount === null) return;
      const date = $('incDate').value, item = { id: newId(state.income), date: date && date <= TODAY ? date : TODAY, amount, note: $('incNote').value.trim(), acct: +$('incAcct').value };
      state.income.push(item); $('incAmount').value = $('incNote').value = ''; commit();
      toast(`Added ${money(amount)} to ${acctOf(item).name}`, 'Undo', () => { state.income = state.income.filter((x) => x !== item); commit(); });
    });
    $('moveForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = readMoney('moveAmount'); if (amount === null) return;
      const from = +$('moveFrom').value, to = +$('moveTo').value;
      if (from === to) return $('moveAmountError').textContent = 'Pick two different accounts.';
      const item = { id: newId(state.transfers), date: TODAY, amount, from, to };
      state.transfers.push(item); $('moveAmount').value = ''; commit();
      toast(`Moved ${money(amount)}`, 'Undo', () => { state.transfers = state.transfers.filter((x) => x !== item); commit(); });
    });
    $('personForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('personName').value.trim();
      if (!fail('personName', !name ? 'Type a name.' : state.people.some((p) => p.name.toLowerCase() === name.toLowerCase()) ? 'That person is already here.' : '')) return;
      state.people.push({ id: newId(state.people), name }); $('personName').value = ''; commit(); $('personName').focus();
    });
    $('sharedForm').addEventListener('submit', saveShared);
    $('sharedForm').addEventListener('input', renderSplit);
    $('shWith').addEventListener('change', () => { $('shWithError').textContent = ''; renderSplit(); });
    $('range').addEventListener('change', (e) => { range = e.target.value; renderReports(); });
    wireJoint(); wireSummary(); wireExtra(); wirePlans();
    $('ownForm').addEventListener('submit', addOwn);
    $('ownGroup').append(...CATEGORIES.map((c) => el('option', { value: c.id, text: c.name }))); $('ownGroup').value = 'other';
    $('csvOut').addEventListener('click', exportCsv);
    $('csvIn').addEventListener('change', async (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) importCsv(await file.text()); });
    $('acct').addEventListener('change', (e) => { state.draft.acct = +e.target.value; writeStore(); });
    // Errors clear as soon as the field is touched again
    for (const p of document.querySelectorAll('.pg .field-error, .own-form .field-error')) { const f = p.id && document.getElementById(p.id.replace(/Error$/, '')); f?.addEventListener('input', () => { p.textContent = ''; f.setAttribute('aria-invalid', 'false'); }); }
    // The whole date field opens the calendar, not only its small icon
    for (const f of document.querySelectorAll('input[type=date]')) f.addEventListener('click', () => { try { f.showPicker(); } catch { /* it opens by itself here */ } });
    let wide = 0; new ResizeObserver(() => { const w = $('monthsChart').clientWidth; if (w && w !== wide) { wide = w; renderReports(); } }).observe($('monthsChart'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return void saveNow({ keepalive: true });
      if (localToday() !== TODAY) location.reload();              // left open overnight
    });
  }

  /* ---------- the footer: a town where each window is a day ---------- */
  function renderTown() {
    const daily = budgetOf(SCULPTURE_MONTH) / DAY_COUNT, now = dayOf(TODAY), spent = Array(DAY_COUNT + 1).fill(0);
    for (const e of inMonth(SCULPTURE_MONTH)) spent[dayOf(e.date)] += e.amount;
    const lit = (d) => d <= now && spent[d] <= daily + 0.005;
    const count = Array.from({ length: now }, (_, i) => lit(i + 1)).filter(Boolean).length;
    $('litTitle').textContent = `${count} of ${now} windows are lit`;
    $('litText').textContent = `Each window is a day in ${MONTH_NAME}. It lights up when you spend ${money(round2(daily))} or less that day, which is your ${money(budgetOf(SCULPTURE_MONTH))} shared over ${DAY_COUNT} days.`;
    const weeks = [];
    for (let d = 1; d <= DAY_COUNT; d++) (weeks[Math.floor((FIRST_COL + d - 1) / 7)] ||= []).push(d);
    $('town').replaceChildren(...weeks.map((days) => el('div', { class: 'house' }, ...days.map((d) =>
      el('span', { class: 'win num' + (lit(d) ? ' lit' : d > now ? ' later' : ''), title: d > now ? `${d} ${MONTH_NAME}, still to come` : `${d} ${MONTH_NAME}, ${money(spent[d])}`, text: d })))));
    $('town').setAttribute('aria-label', `A town at night with a window for each day of ${MONTH_NAME}. ${count} of ${now} are lit.`);
  }

  /** Redraw everything from `state`, save it, and tell the 3D scene. */
  function commit() {
    useRates(); refreshMonths(); carryByItself(); renderChoices();
    renderStory(); renderSummary(); renderPlan(); renderChart(); renderList(); renderForm(); renderCurrencies(); renderToday(); renderSave(); renderTown(); renderMenu(); renderSettings(); renderOwn(); renderAccounts(); renderBills(); renderPlans(); renderCards(); renderNudge(); renderLang(); renderTake(); renderShared(); renderJoint(); renderOverview(); renderReports(); renderLookBack(); renderLoans(); renderNeeds(); renderLeftOver(); renderNeedPick(); renderSaved(); renderWarnings(); lookForWarnings();
    $('search').value = state.search; $('filter').value = state.filter;
    if ($('filter').selectedIndex < 0) { state.filter = 'all'; $('filter').value = 'all'; renderList(); renderChart(); }
    writeStore();
    listeners.forEach((fn) => fn());
  }

  function wire() {
    $('currency').addEventListener('change', (e) => setCurrency(e.target.value));
    const go = (step) => {
      state.month = MONTHS[MONTHS.indexOf(state.month) + step] || state.month;
      state.showAll = false;
      if (state.draft.editing == null && !state.draft.amount) state.draft.date = defaultDate(state.month);
      commit();
    };
    $('prevMonth').addEventListener('click', () => go(-1));
    $('nextMonth').addEventListener('click', () => go(1));

    $('entryForm').addEventListener('submit', submitEntry);
    $('amount').addEventListener('input', (e) => { state.draft.amount = e.target.value; state.draft.rupees = null; setError('amount', ''); writeStore(); });
    $('note').addEventListener('input', (e) => { state.draft.note = e.target.value; writeStore(); });
    $('date').addEventListener('input', (e) => { state.draft.date = e.target.value; setError('date', ''); writeStore(); });
    $('picks').addEventListener('change', (e) => { Object.assign(state.draft, { sub: undefined }, parseCat(e.target.value)); writeStore(); });
    $('cancelEdit').addEventListener('click', () => { state.draft = { ...freshDraft(), date: defaultDate(state.month) }; commit(); });

    $('search').addEventListener('input', (e) => { state.search = e.target.value; renderList(); renderChart(); writeStore(); });
    $('filter').addEventListener('change', (e) => { state.filter = e.target.value; renderList(); renderChart(); writeStore(); });
    $('showAll').addEventListener('click', () => { state.showAll = !state.showAll; renderList(); writeStore(); });
    $('list').addEventListener('click', (e) => {
      const edit = e.target.closest('[data-edit]'), remove = e.target.closest('[data-remove]');
      if (edit) startEdit(+edit.dataset.edit);
      if (remove) removeExpense(+remove.dataset.remove);
    });
    $('reset').addEventListener('click', () => {
      const before = state;
      state = { ...keepSettings(), budget: DEFAULT_BUDGET, goals: before.goals, page };
      commit();
      toast('Sample data restored', 'Undo', () => { state = before; commit(); });
    });

    $('usual').addEventListener('click', (e) => {
      const b = e.target.closest('[data-usual]');
      if (!b) return;
      const { note, cat, amount } = usualBuys()[+b.dataset.usual];
      addToday({ note, cat, amount }, b.querySelector('.coin'));
    });
    $('todayForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const rupees = parseAmount($('todayAmount').value);
      const wrong = !(rupees > 0) ? 'Enter an amount above zero, using numbers only.' : rupees > 1e7 ? `Enter an amount under ${money(1e7)}.` : '';
      $('todayError').textContent = wrong; $('todayAmount').setAttribute('aria-invalid', String(!!wrong));
      if (wrong) return $('todayAmount').focus();
      addToday({ note: $('todayNote').value.trim(), ...parseCat($('todayCat').value), amount: round2(rupees) });
      $('todayAmount').value = $('todayNote').value = '';
      $('todayAmount').focus({ preventScroll: true });
    });
    $('todayAmount').addEventListener('input', () => { $('todayError').textContent = ''; $('todayAmount').setAttribute('aria-invalid', 'false'); });
    $('todayList').addEventListener('click', (e) => { const b = e.target.closest('[data-bill]'); if (b) removeExpense(+b.dataset.bill, 'bill'); });

    $('skips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-skip]');
      if (!b || b.getAttribute('aria-disabled') === 'true') return;
      const [by, note] = b.dataset.skip.split('|');
      skipped[note] += +by;
      renderSave();
    });

    const setPlan = (rupees) => { state.budget = round2(rupees); $('planError').textContent = ''; commit(); };
    $('planForm').addEventListener('submit', (e) => { e.preventDefault(); $('planAmount').blur(); });
    $('planAmount').addEventListener('input', (e) => {
      const v = parseAmount(e.target.value);
      if (v > 0 && v <= 1e8) setPlan(v);
      else $('planError').textContent = 'Enter an amount above zero, using numbers only.';
    });
    $('planAmount').addEventListener('blur', () => { $('planError').textContent = ''; $('planAmount').value = plain(state.budget); });
    $('presets').addEventListener('click', (e) => {
      const b = e.target.closest('[data-budget]');
      if (!b) return;
      const at = [...$('presets').children].indexOf(b);
      setPlan(+b.dataset.budget);
      $('presets').children[at].focus();
    });

    $('budgetEdit').addEventListener('click', () => {
      $('budgetLine').hidden = true; $('budgetForm').hidden = false;
      $('budgetInput').value = plain(state.budget); $('budgetInput').focus(); $('budgetInput').select();
    });
    const closeBudget = () => { $('budgetForm').hidden = true; $('budgetLine').hidden = false; $('budgetEdit').focus(); };
    $('budgetForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if ($('budgetInput').value !== plain(state.budget)) {
        const v = parseAmount($('budgetInput').value);
        if (!(v > 0) || v > 1e8) { toast('Enter a budget above zero, using numbers only.'); return $('budgetInput').focus(); }
        state.budget = round2(v);
      }
      closeBudget(); commit();
    });
    $('budgetForm').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBudget(); });

    $('toastBtn').addEventListener('click', () => { const fn = undo; hideToast(); fn?.(); });
    $('toast').addEventListener('pointerenter', () => clearTimeout(toastTimer));
    $('toast').addEventListener('pointerleave', holdToast);

    const chart = $('chart');
    const dayAt = (e) => {
      const x = e.clientX - chart.getBoundingClientRect().left - chartGeo.left;
      const day = Math.floor(x / chartGeo.slot) + 1;
      return day >= 1 && day <= chartGeo.days.length ? day : null;
    };
    chart.addEventListener('pointermove', (e) => { const d = dayAt(e); if (d !== tipDay) showTip(d); });
    chart.addEventListener('pointerdown', (e) => showTip(dayAt(e)));
    chart.addEventListener('pointerleave', () => showTip(null));
    chart.addEventListener('blur', () => showTip(null));
    chart.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      showTip(Math.min(chartGeo.days.length, Math.max(1, (tipDay || (step > 0 ? 0 : chartGeo.days.length + 1)) + step)));
    });
    new ResizeObserver(() => { if (chart.clientWidth !== Math.round(chartGeo.width)) renderChart(); }).observe(chart);

    // In-page links. Done in script so they also work inside a sandboxed frame.
    document.addEventListener('click', async (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      e.preventDefault();
      closeMenu(); if ($('quick').open) $('quick').close(); if ($('share').open) $('share').close();
      const to = PAGE_OF[target.id], same = to === page;
      await show(to, { from: e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined });
      const flat = document.documentElement.classList.contains('no3d') && { month: 'panel0', where: 'panel1', left: 'panel2' }[target.id];
      if (a.hasAttribute('data-add')) {
        const box = $('entryTitle').getBoundingClientRect();
        window.scrollTo({ top: scrollY + box.top - $('nav').offsetHeight - (innerHeight > 700 ? 90 : 20) });
        $('amount').focus({ preventScroll: true });
      } else if (flat) window.scrollTo({ top: scrollY + $(flat).getBoundingClientRect().top - 90 });
      else if (to === 'home' || target.id !== to) target.scrollIntoView();
      else if (same) window.scrollTo({ top: 0 });
    });
  }

  /* =================================================================
     Static fallback: the same jars and piles, drawn as plain SVG
     ================================================================= */
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join()})`;
  }
  const BRASS = '#DCA746';
  /** A pile of coins standing on (x, y). colors run from the bottom coin to the top one. */
  function drawPile(svg, x, y, colors, rx, step) {
    const ry = rx * 0.34;
    colors.forEach((c, i) => {
      const yb = y - i * step, yt = yb - step * 0.92;
      svg.append(s('path', { d: `M${x - rx} ${yt}V${yb}A${rx} ${ry} 0 0 0 ${x + rx} ${yb}V${yt}z`, fill: shade(c, 0.78) }));
      svg.append(s('ellipse', { cx: x, cy: yt, rx, ry, fill: c, stroke: shade(c, 0.6), 'stroke-width': 0.6 }));
    });
    if (colors.length) svg.append(s('ellipse', { cx: x, cy: y - colors.length * step + step * 0.08, rx: rx * 0.64, ry: ry * 0.64, fill: '#DDE3E2' }));
  }
  /** Loose coins in rows, inside a jar whose floor is at y. */
  function drawFill(svg, x, y, w, count, color, rx, step) {
    const perRow = Math.max(1, Math.floor(w / (rx * 1.75)));
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / perRow), col = i % perRow;
      const off = Math.sin(i * 12.9898) * rx * 0.3 + (row % 2 ? rx * 0.3 : -rx * 0.3);
      drawPile(svg, x + (col - (perRow - 1) / 2) * (w - rx * 2.3) / Math.max(1, perRow - 1) + off, y - row * step, [color], rx, step);
    }
    return Math.ceil(count / perRow) * step;
  }
  function drawJar(svg, x, y, w, h, lid) {
    const n = w * 0.36;
    svg.append(s('path', { d: `M${x - n} ${y - h}V${y - h + 14}Q${x - w / 2} ${y - h + 22} ${x - w / 2} ${y - h + 52}V${y - 14}Q${x - w / 2} ${y} ${x - w / 2 + 14} ${y}H${x + w / 2 - 14}Q${x + w / 2} ${y} ${x + w / 2} ${y - 14}V${y - h + 52}Q${x + w / 2} ${y - h + 22} ${x + n} ${y - h + 14}V${y - h}z`, fill: 'rgb(226 246 244 / .13)', stroke: 'rgb(226 246 244 / .8)', 'stroke-width': 2.5 }));
    svg.append(s('rect', { x: x - w / 2 + 11, y: y - h + 58, width: 7, height: h - 90, rx: 3.5, fill: 'rgb(255 255 255 / .45)' }));
    if (lid) svg.append(s('rect', { x: x - n - 5, y: y - h - 14, width: n * 2 + 10, height: 22, rx: 6, fill: lid }));
  }
  const drawing = (w, h, label) => s('svg', { role: 'img', 'aria-label': label, viewBox: `0 0 ${w} ${h}` });

  function renderFlat(d) {
    const plan = coinPlan(d);
    const legend = (withAmounts, extra = []) => el('ul', {}, ...(withAmounts ? d.cats : CATEGORIES).map((c) =>
      el('li', { class: 'cat-name' }, swatch(c.id), withAmounts ? `${c.name} ${money(c.total)}` : c.name)), ...extra);

    // The month: a tray of days beside the jar
    const tray = drawing(860, 640, `${MONTH_NAME} as a tray of coins, ${money(d.total)} in total, beside a jar holding ${money(Math.max(0, d.left))}`);
    tray.append(s('rect', { x: 0, y: 66, width: 580, height: 566, rx: 26, fill: '#FFF6E2' }));
    const piles = Array.from({ length: DAY_COUNT }, (_, i) => dayPiles(plan.spent.filter((q) => q.day === i + 1)));
    const step = Math.min(3.4, 118 / Math.max(1, ...piles.flat().map((p) => p.length)));
    for (let day = 1; day <= DAY_COUNT; day++) {
      const i = FIRST_COL + day - 1, x = 48 + i % 7 * 80.5, y = 160 + Math.floor(i / 7) * 110;
      const today = day === dayOf(TODAY), many = piles[day - 1].length > 1;
      tray.append(s('rect', { x: x - 36, y: y - 38, width: 72, height: 52, rx: 24, fill: today ? '#FFFFFF' : '#58B7E6' }));
      piles[day - 1].forEach((p, k) => drawPile(tray, x + (many ? (k ? 17 : -17) : 0), y - 8 - (many ? (k ? -3 : 3) : 0), p.map((c) => CAT[c.cat].color), 16, step));
      tray.append(s('text', { x, y: y + 36, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Baloo 2, sans-serif', fill: '#14274E' }, day));
    }
    drawFill(tray, 730, 612, 212, plan.left, BRASS, 25, Math.min(8, 460 / Math.max(1, plan.full) * 8));
    drawJar(tray, 730, 630, 236, 560);
    $('flat0').replaceChildren(tray, legend(false));

    // Where it went: six jars
    const jars = drawing(860, 420, 'One jar for each category, filled with what was spent on it');
    const all = CATEGORIES.map((c) => ({ ...c, coins: plan.spent.filter((q) => q.cat === c.id).reduce((t, q) => t + q.coins, 0) })).sort((a, b) => b.coins - a.coins);
    const rowStep = Math.min(9, 280 / Math.max(1, all[0].coins / 4));
    all.forEach((c, i) => {
      const x = 72 + i * 143;
      drawFill(jars, x, 392, 110, c.coins, c.color, 15, rowStep);
      drawJar(jars, x, 408, 126, 376, c.color);
    });
    $('flat1').replaceChildren(jars, legend(true));

    // What's left: one pile for each day to come
    const days = drawing(860, 380, d.left > 0 ? 'The unspent coins, shared out over the days to come' : 'An empty jar and empty places');
    drawJar(days, 690, 366, 250, 350);
    const shares = leftPiles(plan.left, d.daysLeft), high = Math.min(10, 290 / Math.max(1, ...shares.map((q) => q.n)));
    shares.forEach(({ n, from, to }, i) => {
      const x = 42 + i * 78;
      days.append(s('ellipse', { cx: x, cy: 332, rx: 35, ry: 13, fill: '#FFF6E2' }));
      drawPile(days, x, 330, Array(n).fill(BRASS), 27, high);
      days.append(s('text', { x, y: 368, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Baloo 2, sans-serif', fill: '#14274E' }, from === to ? from : `${from}–${to}`));
    });
    $('flat2').replaceChildren(days, legend(true, d.left > 0 ? [el('li', { text: `Left ${money(d.left)}` })] : []));
  }
  function useFallback() {
    if (document.documentElement.classList.contains('no3d')) return;
    document.documentElement.classList.add('no3d');
    $('dayCard').hidden = true;
    renderStory();
  }

  const Jarlume = window.Jarlume = {
    TODAY, SCULPTURE_MONTH, MONTH_NAME, asDate, state: () => state, parseQuick, toCsv, importCsv, balance, owes, CAT, CATEGORIES, DAY_COUNT, FIRST_COL, ROWS,
    coinPlan, dayPiles, leftPiles, unit: () => CURRENCIES[state.currency].rupees, symbol: () => CURRENCIES[state.currency].symbol,
    sculptureData, show, calm, money, dayLabel, dayOf, el, swatch, onChange, useFallback, word: (t) => lang === 'en' ? t : put(t),
  };
  buildOnce();
  buildSettings(); wireInstall();
  wire();
  wireSix();
  wireSeven();
  fromEmail(); workOffline();
  startPages();
  commit(); renderAccount();
  connect(); askGoogle(); if (fromGoogle) backFromGoogle(fromGoogle);
})();
