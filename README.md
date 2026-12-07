# expo-speech: speech is dead after the Android activity is recreated

Minimal reproduction for expo-speech 58.0.4 (Expo SDK 58, React Native 0.88.1) on Android.

## The bug

`SpeechModule` shuts the `TextToSpeech` engine down in `OnActivityDestroys`, but the engine is a `by lazy` property and `ttsState` stays `READY`. When the activity is destroyed and recreated while the JS runtime keeps running (low memory, "Don't keep activities", the system reclaiming a backgrounded activity), every later call goes to the shut-down engine:

- `Speech.speak()` plays nothing and fires no callbacks (`onStart`, `onDone`, `onError`); logcat shows `speak failed: not bound to TTS engine`.
- `Speech.getAvailableVoicesAsync()` rejects with `Unable to get voices`.
- `Speech.speak()` with a `voice` option rejects natively with
  `java.lang.NullPointerException: Attempt to invoke virtual method 'java.lang.Class java.lang.Object.getClass()' on a null object reference`
  (`TextToSpeech.getVoices()` returns null when unbound). `speak()` in JS does not return or catch the native promise, so it is an unhandled rejection the app cannot handle.

It stays broken until the process is restarted. We see this in production (Sentry) on Samsung devices.

## Steps

1. `npm install`
2. `npx expo run:android --variant release` on a device or emulator.
3. On the device, enable Developer options › **Don't keep activities**.
4. Tap **Speak with voice**: speech plays, the log shows `onStart` and `onDone`.
5. Press Home, then reopen the app from the launcher. The activity is recreated; the JS runtime is the same.
6. Tap **Speak with voice** again: no speech, no callbacks, and the on-screen log shows
   `UNHANDLED REJECTION: Call to function 'ExpoSpeech.speak' has been rejected. → Caused by: java.lang.NullPointerException ...`.
   **Speak** (no voice) is silent with no callbacks.

## Suggested fix

[`fix/expo-speech-rebind-after-activity-destroy.patch`](fix/expo-speech-rebind-after-activity-destroy.patch): in `OnActivityDestroys`, shut the engine down, forget the instance and set `ttsState` back to `PENDING`, so the next call binds a fresh engine (the `by lazy` property becomes a getter that creates the engine when there is none). The init callback ignores engines that were already replaced, and the delayed utterance and voice queues are drained instead of iterated, so a later engine does not replay them.

Verified on a Samsung SM-G715FN (Android 13, Samsung TTS): with the patch, step 6 speaks and fires `onStart` / `onDone` for both buttons.

To try it here, apply the patch to `node_modules/expo-speech` (paths are relative to the expo repo, strip `packages/`) and rebuild. `package.json` sets `expo.autolinking.android.buildFromSource: ["expo-speech"]` so the module is compiled from source instead of the prebuilt AAR.
