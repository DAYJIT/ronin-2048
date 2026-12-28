# Ronin 2048 — Upload Guide (Poki, CrazyGames & Google Play)

This release is **100% original and trademark-safe** (renamed to **Ronin 2048**), offline-ready, mobile-responsive, and wired to `platform.js` (auto-detects Poki, CrazyGames, Capacitor/AdMob, and Standalone Web).

---

## 1. CrazyGames Submission
1. Create a developer account at https://developer.crazygames.com.
2. Add the official CrazyGames SDK v3 script inside `<head>` of `index.html`:
   ```html
   <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
   ```
   *(Already commented and ready in `index.html` — just uncomment that single line!)*
3. Zip the contents of `ronin-2048/` (so `index.html` is at the **root** of the `.zip`, NOT inside a nested folder).
4. Upload the `.zip`, add `icons/icon-512.png` as cover/thumbnail artwork, and verify:
   - `platform.js` automatically fires `gameplayStart()`, `gameplayStop()`, `happytime()`, `requestAd('midgame')`, and `requestAd('rewarded')` for **Katana Slice**, **Ascend**, and **Second Wind**.
   - Audio automatically pauses during ads and when the browser tab loses focus.

---

## 2. Poki Submission
1. Submit your game concept & playable build at https://developers.poki.com.
2. Uncomment the Poki SDK v2 tag inside `<head>` of `index.html`:
   ```html
   <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>
   ```
3. Zip the contents of `ronin-2048/` with `index.html` at the root.
4. `platform.js` automatically calls:
   - `PokiSDK.init()` & `gameLoadingFinished()`
   - `PokiSDK.gameplayStart()` / `gameplayStop()`
   - `PokiSDK.commercialBreak()` (between finished runs)
   - `PokiSDK.rewardedBreak()` (for power-ups & revive)
   - Automatic audio mute during ads and tab switch.
5. **Poki QA Tip:** Before final release, remove the external Google Fonts `<link>` or bundle fonts locally if Poki's QA flags external requests.

---

## 3. Google Play Store Submission (Capacitor Android APK / AAB)
1. Install Node.js (LTS) and Android Studio.
2. Inside the `ronin-2048/` folder, run:
   ```bash
   npm init -y
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
   *(Uses the included `capacitor.config.json` with `appId: "com.ronin2048.game"` and `appName: "Ronin 2048"`.)*
3. Update `privacy.html` with your real support email, host it publicly (e.g., GitHub Pages / Netlify / your domain), and paste that URL into **Google Play Console → App Content → Privacy Policy**.
4. *(Optional AdMob)* Install `@capacitor-community/admob`, initialize it in your Android app, and expose:
   ```js
   window.RoninMobileAds = {
     showInterstitial: async () => { /* return true/false */ },
     showRewarded: async (reason) => { /* return true if earned */ }
   };
   ```
   `platform.js` will automatically hook your **Katana Slice**, **Ascend**, and **Second Wind** buttons to real AdMob rewarded videos!
5. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**, upload to Google Play Console, add screenshots + `icons/icon-512.png`, and submit for review.

---

## 4. Quick Checklist Before Uploading
- [ ] Replace `[Replace with your support email...]` in `privacy.html`
- [ ] Uncomment the **single** SDK `<script>` tag matching the target portal (leave both commented for Play Store / Standalone Web)
- [ ] Test audio, Slice, Ascend, Second Wind revive, Daily Challenge, and Score Card share on mobile + desktop
- [ ] Ensure `index.html` is at the root of the `.zip` you upload
