# Finger Fight

Finger Fight is a camera-input fighting game for Android and the web. The controller is in [js/main.js](js/main.js). Camera capture and MediaPipe are in [js/hands.js](js/hands.js). Round scoring is in [js/logic.js](js/logic.js). The Android shell bundles the web application with Capacitor.

Private live matches use the bundled PeerJS client for signalling and WebRTC data channels for gameplay and pictures. Cloudflare supplies temporary TURN credentials and handles accounts, friends, invitations, asynchronous games and confirmed result transcripts. Live rounds and private recovery checkpoints are client-owned. The deployed Worker cannot reconcile divergent live snapshots.

- [Handoff and fault matrix](HANDOFF.md)
- [Multiplayer architecture](MULTIPLAYER.md)
- [Project decisions](DECISIONS.md)
- [Android build and signing](ANDROID.md)

Run the application suite with `npm test`. See the handoff for the separately runnable native WebRTC campaign and deployed relay checks.
