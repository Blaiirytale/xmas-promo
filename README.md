# Christmas Promo + Coupon Page 聖誕促銷＋優惠券網頁

A one-page Christmas promo site for small shops in Taiwan, with a gift box you tap to unwrap a digital coupon. It's plain HTML, CSS and JavaScript with no build step, and it's hosted free on GitHub Pages. The page is in 中文 by default with an English toggle.

- `index.html` is the customer page (hero, countdown, specials, coupon, shop info and share).
- `staff.html` is a staff-only page to check or redeem any code (not indexed by search engines).
- `config.js` is the **only file you edit** for each shop.

---

## 1. Photos to add 要放的照片

Put these in `images/` with **exactly** these names. Until a photo is added, the page shows a neat placeholder with the file name, never a broken image.

| File | What | Recommended size |
|---|---|---|
| `images/logo.png` | Shop logo (square). If missing, the first letter of the shop name is shown | 256 × 256 |
| `images/hero.jpg` | Main photo of the shop or product (portrait) | 1200 × 1500 (4:5) |
| `images/item1.jpg` … `item4.jpg` | Christmas menu or product photos (square) | 800 × 800 |
| `images/og.jpg` | Link preview image for LINE, FB and IG | 1200 × 630 |

Tips:
- Save photos as JPG at about 80% quality and keep each one **under 300 KB**. Run them through https://squoosh.app if needed.
- If a photo path in `config.js` is set to `""`, that photo slot is hidden.
- You can add or remove items in `specials`. The grid always has 2 columns.

## 2. Edit `config.js` 修改設定

Open `config.js` in any text editor. Every text field has two languages:

```js
name: { zh: "小鹿咖啡", en: "Little Deer Café" },
```

- **Shop info** (`shop`): name, address, hours, phone, Instagram, LINE and reservation link. **Set any field to `""` to hide it** (its button disappears too). If `mapLink` is `""`, the map button searches Google Maps for the address.
- **Colors** (`theme`): `primary` (red / main), `secondary` (green / dark), `accent` (gold) and `paper` (background). Use the shop's brand colors as `#RRGGBB`.
- **Hero** (`hero`): photo, title and subtitle.
- **Promo end** (`promoEndISO`): when the countdown and coupon end. Keep `+08:00` (Taiwan time).
- **Specials** (`specials`): photo, name, price, and a small ribbon `tag` (set it to `null` for no ribbon).
- **Coupon** (`coupon`): title, offer, terms, and the coupon mode (see section 3).
- **Footer** (`footerNote`, `credit`): the credit reads "Website by Twinter Labs · @twinterlabs". Set `credit.name` to `""` to hide it, or `credit.instagram` to `""` to hide only the handle.
- **Music** (`music`): optional file path. It never autoplays; a small ♪ button appears instead.

**Link previews (important):** LINE, Facebook and IG don't read `config.js`. For each shop, edit the `og:` and `twitter:` lines near the top of `index.html` (shop name, title, description, image alt and URL), along with `<title>` and `description`. `og:image` must be a full `https://…` URL.

Language: the page opens in `defaultLang`. Visitors can switch with the 中 / EN button, and the page remembers their choice. You can also link straight to English with `…/xmas-promo/?lang=en`.

## 3. Coupons and staff redeem 優惠券與店員核銷

The coupon has two modes.

### A. Real one-time codes with a Google Sheet (recommended)

Every visitor who unwraps the gift gets a **unique code** like `XMAS-7K3Q`, saved on their phone so a refresh shows the same code again. Each code can be redeemed **only once**, and the Google Sheet is the record. When `maxCoupons` codes have been handed out, the page shows "優惠券已全數領取完畢 / All coupons claimed".

**Privacy:** only the random code and timestamps are stored. No IP addresses, names, phone numbers or other personal data are collected.

**Set up (about 10 minutes, once per shop):**

1. Go to https://sheets.new and create a Google Sheet. Name it e.g. `小鹿咖啡 聖誕優惠券`.
2. In the Sheet, open **Extensions → Apps Script**.
3. Delete the sample code and paste in everything from `google-apps-script/coupon.gs`.
4. Edit the **SETTINGS** at the top:
   - `STAFF_PIN`: the shop's staff PIN. It lives **only** in the script, never in the web page.
   - `MAX_COUPONS`: the total number of coupons (e.g. `100`).
   - `PROMO_END`: the same date as `promoEndISO` in `config.js`.
5. Optional: click ⚙️ **Project Settings**, tick *Show "appsscript.json"*, and paste in `google-apps-script/appsscript.json` (this sets the Taiwan time zone). If you skip this, set **Time zone = (GMT+08:00) Taipei** in Project Settings.
6. Choose the function **`setup`** in the toolbar and click **Run**. Authorize when asked. You'll see "Google hasn't verified this app", because it's your own script: click **Advanced → Go to … (unsafe) → Allow**. A `coupons` tab appears with the columns `code | created_at | status | used_at | staff_note`.
7. Click **Deploy → New deployment →** ⚙️ **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
8. Paste the URL into `config.js`:
   ```js
   scriptUrl: "https://script.google.com/macros/s/XXXX/exec",
   maxCoupons: 100,        // same number as MAX_COUPONS
   ```
   With a `scriptUrl` set, `code` and `staffPin` in `config.js` are ignored. You can set them to `""`.
9. Test it: open `…/exec?action=status` in a browser. You should see `{"ok":true,"max":100,"claimed":0,…}`.

If you change the script later, use **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy** so the URL stays the same.

To reset everything, delete all rows under the header in the Sheet.

**How staff redeem a coupon:**

1. The customer taps **出示給店員 / Show to staff**. A bright full-screen coupon appears with a live clock and date. A frozen clock usually means a screenshot.
2. Staff taps **店員專用：標記為已使用 / Staff only: mark as used** and enters the staff PIN.
3. The script checks the code:
   - Not used yet: a big green **兌換成功 / Redeemed ✓**.
   - Already used: a big red **已於 14:32 使用過 / Already used at 14:32**.
   - Unknown: **無效代碼 / Invalid code**.
4. **Staff page** (`…/xmas-promo/staff.html`): bookmark it on the counter phone or tablet. Type or paste any code, then use **查詢 Check** to look it up or **核銷 Redeem** to use it. This is useful when a customer shows a screenshot or a code on paper. The optional note is saved in the `staff_note` column.

After 10 wrong PINs, PIN checks lock for 10 minutes.

**Limits:** someone could still clear their browser data or use another phone to get a second code. `maxCoupons` caps the total. This is fine for a café promo, but it's not a payment-grade system.

### B. Local demo mode (`scriptUrl: ""`)

Everyone sees the same `code` from `config.js`. Staff enter `staffPin` and the phone shows a **USED / 已使用** stamp, which that phone remembers (`oneTimePerDevice: true`).

⚠️ This is a **simple honor system, not a secure one**. The PIN is visible to anyone who reads the page source, and a customer can clear browser data or use another phone. Use mode A for anything that matters.

Both modes: after `promoEndISO`, the coupon shows **已過期 / Expired**.

To test the coupon again from scratch, open the page in a private / incognito window.

## 4. QR code for the counter / table 製作 QR Code

1. Copy your page link, e.g. `https://blaiirytale.github.io/xmas-promo/`.
2. Make a QR code with any of these:
   - **Chrome** on desktop: open the page, click the share icon in the address bar, then **Create QR code**, then Download.
   - **Terminal**: `brew install qrencode` then `qrencode -o qr.png -s 20 -m 2 "https://blaiirytale.github.io/xmas-promo/"`
   - Any free generator. Choose one that makes **static** QR codes with no redirect or expiry.
3. Print it at least **3 × 3 cm** with a short line like 「掃描領取聖誕驚喜券 🎁 Scan for a Christmas gift」.
4. Test the printed QR code with both an iPhone and an Android camera before putting it out.

## 5. Publish on GitHub Pages 發佈

You need the GitHub CLI (`gh`) logged in. Run `gh auth login` once if you haven't.

```bash
cd ~/xmas-promo

# create the public repo Blaiirytale/xmas-promo and push main
gh repo create Blaiirytale/xmas-promo --public --source=. --remote=origin --push

# turn on GitHub Pages from the main branch (root folder)
gh api -X POST repos/Blaiirytale/xmas-promo/pages \
  -f "source[branch]=main" -f "source[path]=/"

# check the status / URL (it takes about 1 minute to go live)
gh api repos/Blaiirytale/xmas-promo/pages --jq '.html_url + "  " + .status'
```

Your site will be at **https://blaiirytale.github.io/xmas-promo/** and the staff page at **https://blaiirytale.github.io/xmas-promo/staff.html**.

To update the site later:

```bash
git add -A && git commit -m "Update shop content" && git push
```

GitHub Pages repos are public, so anyone can read `config.js`. That's another reason the real staff PIN belongs only in the Apps Script (mode A).

**Per-shop copies:** for each client, copy the folder (or use the repo as a template), edit `config.js`, the photos and the `og:` tags, and publish under a new repo name. Remember to update the `og:url` and `og:image` URLs to match.

---

### Files

```
index.html            customer page (edit the og: tags per shop)
staff.html            staff check / redeem page (noindex)
config.js             all shop content and settings
css/base.css          tokens, layout, buttons, top bar
css/sections.css      hero, specials, coupon, info, share, footer, overlays
css/animations.css    unwrap, stamp, reveal; respects prefers-reduced-motion
js/main.js            builds the page, language toggle, shared helpers
js/countdown.js       countdown to promoEndISO
js/coupon.js          gift → ticket → scratch → full screen → redeem
js/api.js             talks to the Apps Script backend (code only, no personal data)
js/staff.js           staff page
js/snow.js            light falling snow (pauses when hidden, off for reduced motion)
google-apps-script/   coupon.gs + appsscript.json for the Google Sheet backend
images/               your photos (see section 1)
```
