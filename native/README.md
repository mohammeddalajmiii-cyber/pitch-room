# Pitch Room phone app (Android and iPhone)

A private app for the team. It opens the live Pitch Room site
(https://mohammeddalajmiii-cyber.github.io/pitch-room/), so every site update reaches the app
without building it again. It has the torch icon and a Graphite launch screen.

Built with Capacitor 8. Nothing here is listed in any app store, and nothing here costs money.

## What works in the app, and what doesn't

- **Sign-in:** Google doesn't allow its sign-in page inside apps, so the app uses the phone's own
  Google sign-in and passes the result to Firebase. This needs the one-time Firebase setup below.
- **Everything else on the site:** works the same as in the browser.
- **Alerts:** don't work inside the app yet. Phone apps need their own alert system (Firebase Cloud
  Messaging), and on iPhone that also needs a paid Apple account. People who want alerts can keep
  using Pitch Room from the Home Screen (Chrome on Android, Safari on iPhone), where alerts work today.
- **Keyboard on iPhone:** the app hides the bar with arrows and a check mark that iPhone shows above the
  keyboard. A website or Home Screen web app can't hide it; only an app can.
- **Offline:** if the phone has no internet when the app opens, it shows a "can't connect" page with
  a Try again button.

## One-time Firebase setup (the admin does this once)

Firebase project: `the-office-ab723`.

**For Android**

1. Open the Firebase console, pick the project, then Project settings > General > Your apps > Add app > Android.
2. Package name: `com.ardentcreativestudios.pitchroom`. Nickname: Pitch Room Android.
3. SHA-1 fingerprint: the fingerprint of the app's signing key (Claude gives you this; it's not a secret).
4. Register the app. You don't need to download the config file or add the SDK; skip those steps.

Google can take a few minutes, sometimes a few hours, before sign-in in the app works.

**For iPhone**

1. Same place, Add app > Apple (iOS). Bundle ID: `com.ardentcreativestudios.pitchroom`.
2. Register the app, then download `GoogleService-Info.plist`.
3. Two values in that file are needed: `CLIENT_ID` and `REVERSED_CLIENT_ID`. They are public IDs, not
   secrets. Give them to Claude (or put them in yourself):
   - `CLIENT_ID` goes into `GOOGLE_IOS_CLIENT` in `src/app.js` (then run `python3 build.py`).
   - `REVERSED_CLIENT_ID` replaces `com.googleusercontent.apps.PUT-IOS-CLIENT-ID-HERE` in `ios/App/App/Info.plist`.

## Android: build and install

The Android app is built on GitHub (Actions tab > Android app) every time something in `native/`
changes on the `native-app` branch, or when someone presses Run workflow.

**Signing key.** Android only installs signed apps, and every version must be signed with the same
key, or phones refuse the update and Google sign-in stops working. The key must never be committed.
It lives in two places:

- the repo's Actions secrets: `ANDROID_KEYSTORE_BASE64` (the key file) and `ANDROID_KEYSTORE_PASSWORD`
  (Settings > Secrets and variables > Actions), and
- a backup copy kept by the admin somewhere safe, such as a password manager. If the key is lost,
  a new one has to be made, its SHA-1 added in Firebase, and everyone reinstalls once.

**Installing on a phone**

1. Open the download link for `pitch-room.apk` on the Android phone and download it.
2. Open the downloaded file. Android asks to allow installs from this source (Chrome or Files): allow it.
3. Tap Install. Play Protect may warn that the app is unknown; choose Install anyway.
4. Open Pitch Room and sign in with Google.

Updates: install the new APK the same way; it replaces the old one and keeps you signed in.

## iPhone: install free from a Mac

Apple only lets apps onto an iPhone through the App Store, TestFlight (both need the $99 a year
Apple Developer Program), or directly from Xcode on a Mac. With a free Apple ID the Xcode route
has these limits, from Apple's own membership page:

- the app stops opening after **7 days** and has to be installed again from the Mac;
- up to **3 devices** per Apple ID, and up to **3 apps** per device;
- up to **10 app IDs**, which also expire after 7 days;
- each iPhone has to be plugged into the Mac (or on the same Wi-Fi after the first time) to install.

So a free Apple ID covers at most three iPhones, reinstalled every week. For the rest of the team,
the Home Screen web app (Safari > Share > Add to Home Screen) is the simpler choice, and it gets alerts.

**What you need on the Mac:** Xcode 26 or newer (free, Mac App Store), Node.js 22 or newer
(free, nodejs.org), and the `native-app` branch of this repo.

1. In Terminal: `git clone -b native-app https://github.com/mohammeddalajmiii-cyber/pitch-room.git`
2. `cd pitch-room/native`
3. `npm install`
4. `npx cap sync ios`
5. `npx cap open ios` (Xcode opens the project).
6. In Xcode, click **App** in the left list, then the **Signing & Capabilities** tab. Under Team,
   choose Add an Account and sign in with your Apple ID; pick your name (Personal Team).
   If Xcode says the bundle ID is taken, change it to something like `com.yourname.pitchroom`
   (and use the same ID in Firebase).
7. Plug in the iPhone with a cable and tap Trust on the phone.
8. On the iPhone: Settings > Privacy & Security > Developer Mode > on, then restart when asked.
9. In Xcode's top bar, pick the iPhone as the run destination and press the Play button.
10. The first time, the iPhone says the developer isn't trusted: Settings > General >
    VPN & Device Management > your Apple ID > Trust.
11. Open Pitch Room and sign in with Google.

Every 7 days: plug the iPhone in again and press Play in Xcode.

## Changing the app itself

- App name, ID, live address: `capacitor.config.json`, then `npx cap sync`.
- Icon and launch screen: replace the images in `assets/`, then `npm run icons` and `npx cap sync`.
