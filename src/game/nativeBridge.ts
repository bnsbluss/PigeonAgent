export interface NativeAndroidWindowLike {
  PigeonAndroid?: {
    exitApp?: () => void;
  };
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      App?: {
        exitApp?: () => void | Promise<void>;
        addListener?: (
          eventName: string,
          listenerFunc: (event: { canGoBack?: boolean }) => void,
        ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
      };
    };
  };
  navigator?: {
    app?: {
      exitApp?: () => void;
    };
  };
}

function resolveWindow(win?: NativeAndroidWindowLike): NativeAndroidWindowLike | null {
  if (win) return win;
  if (typeof window === 'undefined') return null;
  return window as unknown as NativeAndroidWindowLike;
}

/**
 * Returns true when running inside the packaged Android APK WebView
 * (via custom MainActivity PigeonAndroid JS bridge or Capacitor native runtime).
 */
export function isNativeAndroidApp(win?: NativeAndroidWindowLike): boolean {
  const w = resolveWindow(win);
  if (!w) return false;
  if (typeof w.PigeonAndroid?.exitApp === 'function') return true;
  if (w.Capacitor?.isNativePlatform?.() === true) return true;
  if (w.Capacitor?.getPlatform?.() === 'android') return true;
  if (typeof w.Capacitor?.Plugins?.App?.exitApp === 'function') return true;
  return false;
}

/**
 * Truly closes and exits the Android application process when running inside Android APK.
 * Priority:
 *  1. Custom MainActivity.java @JavascriptInterface `window.PigeonAndroid.exitApp()`
 *     (calls finishAndRemoveTask + finishAffinity + killProcess on UI thread)
 *  2. Capacitor `@capacitor/app` plugin `Capacitor.Plugins.App.exitApp()`
 *  3. Legacy Cordova/WebView `navigator.app.exitApp()`
 * Returns true if a native exit call was dispatched, or false on regular desktop/mobile web.
 */
export function exitNativeAndroidApp(win?: NativeAndroidWindowLike): boolean {
  const w = resolveWindow(win);
  if (!w) return false;

  if (typeof w.PigeonAndroid?.exitApp === 'function') {
    try {
      w.PigeonAndroid.exitApp();
      return true;
    } catch {
      // Fall through to Capacitor App plugin
    }
  }

  if (typeof w.Capacitor?.Plugins?.App?.exitApp === 'function') {
    try {
      void w.Capacitor.Plugins.App.exitApp();
      return true;
    } catch {
      // Fall through to legacy bridge
    }
  }

  if (typeof w.navigator?.app?.exitApp === 'function') {
    try {
      w.navigator.app.exitApp();
      return true;
    } catch {
      // Ignore
    }
  }

  return false;
}
