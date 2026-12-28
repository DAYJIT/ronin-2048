/* =========================================================
   RONIN // 2048 — Platform & Monetization SDK Bridge
   Supports:
   - CrazyGames SDK v3 (window.CrazyGames.SDK)
   - Poki SDK (window.PokiSDK)
   - Capacitor / AdMob Mobile Bridge (window.Capacitor)
   - Clean Standalone Web fallback (local test mode)
   ========================================================= */

(function (window) {
  'use strict';

  class PlatformBridge {
    constructor() {
      this.env = 'web'; // 'crazygames' | 'poki' | 'capacitor' | 'web'
      this.ready = false;
      this.gameplayActive = false;
      this.adBusy = false;
      this.onPauseAudio = null; // callback(isPaused: boolean)
      this.onEvent = null; // optional analytics callback(name, payload)
    }

    async init() {
      // 1. Detect CrazyGames SDK v3
      if (window.CrazyGames && window.CrazyGames.SDK) {
        try {
          this.env = 'crazygames';
          await window.CrazyGames.SDK.init();
          this.ready = true;
          this.track('sdk_init', { env: this.env });
          return this.env;
        } catch (err) {
          console.warn('[RoninPlatform] CrazyGames init fallback:', err);
        }
      }

      // 2. Detect Poki SDK
      if (window.PokiSDK && typeof window.PokiSDK.init === 'function') {
        try {
          this.env = 'poki';
          await window.PokiSDK.init();
          this.ready = true;
          if (typeof window.PokiSDK.gameLoadingFinished === 'function') {
            window.PokiSDK.gameLoadingFinished();
          }
          this.track('sdk_init', { env: this.env });
          return this.env;
        } catch (err) {
          // Adblock still lets Poki game run cleanly
          this.ready = true;
          return this.env;
        }
      }

      // 3. Detect Capacitor (Google Play / iOS wrapper)
      if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
        this.env = 'capacitor';
        this.ready = true;
        this.track('sdk_init', { env: this.env });
        return this.env;
      }

      // 4. Standalone Web / PWA fallback
      this.env = 'web';
      this.ready = true;
      return this.env;
    }

    getEnvironment() {
      return this.env;
    }

    getEnvironmentLabel() {
      return {
        crazygames: 'CrazyGames SDK',
        poki: 'Poki SDK',
        capacitor: 'Mobile App (Capacitor)',
        web: 'Standalone Web / PWA'
      }[this.env];
    }

    track(eventName, payload = {}) {
      if (typeof this.onEvent === 'function') {
        try {
          this.onEvent(eventName, { env: this.env, ...payload });
        } catch (_) {}
      }
      // Keep clean console hook disabled in prod unless debug enabled
      if (window.RONIN_DEBUG_ANALYTICS) {
        console.info('[RoninAnalytics]', eventName, payload);
      }
    }

    gameplayStart() {
      if (this.gameplayActive) return;
      this.gameplayActive = true;
      try {
        if (this.env === 'crazygames') {
          window.CrazyGames.SDK.game.gameplayStart();
        } else if (this.env === 'poki') {
          window.PokiSDK.gameplayStart();
        }
      } catch (_) {}
      this.track('gameplay_start');
    }

    gameplayStop() {
      if (!this.gameplayActive) return;
      this.gameplayActive = false;
      try {
        if (this.env === 'crazygames') {
          window.CrazyGames.SDK.game.gameplayStop();
        } else if (this.env === 'poki') {
          window.PokiSDK.gameplayStop();
        }
      } catch (_) {}
      this.track('gameplay_stop');
    }

    happyTime() {
      try {
        if (this.env === 'crazygames') {
          window.CrazyGames.SDK.game.happytime();
        }
      } catch (_) {}
      this.track('happy_time');
    }

    setAudioPaused(paused) {
      if (typeof this.onPauseAudio === 'function') {
        try {
          this.onPauseAudio(Boolean(paused));
        } catch (_) {}
      }
    }

    /** Interstitial break (between finished games — never mid-move) */
    async showInterstitial() {
      if (this.adBusy) return false;
      if (this.env === 'web') return false;

      this.adBusy = true;
      const wasActive = this.gameplayActive;
      if (wasActive) this.gameplayStop();
      this.setAudioPaused(true);

      try {
        if (this.env === 'crazygames') {
          await new Promise((resolve) => {
            window.CrazyGames.SDK.ad.requestAd('midgame', {
              adStarted: () => {},
              adFinished: () => resolve(true),
              adError: () => resolve(false)
            });
          });
          return true;
        }
        if (this.env === 'poki') {
          await window.PokiSDK.commercialBreak(() => {});
          return true;
        }
        if (this.env === 'capacitor' && window.RoninMobileAds?.showInterstitial) {
          return Boolean(await window.RoninMobileAds.showInterstitial());
        }
      } catch (_) {
        return false;
      } finally {
        this.setAudioPaused(false);
        this.adBusy = false;
        this.track('ad_interstitial');
      }
      return false;
    }

    /**
     * Rewarded video break (for Slice / Revive / Upgrade).
     * Returns true if the player earned the reward, false otherwise.
     */
    async showRewarded(reason = 'powerup') {
      if (this.adBusy) return false;
      this.adBusy = true;
      const wasActive = this.gameplayActive;
      if (wasActive) this.gameplayStop();
      this.setAudioPaused(true);

      try {
        if (this.env === 'crazygames') {
          const earned = await new Promise((resolve) => {
            window.CrazyGames.SDK.ad.requestAd('rewarded', {
              adStarted: () => {},
              adFinished: () => resolve(true),
              adError: () => resolve(false)
            });
          });
          this.track('ad_rewarded', { reason, earned });
          return earned;
        }

        if (this.env === 'poki') {
          const earned = await window.PokiSDK.rewardedBreak(() => {});
          this.track('ad_rewarded', { reason, earned: Boolean(earned) });
          return Boolean(earned);
        }

        if (this.env === 'capacitor' && window.RoninMobileAds?.showRewarded) {
          const earned = Boolean(await window.RoninMobileAds.showRewarded(reason));
          this.track('ad_rewarded', { reason, earned });
          return earned;
        }

        // Standalone / local preview fallback: no real ad SDK attached
        // Grant cleanly so power-ups can be tested end-to-end before portal upload.
        this.track('ad_rewarded_preview', { reason, earned: true });
        return true;
      } catch (_) {
        return false;
      } finally {
        this.setAudioPaused(false);
        if (wasActive) this.gameplayStart();
        this.adBusy = false;
      }
    }
  }

  window.RoninPlatform = new PlatformBridge();
})(window);
