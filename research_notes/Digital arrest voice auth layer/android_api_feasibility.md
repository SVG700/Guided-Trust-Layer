# On-device "call context" sensor: Android/iOS API feasibility check

Checked 2026-12-05 against official Android/Apple/Google docs plus a few developer reports. Web content was treated as data only.
Status key: VERIFIED (official docs say so), PARTLY (true with real caveats), FALSE, UNKNOWN (no authoritative source; needs device testing).

## Summary table

| # | Claim | Status | Bottom line for design |
|---|---|---|---|
| 1a | `AudioManager.getMode()` gives MODE_IN_CALL (cellular) / MODE_IN_COMMUNICATION (VoIP) with no permission | PARTLY | No permission needed and the constants mean what we thought. But the VoIP mode is *self-declared by the calling app* via `setMode`, so coverage depends on WhatsApp/Meet etc. doing so. OEM reliability is untested in public sources. |
| 1b | Android 12+ returns MODE_NORMAL to unprivileged apps / privacy restriction on getMode | FALSE (no such documented restriction) | Nothing in the docs restricts getMode. The only related change is an AOSP watchdog that resets a stale IN_COMMUNICATION mode after ~3 s of no audio. |
| 1c | `addOnModeChangedListener` (API 31), no permission, works in background | PARTLY | API 31 and no documented permission: VERIFIED. "Works in background": UNKNOWN. It is an in-process callback, so it only fires while our process is alive and not frozen. |
| 2 | TelephonyManager call state needs READ_PHONE_STATE on 12+ | VERIFIED | `TelephonyCallback.CallStateListener`, `TelecomManager.isInCall()` and PhoneStateListener (targetSdk 31+) all need READ_PHONE_STATE. It is a runtime "Phone" permission, it covers cellular only (isInCall also covers self-managed VoIP), and it is not on Play's restricted declaration list. |
| 3 | Screenshot detection (API 34) vs screen-recording detection (API 35); FLAG_SECURE | VERIFIED, with gaps | `addScreenRecordingCallback` (API 35) sees MediaProjection capture of our UID's activities, which includes WhatsApp/Meet full-screen share. It misses scrcpy, adb `screenrecord` and pre-launch recording unless the return value is checked. FLAG_SECURE is the real mitigation. |
| 4 | Enabled accessibility services + install source | PARTLY | Listing enabled services needs no permission. `getInstallSourceInfo` throws for packages we cannot see, so we need a `<queries>` entry or QUERY_ALL_PACKAGES. Better: Play Integrity `appAccessRiskVerdict` gives exactly this signal with no package visibility. |
| 5a | Android 16 blocks sideload-enable and accessibility grant during calls with non-contacts | VERIFIED | It is OS behavior, so we get it for free on Android 16. The Play Protect-disable block works on Android 6+. Scammers work around it with "hang up, enable, call back". |
| 5b | Public API/registration for Google's "in-call scam protection for financial apps" | PARTLY (closer to FALSE) | There is no public self-serve API for the screen-share warning. It is a partner pilot (UK, Brazil, India with GPay/Navi/Paytm, US). The separate "Verified Call" feature has a library (`play-services-fraudprotect` 16.0.0, Apr 2026), but access goes through an interest form for partnering banks. |
| 6a | iOS `CXCallObserver` sees calls incl. VoIP; foreground only | PARTLY | Apple: "any app can create a new CXCallObserver object to be notified of any calls activity on the system." It sees CallKit-integrated VoIP (WhatsApp uses CallKit outside China), but there are reports of missed WhatsApp video events. Callbacks only arrive while our app runs. |
| 6b | iOS `UIScreen.isCaptured` detects recording / screen share | PARTLY | It covers recording, mirroring and AirPlay. ReplayKit broadcast (how WhatsApp/Meet iOS screen share works) shows as system recording. It does not say who is capturing, and there are false positive/negative reports. Deprecated in the iOS 27 SDK in favor of `UITraitCollection.sceneCaptureState` (iOS 17+). |
| 7 | Capacitor plugin can expose all this to the web layer | VERIFIED | Use `@CapacitorPlugin`/`@PluginMethod`/`notifyListeners`. A WebView cannot reach any of these APIs directly. FLAG_SECURE applies to the whole Activity (all-or-nothing for the WebView). |
| 8 | Play Integrity / Key Attestation to sign a small on-device attestation | VERIFIED (feasible) | Play Integrity standard request with `requestHash` (≤500 bytes) binding a hash of the sensor snapshot and txn, decoded server-side only. Optionally add a Keystore key with an attestation challenge, verified server-side. Both prove the app and device are genuine, not that the sensor values are truthful. |

---

## 1. AudioManager mode

**Docs:** https://developer.android.com/reference/android/media/AudioManager#getMode() and #addOnModeChangedListener(java.util.concurrent.Executor,%20android.media.AudioManager.OnModeChangedListener)

- `getMode()` returns one of MODE_NORMAL, MODE_RINGTONE, MODE_IN_CALL, MODE_IN_COMMUNICATION, MODE_CALL_SCREENING, MODE_CALL_REDIRECT, MODE_COMMUNICATION_REDIRECT, MODE_ASSISTANT_CONVERSATION. The docs list no permission.
  - MODE_IN_CALL: "A telephony call is established."
  - MODE_IN_COMMUNICATION: "An audio/video chat or VoIP call is established."
  - MODE_CALL_REDIRECT / MODE_COMMUNICATION_REDIRECT: call audio is redirected to another device. **Treat these as "in call" too.** MODE_CALL_SCREENING also counts, and MODE_RINGTONE means "ringing".
- `addOnModeChangedListener(Executor, OnModeChangedListener)` was added in API 31 (reference HTML `data-version-added="31"`) and the docs list no permission.
- **The VoIP side is voluntary.** `setMode` docs say the mode is set by the app owning the call. MODE_IN_COMMUNICATION is only visible if WhatsApp/Meet/Telegram call `setMode(MODE_IN_COMMUNICATION)`. WebRTC-based apps normally do, but no official source confirms per-app behavior.
- **AOSP watchdog:** https://android.googlesource.com/platform/frameworks/base/+/4bd9165%5E%21/ removes an app from the mode-owner stack if it requests IN_COMMUNICATION and does not play or capture audio for about 3 s. This should not affect a live call, but a muted or held VoIP call might fall back to MODE_NORMAL. This is my inference; it needs testing.
- **OEM reliability (Samsung/Xiaomi/Oppo/Vivo/OnePlus): UNKNOWN.** No official or credible public test matrix exists. Forum reports describe Samsung/Xiaomi audio-mode quirks, but none show getMode lying. A GrapheneOS thread asks the question and has no answer. Commercial SDKs (Fingerprint "Active Call Detection": https://fingerprint.com/blog/product-update-active-call-detection/) claim no-permission detection of cellular and VoIP calls on both platforms, but do not disclose the API.
- **Claimed "Android 12+ returns MODE_NORMAL to apps without permission": FALSE.** No such restriction appears in the reference or in the behavior-change pages I checked.
- **Background:** the listener is an in-process callback. Android freezes cached apps, so do not rely on background delivery. Read `getMode()` synchronously at the moment of payment and subscribe while the payment screen is open.

**Design:** use `getMode()` at decision time, with the listener while the pay flow is visible, as the primary no-permission signal. Map {IN_CALL, CALL_REDIRECT, CALL_SCREENING} to cellular and {IN_COMMUNICATION, COMMUNICATION_REDIRECT} to VoIP. Treat MODE_NORMAL as "unknown", not "no call". Before claiming coverage, build a device test matrix (top 5 Indian OEMs × WhatsApp voice/video, Meet, Telegram, Skype, Signal).

## 2. Telephony call state

**Docs:** https://developer.android.com/reference/android/telephony/TelephonyCallback.CallStateListener ; https://developer.android.com/reference/android/telephony/PhoneStateListener#onCallStateChanged(int,%20java.lang.String) ; https://developer.android.com/reference/android/telecom/TelecomManager#isInCall() ; https://developer.android.com/reference/android/telephony/TelephonyManager#getCallState()

- `TelephonyManager.getCallState()` was deprecated in API 31, replaced by `getCallStateForSubscription()`, `TelephonyCallback.CallStateListener` or `TelecomManager.isInCall()`.
- `TelephonyCallback.CallStateListener.onCallStateChanged`: "Requires `Manifest.permission.READ_PHONE_STATE`". It reports telephony (mobile) calls only, for one subscription. That matters on dual-SIM phones.
- `PhoneStateListener.onCallStateChanged` (deprecated): "Requires Permission: READ_PHONE_STATE for applications targeting API level 31+".
- `TelecomManager.isInCall()` (API 21): requires READ_PHONE_STATE. It covers managed and **self-managed ConnectionService** calls, so it catches VoIP apps that integrate with Telecom. Whether WhatsApp uses a self-managed ConnectionService is UNKNOWN.
- Phone number access additionally requires READ_CALL_LOG, which is Play-restricted. **Do not request it.**
- **Play policy:** READ_PHONE_STATE is a normal runtime ("Phone") permission and is **not** in the Permissions Declaration Form list. That list covers SMS/Call Log and other restricted permissions: https://support.google.com/googleplay/android-developer/answer/9047303. We still need prominent disclosure, a Data safety entry, and to stay clear of IMEI/phone-number use. I found no official policy text specifically about payment apps.

**Design:** keep READ_PHONE_STATE as an *optional upgrade*, asked in context ("let us warn you if someone is on a call while you pay"). It is not required, because getMode already covers the core signal without permission. If granted, use `TelecomManager.isInCall()` for cross-checking.

## 3. Screenshot / screen-recording detection

**Docs:** https://developer.android.com/about/versions/14/features/screenshot-detection ; https://developer.android.com/about/versions/15/features (Screen recording detection) ; https://developer.android.com/reference/android/view/WindowManager#addScreenRecordingCallback(java.util.concurrent.Executor,%20java.util.function.Consumer%3Cjava.lang.Integer%3E)

| API | Level | Permission | Detects | Misses |
|---|---|---|---|---|
| `Activity.registerScreenCaptureCallback` | 34 | `DETECT_SCREEN_CAPTURE` (install-time) | Hardware-button screenshots while the activity is visible. The system shows a toast. | ADB/instrumentation screenshots, recordings, screen sharing |
| `WindowManager.addScreenRecordingCallback` | 35 | `DETECT_SCREEN_RECORDING` (install-time) | When our UID's activities become visible or invisible in a screen recording. The return value gives the initial state. | Per Guardsquare: scrcpy, `/system/bin/screenrecord` (adb); hardware screenshots |

- **MediaProjection screen sharing during WhatsApp/Meet calls:** these use MediaProjection, which Guardsquare reports is detected (https://guardsquare.com/blog/android-15-screen-spying-protection). The callback is per-UID visibility, so if the user shares only a single other app (Android 14+ app-screen-sharing), we correctly read "not visible". Status: PARTLY (third-party confirmation, not explicit in Google docs).
- **Bypass:** recording started before our app launches only shows up if we read the **return value** of `addScreenRecordingCallback`. Re-check on every `onStart`.
- **FLAG_SECURE** (`WindowManager.LayoutParams.FLAG_SECURE`): content is excluded from screenshots and non-secure displays, which includes MediaProjection captures and shares. It is the strongest mitigation and works on all API levels. In Capacitor it blanks the *whole* WebView.

**Design:** on API 35+, use the recording callback for the "screen being shared" signal. On older devices, just set FLAG_SECURE on the pay/PIN screens (UPI PIN entry in NPCI's common library is already secured). For API < 35, the Play Integrity `UNKNOWN_CAPTURING` verdict is a usable substitute (see 4).

## 4. Accessibility services and install source

**Docs:** https://developer.android.com/reference/android/view/accessibility/AccessibilityManager#getEnabledAccessibilityServiceList(int) ; https://developer.android.com/reference/android/content/pm/PackageManager#getInstallSourceInfo(java.lang.String) ; https://developer.android.com/training/package-visibility/automatic ; https://support.google.com/googleplay/android-developer/answer/10158779 ; https://developer.android.com/google/play/integrity/verdicts (App access risk)

- `getEnabledAccessibilityServiceList(FEEDBACK_ALL_MASK)` needs no permission.
- `getInstallSourceInfo(pkg)` (API 30) throws `NameNotFoundException` "if the given package name is not available to the caller". Accessibility service packages are **not** on the automatically visible list. `getPackageSource()` (API 33) returns PACKAGE_SOURCE_STORE / LOCAL_FILE / DOWNLOADED_FILE / OTHER / UNSPECIFIED.
- To see those packages without QUERY_ALL_PACKAGES, add a `<queries><intent><action android:name="android.accessibilityservice.AccessibilityService"/></intent></queries>` entry. This is standard intent-based visibility; it is my inference and **needs a device test**.
- QUERY_ALL_PACKAGES policy allows banking/wallet apps broad visibility "solely for security-based purposes", but Google steers developers toward alternatives.
- **Better alternative: Play Integrity `environmentDetails.appAccessRiskVerdict`** (opt-in in Play Console, Android 6+). It returns KNOWN_/UNKNOWN_ {INSTALLED, CAPTURING, CONTROLLING, OVERLAYS}, where UNKNOWN means not from Play or the system image. It excludes verified accessibility tools, so TalkBack does not trigger it. It needs no permission and no package visibility, and the server receives it already Google-signed. It is empty on untrusted devices or for unlicensed installs.

**Design:** use appAccessRiskVerdict as the primary signal ("non-Play app can control or see the screen"). Optionally run a local check (enabled services + `<queries>` + getInstallSourceInfo) for instant UI. Avoid QUERY_ALL_PACKAGES.

## 5. Android OS in-call protections and Google's financial-app pilot

**Docs:** https://blog.google/security/whats-new-in-android-security-privacy-2025/ ; https://blog.google/security/android-expands-pilot-in-call-scam-protection-financial-apps/ (Dec 3 2025) ; https://blog.google/security/whats-new-in-android-security-privacy-2026/ ; https://developers.google.com/android/guides/releases#april_29_2026

- During calls with **non-contacts**, Android 16 blocks first-time sideloading from a browser or messaging app and blocks granting accessibility. Blocking the Play Protect disable works on Android 6+. Services enabled *before* the call keep working. Known workaround: hang up, change the setting, call back.
- The financial-app screen-share warning is for Android 11+. It triggers when a user opens a *participating* app while screen sharing on a call with an unsaved number, and adds a warning, a one-tap end call, and a 30 s pause. Pilots run in the UK (most major banks), Brazil, India (Google Pay, Navi, Paytm) and the US (from Dec 2025). **There is no public opt-in API or registration**; it is partner-only.
- Verified financial calls (2026, Android 11+) use the `com.google.android.gms:play-services-fraudprotect:16.0.0` library, released Apr 2026, to "integrate with the Verified Call feature for partnering banks". Access is through an expression-of-interest form. This verifies *bank-originated* calls and does not give apps call context.

**Design:** do not count on Google's pilot; our sensor must work without it. It is worth applying to both programs once a bank or PSP partner exists. Mention the Android 16 protections as complementary in the pitch, not as our feature.

## 6. iOS

**Docs:** https://developer.apple.com/documentation/callkit/cxcallobserver ; https://developer.apple.com/documentation/uikit/uiscreen/iscaptured ; https://developer.apple.com/documentation/uikit/uitraitcollection/scenecapturestate ; forum reports https://developer.apple.com/forums/thread/674625 , https://developer.apple.com/forums/thread/817446 , https://developer.apple.com/forums/thread/693036

- `CXCallObserver` (iOS 10+) needs no permission. Apple says "any app can create a new CXCallObserver object to be notified of any calls activity on the system", which includes CallKit VoIP. Caveats:
  - It is foreground/running only; there is no background mode for observing.
  - There are reports of missed WhatsApp video call events.
  - Since iOS 17, `hasConnected` can be true for declined calls.
  - CallKit is unavailable in China.
  - It does not reveal the caller.
- `UIScreen.isCaptured` (iOS 11+) is true when "the system is actively recording, mirroring, or using AirPlay". ReplayKit broadcast extensions (screen share in Meet, WhatsApp, Zoom) count as system recording, which matches developer reports. It cannot tell which app is capturing. Reported bugs: stuck true after reboot, false while a Live Activity is expanded (iOS 26). It is **deprecated** in the iOS 27 SDK; use `UITraitCollection.sceneCaptureState` (iOS 17+) instead.

**Design:** iOS parity is possible for "on a call" and "screen captured" at payment time. Use `.isCaptured` with a `sceneCaptureState` fallback, and treat it as a hint, not proof.

## 7. Capacitor

**Docs:** https://capacitorjs.com/docs/plugins/android

- A custom plugin (`extends Plugin`, `@CapacitorPlugin(permissions = {@Permission(alias="phone", strings={READ_PHONE_STATE})})`) exposes `@PluginMethod getCallContext(call)` with `call.resolve(JSObject)`, and pushes changes with `notifyListeners("callContextChanged", data)`. JS subscribes with `addListener`.
- Activity-scoped APIs (`registerScreenCaptureCallback`, `addScreenRecordingCallback` needs a UiContext, FLAG_SECURE) use `getActivity()`. Capacitor has a single `BridgeActivity`, so register in `handleOnStart`/`handleOnStop`.
- **WebView limitation:** none of these signals are reachable from JS/Web APIs. Everything must be native. FLAG_SECURE cannot be applied per DOM element. This repo already has a native `MainActivity.java` (`web/android/app/src/main/java/in/guidedtrust/demo/MainActivity.java`) to hang it on.

## 8. Signing an on-device attestation

**Docs:** https://developer.android.com/google/play/integrity/standard ; https://developer.android.com/google/play/integrity/verdicts ; https://developer.android.com/privacy-and-security/security-key-attestation

- **Play Integrity standard request:** call `prepareIntegrityToken` once, then `request()` with `setRequestHash(sha256(snapshot || txnId))`. The requestHash can be at most 500 bytes and is returned verbatim inside the signed verdict. Tokens are decrypted on the server via `decodeIntegrityToken` and have built-in replay protection. Preparing typically takes a few seconds, and Google recommends a 1 min timeout. It needs the Play Store and a Play-licensed install, so sideloaded demo APKs get degraded verdicts.
- **Key Attestation:** generate a Keystore key with `setAttestationChallenge(serverNonce)`, sign the snapshot, and send the cert chain to the server. Verify against Google roots (a new ECDSA root started signing on Feb 1 2026) and the revocation list at https://android.googleapis.com/attestation/status. Google recommends its Kotlin library https://github.com/android/keyattestation. Hardware attestation is reliable on devices launched with Android 8+, and Android 16 launch devices use RKP-only keys.
- **Limit:** both prove the request came from our genuine app on a genuine device. **Neither proves the sensor values are honest** on a rooted or hooked device; Play Integrity `deviceIntegrity` partly covers that.

**Design:** a Play Integrity token with requestHash = hash(callContext JSON + payment intent id) is enough. Add Key Attestation only if a bank partner demands non-Google verification.

---

## Required fallbacks (one list)
1. MODE_NORMAL means "unknown", not "safe". Never show a "no call detected, you're safe" message.
2. If READ_PHONE_STATE is denied, use getMode only. If getMode fails on an OEM, fall back to user self-report ("Is someone on the phone telling you to pay?").
3. On API < 35, there is no recording callback: use FLAG_SECURE plus Play Integrity CAPTURING. On API < 34, there is no screenshot callback: use FLAG_SECURE.
4. Use Play Integrity appAccessRisk in place of QUERY_ALL_PACKAGES. Sideloaded or non-Play installs get no verdict and should be labeled "unverified".
5. On iOS, sample on the payment screen only. There is no background observation.

## Not verified / needs a device lab
- getMode values during WhatsApp/Meet/Telegram/Signal voice and video calls on Samsung, Xiaomi, Oppo, Vivo and OnePlus (Android 12 to 16), and on held or muted calls.
- Whether the `<queries>` accessibility-intent filter makes enabled services visible to `getInstallSourceInfo`.
- Whether WhatsApp Android registers a self-managed ConnectionService (decides whether `isInCall` catches it).
- Whether `addScreenRecordingCallback` fires for WhatsApp/Meet in-call screen share on each OEM.
