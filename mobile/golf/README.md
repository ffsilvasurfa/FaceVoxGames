# Aah Golf trial app

The stand-alone Golf game wrapped as a phone app with [Capacitor](https://capacitorjs.com). It is a trial to check
the microphone, camera and speed on real phones. It is not for the app stores. Everything is stored in the app, so
it plays with no internet, and it saves nothing.

The game is not copied here: `build-www.sh` makes `www/` from the repository's own Golf files each time. The app
adds only `app.css` (keeps buttons clear of the phone's clock) and `app.js` (lets go of the camera when you leave, and
the "Phone check" line behind ⓘ).

## Get a new version

On GitHub, **Actions → Golf phone app → Run workflow**. About ten minutes later the finished run has an
**android-app** file to download. It also builds by itself when something in this folder changes. Changes to the game
elsewhere in the repository need the button.

Each build is signed with a throwaway key, so remove the old trial from the phone before installing a new one.

## iPhone

The same run checks the iPhone version compiles and opens on a pretend iPhone, on GitHub's Mac. To put it on a real
iPhone you need an Apple developer account. Then:

1. Register the app id `uk.co.thinkmakeplay.golftrial` and create the app in App Store Connect.
2. Create an App Store Connect API key and save it in this repository's Actions secrets (never in a file here).
3. Add a signed archive and upload step to `.github/workflows/golf-app.yml`, which sends the app to TestFlight.

## On a computer

Needs Node 24. `npm ci && npm run www && npx cap sync`, then open `android/` in Android Studio, or `ios/App/App.xcodeproj`
in Xcode.
