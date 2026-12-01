/* =============================================================
   聖誕促銷頁設定檔 · Christmas promo page settings
   -------------------------------------------------------------
   This is the ONLY file you need to edit for each shop.
   - Text fields are { zh: "...", en: "..." }. If one language is
     empty, the other one is shown.
   - Leave any field as "" (or null) to hide that element.
   - Keep the quotes and commas exactly as they are.
   ============================================================= */

const CONFIG = {
  defaultLang: "zh",                    // "zh" or "en"

  shop: {
    name: { zh: "小鹿咖啡", en: "Little Deer Café" },
    logo: "images/logo.png",            // square, at least 256 × 256
    address: { zh: "新北市淡水區中正路 100 號", en: "No. 100, Zhongzheng Rd., Tamsui" },
    mapLink: "",                        // Google Maps share link; "" = auto search by address
    hours: { zh: "每日 10:00–20:00（12/25 營業至 22:00）", en: "Daily 10:00–20:00 (Dec 25 until 22:00)" },
    phone: "02-1234-5678",
    instagram: "https://instagram.com/",
    line: "https://line.me/R/ti/p/@",
    reserveLink: ""                     // optional booking link (inline, EZTABLE, Google Form…)
  },

  // Brand colors. primary = red/main, secondary = green/dark, accent = gold, paper = background
  theme: { primary: "#B3262E", secondary: "#1F4D3A", accent: "#E9C46A", paper: "#FBF6EE" },

  hero: {
    photo: "images/hero.jpg",           // portrait 4:5, 1200 × 1500
    title: { zh: "聖誕限定 開跑！", en: "Christmas Specials Are Here!" },
    subtitle: { zh: "12/1 – 12/25 限定，數量有限", en: "Dec 1 – 25 only, while supplies last" }
  },

  // When the promo (countdown + coupon) ends. Keep the +08:00 (Taiwan time).
  promoEndISO: "2026-12-25T22:00:00+08:00",

  specialsTitle: { zh: "聖誕限定品項", en: "Christmas Specials" },
  specials: [
    { photo: "images/item1.jpg", name: { zh: "薑餅拿鐵", en: "Gingerbread Latte" }, price: "NT$150", tag: { zh: "人氣", en: "Popular" } },
    { photo: "images/item2.jpg", name: { zh: "聖誕樹蛋糕", en: "Yule Log Cake" }, price: "NT$180", tag: { zh: "限量", en: "Limited" } },
    { photo: "images/item3.jpg", name: { zh: "熱紅酒（無酒精）", en: "Mulled Juice" }, price: "NT$130", tag: null },
    { photo: "images/item4.jpg", name: { zh: "聖誕禮盒", en: "Christmas Gift Box" }, price: "NT$480", tag: { zh: "送禮", en: "Gift" } }
  ],

  coupon: {
    title: { zh: "聖誕驚喜券", en: "Christmas Surprise Coupon" },
    offer: { zh: "任一飲品折 NT$30", en: "NT$30 off any drink" },
    terms: { zh: "每人限用一次，不得與其他優惠合併，至 12/25 止。", en: "One per person, cannot be combined, valid until Dec 25." },

    // --- Real one-time codes (recommended) ---
    // Paste your Apps Script Web App URL here (see README). Each visitor then gets a unique
    // code like XMAS-7K3Q, checked against your Google Sheet. The staff PIN lives ONLY in the script.
    scriptUrl: "",
    maxCoupons: 100,                    // shown on the page; the real limit is MAX_COUPONS in coupon.gs (keep them equal)

    // --- Local demo mode (used only when scriptUrl is "") ---
    // Everyone sees the same code; the PIN below is visible in the page source (honor system).
    code: "XMAS30",
    staffPin: "2580",
    oneTimePerDevice: true              // true = once marked used, this phone keeps showing USED
  },

  footerNote: { zh: "祝你聖誕快樂", en: "Merry Christmas!" },

  // Credit line in the footer. Set name to "" to hide it; instagram is optional ("" to hide).
  credit: { name: "Twinter Labs", link: "https://twinterlabs.com", instagram: "twinterlabs" },

  // Optional: full public URL used by the Share button. "" = current page address.
  siteUrl: "",

  // Optional: background music file, e.g. "images/music.mp3". Never autoplays; a small button appears.
  music: ""
};
