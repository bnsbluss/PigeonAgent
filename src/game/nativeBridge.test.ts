import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type NativeAndroidWindowLike,
  exitNativeAndroidApp,
  isNativeAndroidApp,
} from './nativeBridge.ts';

test('isNativeAndroidApp detects MainActivity bridge, Capacitor native, and regular web', () => {
  assert.equal(isNativeAndroidApp({}), false);
  assert.equal(
    isNativeAndroidApp({ PigeonAndroid: { exitApp: () => {} } }),
    true,
  );
  assert.equal(
    isNativeAndroidApp({ Capacitor: { isNativePlatform: () => true } }),
    true,
  );
  assert.equal(
    isNativeAndroidApp({ Capacitor: { Plugins: { App: { exitApp: () => {} } } } }),
    true,
  );
});

test('exitNativeAndroidApp prioritizes PigeonAndroid bridge, falls back to Capacitor App, and returns false on web', () => {
  const calls: string[] = [];

  const withCustomBridge: NativeAndroidWindowLike = {
    PigeonAndroid: {
      exitApp: () => calls.push('pigeon_android'),
    },
    Capacitor: {
      Plugins: {
        App: {
          exitApp: () => {
            calls.push('capacitor_app');
          },
        },
      },
    },
  };
  assert.equal(exitNativeAndroidApp(withCustomBridge), true);
  assert.deepEqual(calls, ['pigeon_android']);

  calls.length = 0;
  const withCapacitorOnly: NativeAndroidWindowLike = {
    Capacitor: {
      Plugins: {
        App: {
          exitApp: () => {
            calls.push('capacitor_app');
          },
        },
      },
    },
  };
  assert.equal(exitNativeAndroidApp(withCapacitorOnly), true);
  assert.deepEqual(calls, ['capacitor_app']);

  assert.equal(exitNativeAndroidApp({}), false);
});
