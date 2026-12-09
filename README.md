# TutorConnect Mobile

The Android and iOS app for TutorConnect, the tuition-centre platform. It talks to the same Django backend as the web app and supports all five roles: Admin, Sales, Coordinator, Tutor and Student.

Built with Expo (SDK 58), React Native 0.88, TypeScript and expo-router.

## Getting the app on your phone

GitHub Actions builds both apps on every push to `main`. To run a build by hand, go to **Actions → Build apps → Run workflow**.

When a build finishes, it appears under **Releases** as `TutorConnect build N`, and the newest one is marked **Latest**. The Android APK always has the same file name, so this link downloads the newest build and is the one the website uses:

<https://github.com/Aditya-Naresh/TutorConnect-mobileapp/releases/latest/download/TutorConnect.apk>

Each release includes:

| File | Platform | How to install |
| --- | --- | --- |
| `TutorConnect.apk` | Android | Open the release page on the phone, download the APK and tap it. Android will ask you to allow installs from your browser the first time. |
| `TutorConnect-N-unsigned.ipa` | iOS | See below. |

The same files are also attached to each workflow run as artifacts.

### Installing on iPhone

Apple only lets an iPhone run apps that are signed. The CI builds an **unsigned** `.ipa`, because signing needs Apple credentials. To install it for free:

1. Install [Sideloadly](https://sideloadly.io) (Windows/macOS) or [AltStore](https://altstore.io) on a computer, and connect the iPhone with a cable.
2. Drag the `.ipa` into Sideloadly and sign in with your Apple ID. It signs the app with that Apple ID and installs it.
3. On the iPhone, go to **Settings → General → VPN & Device Management** and trust your Apple ID.
4. On iOS 16 and later, turn on **Settings → Privacy & Security → Developer Mode**.

With a free Apple ID the app stops opening after 7 days. Re-sideload it to renew. A paid Apple Developer account ($99/year) lifts that limit and lets you distribute through TestFlight instead.

## Configuration

These values are built into the app when it's built:

| Variable | Default | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SERVER_URL` | `https://tutorconnect-backend-p8dk.onrender.com` | Backend address. The REST API is at `/api` and websockets at `/ws`. |
| `EXPO_PUBLIC_WEBSOCKET_URL` | derived from the server URL | Override the websocket base if needed. |
| `EXPO_PUBLIC_ICE_SERVERS` | Google STUN | JSON list of STUN/TURN servers for video calls (same format as the web app). |
| `EXPO_PUBLIC_DEMO_OPEN_ROOMS` | `true` | **Temporary.** Lets tutor and student join a scheduled session's room before the tutor presses Start. |

- **Local builds:** copy `.env.example` to `.env`.
- **CI builds:** set them as repository variables under **Settings → Secrets and variables → Actions → Variables**. The workflow falls back to the defaults above.

The Render free tier sleeps when idle, so the first sign-in after a quiet period can take up to a minute.

## Features by role

| | Admin | Sales | Coordinator | Tutor | Student |
| --- | :-: | :-: | :-: | :-: | :-: |
| Role dashboard | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create accounts (invite email) | all roles | students | | | |
| Students, tutors, staff; assign tutors | ✓ | ✓ | view | | |
| Sessions: schedule, start, cancel, summary | view/cancel | | view/cancel | ✓ | view/cancel |
| Live room: video call + shared whiteboard | | | | ✓ | ✓ |
| Tests: build, take with a timer, auto-marked review | view | | view | ✓ | ✓ |
| Notes with files and links | ✓ | | ✓ | ✓ | view |
| Exam papers: upload and review | ✓ | | ✓ | ✓ | upload |
| Performance reports and charts | ✓ | | ✓ | ✓ | own |
| Fees: add, generate monthly, move due date, mark paid, remind | ✓ | | ✓ | | own |
| Chat with attachments, live notifications | ✓ | ✓ | ✓ | ✓ | ✓ |
| Profile, photo, password; subjects and certificates (tutors) | ✓ | ✓ | ✓ | ✓ | ✓ |

The video room is wire-compatible with the web app. A tutor on the phone can call a student on the web, and the other way round, using the same signalling at `/ws/session/<id>/`.

Invite and password-reset emails link to the web app. Users set their password there, then sign in on the phone.

## Project layout

```
src/
  app/                  expo-router screens (file = route; paths match the web app)
    (auth)/             login, forgot password
    (app)/(tabs)/       Home, Sessions, Tests, Students, Messages, More (shown per role)
    (app)/...           sessions/[id], sessions/[id]/room, tests, notes, exam-papers,
                        fees, performance, users, chat/[userId], notifications, profile
  components/           UI kit (ui.tsx), form pickers (forms.tsx), charts, whiteboard…
  lib/                  API client, TanStack Query hooks, types, sockets, theme
  store/auth.ts         session (tokens in the OS keychain/keystore)
.github/workflows/build.yml   CI: typecheck, lint, Android APK, iOS IPA, release
```

`lib/types.ts`, `lib/queries.ts` and `lib/useSocket.ts` are ported from the web app. Keep them in step when the API changes.

## Developing locally (optional)

You don't need this to get builds; CI handles that.

The app uses native modules (WebRTC), so it runs in a development build rather than Expo Go.

```bash
npm install
cp .env.example .env
npx tsc --noEmit && npx expo lint   # checks CI runs
npx expo run:android                # needs Android Studio + a device or emulator
npx expo run:ios                    # macOS + Xcode only
```

Against a local backend, set `EXPO_PUBLIC_SERVER_URL` to your computer's LAN IP, for example `http://192.168.1.10:8000`, and run Django on `0.0.0.0:8000`.
