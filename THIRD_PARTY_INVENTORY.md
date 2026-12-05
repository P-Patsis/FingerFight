# Finger Fight third-party dependency inventory

The game shells use an allowlist. npm/Gradle dependencies used by the toolchain
and Worker are listed separately from content delivered to players. Permissive
software licences allow commercial use subject to the original terms and notices.
This document does not grant a licence to Finger Fight source code or game assets.

| Component and version | Distribution and source | Terms and evidence |
| --- | --- | --- |
| MediaPipe Tasks Vision 0.10.14 | Android bundles npm ESM and WASM. Web requests pinned package via jsDelivr. | Apache-2.0 in upstream v0.10.14 LICENSE. Keep applicable notices and identify modifications to upstream files if any. The app changes the asset URL in its own wrapper. Full transitive WASM attribution is open. |
| Hand Landmarker full float16/1 | APK bundles Google task, web downloads the same pinned resource. Exact Android bundle SHA-256 is checked by tools/android-web.mjs. Task contains hand_detector.tflite and hand_landmarks_detector.tflite. | Google’s model-specific card linked from the Hand Landmarker guide identifies Apache-2.0 for the full model family. Keep the model attribution separate from the library licence. No model adjustment made. |
| PeerJS 1.5.5 | Vendored minified browser bundle shipped to Android and web, modified at the raw-message boundary. | Upstream tag/package MIT LICENSE. Retain copyright and text. |
| PeerJS browser dependencies | Upstream tag's lock lists eventemitter3 4.0.7, peerjs-js-binarypack 2.1.0, webrtc-adapter 9.0.1, sdp 3.2.0 and @msgpack/msgpack 2.8.0. The separate upstream MessagePack entry point is not exported by Finger Fight. | npm package notices checked and preserved. eventemitter3, BinaryPack and SDP are MIT, adapter BSD-3-Clause, MessagePack ISC. |
| Capacitor core and Android 8.6.0, app 8.1.2, browser 8.0.5, push-notifications 8.1.3 | Core bridge in debug/release APK and native plugins linked by Gradle. Web export uses browser APIs. | Installed upstream licence files retained, MIT. No library changes. CLI 8.6.0 is build-only. |
| AndroidX, Kotlin, Kotlinx, Firebase and Google Play services | Native Gradle runtime dependencies. Google Services plugin generates public Android client config when provided. | AndroidX/Kotlin/Kotlinx Apache-2.0, Firebase SDK code carries upstream terms. Google Play services binaries are governed by applicable Google Android SDK terms and include open-source notices for components. Package-level redistribution and notices review remains open for transitive Android binaries. |
| SimpleWebAuthn Server 14.0.3, webcrypto-web-push 2.0.0 | Worker bundles these packages and applicable dependencies via esbuild. Passkey frontend is project code using WebAuthn. | See backend lock and installed package metadata below. Worker is distributed separately from Android/Web game assets. |
| jsDelivr / Google model storage | Browser only fetches pinned MediaPipe script, WASM and model. SW caches exact assets. | Hosting is a service, game uses the licences of delivered files. Pinning reduces drift. APK uses local copies. |
| System fonts, platform emoji, icons | CSS system stack. No packaged font. Project launcher icons and glyph art. | OS fonts are supplied by the platform. No font redistribution. See asset provenance. |
| Cloudflare Workers/D1/Realtime, FCM, Google OAuth, PeerJS Cloud, Pages | Hosted services accessed using HTTPS or WebRTC. | Provider service terms apply. No backend provider source or credentials bundled. |

Authoritative evidence:
[MediaPipe source licence](https://github.com/google-ai-edge/mediapipe/blob/v0.10.14/LICENSE),
[Hand Landmarker guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker),
[Google model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf),
[PeerJS tag and lock](https://github.com/peers/peerjs/tree/v1.5.5),
[Capacitor](https://github.com/ionic-team/capacitor),
[AndroidX source](https://android.googlesource.com/platform/frameworks/support/),
[Firebase Android](https://github.com/firebase/firebase-android-sdk),
[Google SDK terms](https://developer.android.com/studio/terms),
[Google Play services notices](https://developers.google.com/android/guides/opensource).
Package metadata is evidence of a declared licence. Review actual upstream terms
before redistributing any component marked unresolved.

## npm lock inventory

Installed package licence declarations are shown when available. Lock entries
for optional or platform-specific libraries can be present without a local
installation. Capacitor's CLI dependency graph and esbuild binaries are build
inputs. Full published runtime dependency metadata is resolved by the locks.

### App and tooling

| Lock path | Version | Declared licence |
| --- | --- | --- |
| @capacitor/android | 8.6.0 | MIT |
| @capacitor/app | 8.1.2 | MIT |
| @capacitor/browser | 8.0.5 | MIT |
| @capacitor/cli | 8.6.0 | MIT |
| @capacitor/core | 8.6.0 | MIT |
| @capacitor/push-notifications | 8.1.3 | MIT |
| @ionic/cli-framework-output | 2.2.8 | MIT |
| @ionic/utils-array | 2.1.6 | MIT |
| @ionic/utils-fs | 3.1.7 | MIT |
| @ionic/utils-fs/node_modules/fs-extra | 9.1.0 | MIT |
| @ionic/utils-object | 2.1.6 | MIT |
| @ionic/utils-process | 2.1.12 | MIT |
| @ionic/utils-stream | 3.1.7 | MIT |
| @ionic/utils-subprocess | 3.0.1 | MIT |
| @ionic/utils-terminal | 2.3.5 | MIT |
| @isaacs/fs-minipass | 4.0.1 | ISC |
| @isaacs/nonrecursive-glob-match | 1.1.0 | BlueOak-1.0.0 |
| @mediapipe/tasks-vision | 0.10.14 | Apache-2.0 |
| @types/fs-extra | 8.1.5 | MIT |
| @types/node | 26.6.6 | MIT |
| @types/slice-ansi | 4.0.0 | MIT |
| @xmldom/xmldom | 0.9.12 | MIT |
| ansi-regex | 5.0.1 | MIT |
| ansi-styles | 4.3.0 | MIT |
| astral-regex | 2.0.0 | MIT |
| at-least-node | 1.0.0 | ISC |
| balanced-match | 4.0.4 | MIT |
| base64-js | 1.5.1 | MIT |
| big-integer | 1.6.52 | Unlicense |
| bplist-creator | 0.1.0 | MIT |
| bplist-parser | 0.3.2 | MIT |
| brace-expansion | 5.0.12 | MIT |
| buffer-crc32 | 0.2.13 | MIT |
| chownr | 3.0.0 | BlueOak-1.0.0 |
| color-convert | 2.0.1 | MIT |
| color-name | 1.1.4 | MIT |
| commander | 12.1.0 | MIT |
| cross-spawn | 7.1.2 | MIT |
| debug | 4.4.3 | MIT |
| define-lazy-prop | 2.0.0 | MIT |
| elementtree | 0.1.7 | Apache-2.0 |
| emoji-regex | 8.0.0 | MIT |
| env-paths | 2.2.1 | MIT |
| fd-slicer | 1.1.0 | MIT |
| fs-extra | 11.4.1 | MIT |
| glob | 14.0.7 | BlueOak-1.0.0 |
| graceful-fs | 4.2.11 | ISC |
| inherits | 2.0.4 | ISC |
| ini | 4.1.3 | ISC |
| is-docker | 2.2.1 | MIT |
| is-fullwidth-code-point | 3.0.0 | MIT |
| is-wsl | 2.2.0 | MIT |
| isexe | 2.0.0 | ISC |
| jsonfile | 6.2.1 | MIT |
| kleur | 4.1.5 | MIT |
| lru-cache | 11.5.3 | BlueOak-1.0.0 |
| minimatch | 11.0.5 | BlueOak-1.0.0 |
| minipass | 7.1.3 | BlueOak-1.0.0 |
| minizlib | 3.1.0 | MIT |
| ms | 2.1.3 | MIT |
| native-run | 2.1.0 | MIT |
| open | 8.4.2 | MIT |
| package-json-from-dist | 1.0.1 | BlueOak-1.0.0 |
| path-key | 3.1.1 | MIT |
| path-scurry | 3.0.0 | BlueOak-1.0.0 |
| pend | 1.2.0 | MIT |
| plist | 3.1.1 | MIT |
| prompts | 2.4.2 | MIT |
| prompts/node_modules/kleur | 3.0.3 | MIT |
| readable-stream | 3.6.2 | MIT |
| rimraf | 6.1.4 | BlueOak-1.0.0 |
| safe-buffer | 5.2.1 | MIT |
| sax | 1.1.4 | ISC |
| semver | 7.8.6 | ISC |
| shebang-command | 2.0.0 | MIT |
| shebang-regex | 3.0.0 | MIT |
| signal-exit | 3.0.7 | ISC |
| simple-plist | 1.3.1 | MIT |
| simple-plist/node_modules/bplist-parser | 0.3.1 | MIT |
| sisteransi | 1.0.5 | MIT |
| slice-ansi | 4.0.0 | MIT |
| split2 | 4.2.0 | ISC |
| stream-buffers | 2.2.0 | Unlicense |
| string-width | 4.2.3 | MIT |
| string_decoder | 1.3.0 | MIT |
| strip-ansi | 6.0.1 | MIT |
| tar | 7.5.22 | BlueOak-1.0.0 |
| through2 | 4.0.2 | MIT |
| tree-kill | 1.2.2 | MIT |
| tslib | 2.9.1 | 0BSD |
| undici-types | 8.9.0 | MIT |
| universalify | 2.0.1 | MIT |
| untildify | 4.0.0 | MIT |
| util-deprecate | 1.0.2 | MIT |
| which | 2.0.2 | ISC |
| wrap-ansi | 7.0.0 | MIT |
| xcode | 4.0.0 | Apache-2.0 |
| xml2js | 0.6.2 | MIT |
| xml2js/node_modules/xmlbuilder | 11.0.1 | MIT |
| xmlbuilder | 15.1.1 | MIT |
| yallist | 5.0.0 | BlueOak-1.0.0 |
| yauzl | 2.10.0 | MIT |

### Worker and tooling

| Lock path | Version | Declared licence |
| --- | --- | --- |
| @block65/webcrypto-web-push | 2.0.0 | MIT |
| @esbuild/aix-ppc64 | 0.25.12 | MIT |
| @esbuild/android-arm | 0.25.12 | MIT |
| @esbuild/android-arm64 | 0.25.12 | MIT |
| @esbuild/android-x64 | 0.25.12 | MIT |
| @esbuild/darwin-arm64 | 0.25.12 | MIT |
| @esbuild/darwin-x64 | 0.25.12 | MIT |
| @esbuild/freebsd-arm64 | 0.25.12 | MIT |
| @esbuild/freebsd-x64 | 0.25.12 | MIT |
| @esbuild/linux-arm | 0.25.12 | MIT |
| @esbuild/linux-arm64 | 0.25.12 | MIT |
| @esbuild/linux-ia32 | 0.25.12 | MIT |
| @esbuild/linux-loong64 | 0.25.12 | MIT |
| @esbuild/linux-mips64el | 0.25.12 | MIT |
| @esbuild/linux-ppc64 | 0.25.12 | MIT |
| @esbuild/linux-riscv64 | 0.25.12 | MIT |
| @esbuild/linux-s390x | 0.25.12 | MIT |
| @esbuild/linux-x64 | 0.25.12 | MIT |
| @esbuild/netbsd-arm64 | 0.25.12 | MIT |
| @esbuild/netbsd-x64 | 0.25.12 | MIT |
| @esbuild/openbsd-arm64 | 0.25.12 | MIT |
| @esbuild/openbsd-x64 | 0.25.12 | MIT |
| @esbuild/openharmony-arm64 | 0.25.12 | MIT |
| @esbuild/sunos-x64 | 0.25.12 | MIT |
| @esbuild/win32-arm64 | 0.25.12 | MIT |
| @esbuild/win32-ia32 | 0.25.12 | MIT |
| @esbuild/win32-x64 | 0.25.12 | MIT |
| @hexagon/base64 | 1.1.28 | MIT |
| @levischuck/tiny-cbor | 0.2.11 | MIT |
| @peculiar/asn1-android | 2.11.1 | MIT |
| @peculiar/asn1-asym-key | 2.11.1 | MIT |
| @peculiar/asn1-cms | 2.11.1 | MIT |
| @peculiar/asn1-csr | 2.11.1 | MIT |
| @peculiar/asn1-ecc | 2.11.1 | MIT |
| @peculiar/asn1-pfx | 2.11.1 | MIT |
| @peculiar/asn1-pkcs8 | 2.11.1 | MIT |
| @peculiar/asn1-pkcs9 | 2.11.1 | MIT |
| @peculiar/asn1-rsa | 2.11.1 | MIT |
| @peculiar/asn1-schema | 2.11.1 | MIT |
| @peculiar/asn1-x509 | 2.11.1 | MIT |
| @peculiar/asn1-x509-attr | 2.11.1 | MIT |
| @peculiar/asn1-x509-post-quantum | 2.11.1 | MIT |
| @peculiar/utils | 2.0.3 | MIT |
| @peculiar/x509 | 2.2.0 | MIT |
| @simplewebauthn/server | 14.0.3 | MIT |
| asn1js | 3.1.0 | BSD-3-Clause |
| esbuild | 0.25.12 | MIT |
| pvtsutils | 1.3.6 | MIT |
| pvutils | 1.2.0 | MIT |
| reflect-metadata | 0.2.2 | Apache-2.0 |
| tslib | 2.9.1 | 0BSD |
| tsyringe | 4.10.0 | MIT |
| tsyringe/node_modules/tslib | 1.14.1 | 0BSD |
| uint8array-extras | 1.6.0 | MIT |

## Android release runtime resolution

Gradle `:app:dependencies --configuration releaseRuntimeClasspath` resolved the external coordinates below. This is a dependency resolution inventory. Some entries are metadata, variants or constraints and contribute no separate binary. Capacitor project dependencies are documented above. Runtime licence attribution for the Android distribution remains subject to the verification notes above.

| Maven coordinate | Resolved version |
| --- | --- |
| `androidx.activity:activity` | 1.11.0 |
| `androidx.annotation:annotation` | 1.8.1 |
| `androidx.annotation:annotation-experimental` | 1.4.1 |
| `androidx.annotation:annotation-jvm` | 1.8.1 |
| `androidx.appcompat:appcompat` | 1.7.1 |
| `androidx.appcompat:appcompat-resources` | 1.7.1 |
| `androidx.arch.core:core-common` | 2.2.0 |
| `androidx.arch.core:core-runtime` | 2.2.0 |
| `androidx.browser:browser` | 1.9.0 |
| `androidx.collection:collection` | 1.4.2 |
| `androidx.collection:collection-jvm` | 1.4.2 |
| `androidx.concurrent:concurrent-futures` | 1.1.0 |
| `androidx.coordinatorlayout:coordinatorlayout` | 1.3.0 |
| `androidx.core:core` | 1.17.0 |
| `androidx.core:core-ktx` | 1.17.0 |
| `androidx.core:core-splashscreen` | 1.2.0 |
| `androidx.core:core-viewtree` | 1.0.0 |
| `androidx.cursoradapter:cursoradapter` | 1.0.0 |
| `androidx.customview:customview` | 1.0.0 |
| `androidx.datastore:datastore` | 1.1.7 |
| `androidx.datastore:datastore-android` | 1.1.7 |
| `androidx.datastore:datastore-core` | 1.1.7 |
| `androidx.datastore:datastore-core-android` | 1.1.7 |
| `androidx.datastore:datastore-core-okio` | 1.1.7 |
| `androidx.datastore:datastore-core-okio-jvm` | 1.1.7 |
| `androidx.datastore:datastore-preferences` | 1.1.7 |
| `androidx.datastore:datastore-preferences-android` | 1.1.7 |
| `androidx.datastore:datastore-preferences-core` | 1.1.7 |
| `androidx.datastore:datastore-preferences-core-android` | 1.1.7 |
| `androidx.datastore:datastore-preferences-external-protobuf` | 1.1.7 |
| `androidx.datastore:datastore-preferences-proto` | 1.1.7 |
| `androidx.documentfile:documentfile` | 1.0.0 |
| `androidx.drawerlayout:drawerlayout` | 1.0.0 |
| `androidx.emoji2:emoji2` | 1.3.0 |
| `androidx.emoji2:emoji2-views-helper` | 1.3.0 |
| `androidx.fragment:fragment` | 1.8.9 |
| `androidx.interpolator:interpolator` | 1.0.0 |
| `androidx.legacy:legacy-support-core-utils` | 1.0.0 |
| `androidx.lifecycle:lifecycle-common` | 2.6.2 |
| `androidx.lifecycle:lifecycle-livedata` | 2.6.2 |
| `androidx.lifecycle:lifecycle-livedata-core` | 2.6.2 |
| `androidx.lifecycle:lifecycle-process` | 2.6.2 |
| `androidx.lifecycle:lifecycle-runtime` | 2.6.2 |
| `androidx.lifecycle:lifecycle-viewmodel` | 2.6.2 |
| `androidx.lifecycle:lifecycle-viewmodel-savedstate` | 2.6.2 |
| `androidx.loader:loader` | 1.0.0 |
| `androidx.localbroadcastmanager:localbroadcastmanager` | 1.0.0 |
| `androidx.print:print` | 1.0.0 |
| `androidx.profileinstaller:profileinstaller` | 1.4.0 |
| `androidx.resourceinspection:resourceinspection-annotation` | 1.0.1 |
| `androidx.savedstate:savedstate` | 1.2.1 |
| `androidx.startup:startup-runtime` | 1.1.1 |
| `androidx.tracing:tracing` | 1.2.0 |
| `androidx.vectordrawable:vectordrawable` | 1.1.0 |
| `androidx.vectordrawable:vectordrawable-animated` | 1.1.0 |
| `androidx.versionedparcelable:versionedparcelable` | 1.1.1 |
| `androidx.viewpager:viewpager` | 1.0.0 |
| `androidx.webkit:webkit` | 1.14.0 |
| `com.google.android.datatransport:transport-api` | 3.1.0 |
| `com.google.android.datatransport:transport-backend-cct` | 3.1.9 |
| `com.google.android.datatransport:transport-runtime` | 3.1.9 |
| `com.google.android.gms:play-services-base` | 18.1.0 |
| `com.google.android.gms:play-services-basement` | 18.3.0 |
| `com.google.android.gms:play-services-cloud-messaging` | 17.2.0 |
| `com.google.android.gms:play-services-stats` | 17.0.2 |
| `com.google.android.gms:play-services-tasks` | 18.1.0 |
| `com.google.errorprone:error_prone_annotations` | 2.26.0 |
| `com.google.firebase:firebase-annotations` | 17.0.0 |
| `com.google.firebase:firebase-common` | 22.0.1 |
| `com.google.firebase:firebase-components` | 19.0.0 |
| `com.google.firebase:firebase-datatransport` | 18.2.0 |
| `com.google.firebase:firebase-encoders` | 17.0.0 |
| `com.google.firebase:firebase-encoders-json` | 18.0.0 |
| `com.google.firebase:firebase-encoders-proto` | 16.0.0 |
| `com.google.firebase:firebase-iid-interop` | 17.1.0 |
| `com.google.firebase:firebase-installations` | 18.0.0 |
| `com.google.firebase:firebase-installations-interop` | 17.1.1 |
| `com.google.firebase:firebase-measurement-connector` | 19.0.0 |
| `com.google.firebase:firebase-messaging` | 25.0.1 |
| `com.google.guava:listenablefuture` | 1.0 |
| `com.squareup.okio:okio` | 3.4.0 |
| `com.squareup.okio:okio-jvm` | 3.4.0 |
| `javax.inject:javax.inject` | 1 |
| `org.apache.cordova:framework` | 14.0.1 |
| `org.jetbrains.kotlin:kotlin-android-extensions-runtime` | 1.9.22 |
| `org.jetbrains.kotlin:kotlin-parcelize-runtime` | 1.9.22 |
| `org.jetbrains.kotlin:kotlin-stdlib` | 2.0.21 |
| `org.jetbrains.kotlin:kotlin-stdlib-jdk7` | 1.8.0 |
| `org.jetbrains.kotlin:kotlin-stdlib-jdk8` | 1.8.0 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android` | 1.9.0 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-bom` | 1.9.0 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-core` | 1.9.0 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-core-jvm` | 1.9.0 |
| `org.jetbrains.kotlinx:kotlinx-coroutines-play-services` | 1.9.0 |
| `org.jetbrains:annotations` | 23.0.0 |
| `org.jspecify:jspecify` | 1.0.0 |

### P04 closure evidence

The shipped MediaPipe 0.10.14 WASM was inspected for compiled library
attribution. The combined notices now include upstream texts for OpenCV
4.9.0, Eigen 3.4.0, FlatBuffers 23.5.9, Protobuf, Abseil, TensorFlow
Lite, XNNPACK, ruy and Emscripten. The model remains listed independently
and its pinned archive digest is checked by the Android export. The upstream
npm WASM build's exact static-link manifest was unavailable. A generated
OpenCV configuration string can name host image codecs without proving that
their binaries are in the shipped WASM. Check exact source/build attribution
and corresponding source availability before publication.

Native notices now include upstream AndroidX, Firebase, Apache Cordova,
Kotlin, Kotlin Coroutines and Okio, plus the distinct exact
`third_party_licenses.txt` resources extracted from resolved Google Play
services base, basement, tasks, cloud-messaging and stats AARs. This
preserves those component notices without extending an Apache licence to
all Google SDK binaries. The complete local text is shipped in both staging
clients.
