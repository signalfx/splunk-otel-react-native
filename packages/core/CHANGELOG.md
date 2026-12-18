# Changelog

## Unreleased

* TBD

## 1.4.1

### Added
* **OkHttp request tracing for Expo Android apps.** Set `androidOkHttpInstrumentation: true` in the Splunk Expo config plugin options and prebuild adds the Splunk OkHttp Gradle plugin to the generated Android build files, at the version that matches the bundled Splunk Android RUM SDK. This traces requests made through OkHttp, including Expo's `fetch` and React Native's `XMLHttpRequest`. The option is off by default and requires Groovy Gradle files. After upgrading the SDK or turning the option off, run `npx expo prebuild --clean --platform android` to regenerate the Gradle setup.

### Changed
* Bumped the native iOS RUM SDK to `2.6.0`. The pod now also vendors the `CiscoDataExporter`, `CiscoScreenshot`, `CiscoSnapshotManager`, `CiscoVideoEncoder` and `CiscoWireframe` frameworks that this SDK version depends on.
* Bumped the native Splunk Android RUM SDK to `2.5.0`.

### Fixed
* **Expo Android builds now enable core library desugaring.** During prebuild, the config plugin turns on `coreLibraryDesugaringEnabled` in the generated app `build.gradle` and adds the `desugar_jdk_libs` `2.1.5` dependency when the app does not declare one. Previously Expo apps failed the Android build unless they added this by hand. If the app Gradle file uses Kotlin DSL, has an unrecognized layout, or explicitly disables desugaring, prebuild leaves it unchanged and prints a warning pointing to the manual Android setup.
* **Android empty attribute arrays are no longer ignored.** Setting a global attribute to an empty array previously did nothing on Android, so the old value kept being sent with telemetry. Empty arrays are now stored and replace the previous value, matching iOS. This applies to `setArray`, `setValue`, `setAll`, `setAllInNamespace` and initial `globalAttributes` in the agent configuration, and empty arrays in custom event, workflow, error and navigation attributes are now sent instead of dropped. To remove an attribute, use `remove` or pass `null`.

### Security
* Updated development, build and example-app dependencies to resolve security advisories in `body-parser`, `cross-spawn`, `glob`, `joi`, `minimatch`, `node-gyp`, `plist`, `qs`, `tar` and `ws`, updated the Node.js toolchain to `22.23.4`, and removed expired audit exceptions ([#225](https://github.com/signalfx/splunk-otel-react-native/pull/225), [#226](https://github.com/signalfx/splunk-otel-react-native/pull/226), [#249](https://github.com/signalfx/splunk-otel-react-native/pull/249), [#250](https://github.com/signalfx/splunk-otel-react-native/pull/250), [#252](https://github.com/signalfx/splunk-otel-react-native/pull/252)). The runtime dependencies of the published packages are unchanged.

## 1.4.0

### Added
* **Workflow attributes.** `WorkflowHandle.end(attributes?)` now accepts optional attributes that are attached to the workflow span, for detail that is only known once the work has finished (an outcome, a record count, whether it retried). `startWorkflow()` is unchanged and existing `end()` calls keep working, so the change is additive. The native agents set their own keys when the workflow starts, and attributes passed to `end()` would overwrite them, so those keys are stripped from caller input: `component`, `workflow.name`, `session.id`, `session.previous_id`, `user.anonymous_id`, `app.installation.id`, `screen.name` and `last.screen.name`. The `customEndWorkflow` bridge method now takes an attributes argument on both platforms.

### Changed
* Bumped the native iOS RUM SDK to `2.4.3`.
* Bumped the native Splunk Android RUM SDK to `2.4.0`.
* Building for iOS now requires Xcode 26.4 or later.
* **Anonymous user tracking is now on by default on both platforms.** When `user.trackingMode` is not set, the SDK uses `ANONYMOUS_TRACKING`, matching the native agents' default. Previously Android fell back to `NO_TRACKING` while iOS used `ANONYMOUS_TRACKING`. On iOS, `user.preferences.setTrackingMode(null)` now resets to `ANONYMOUS_TRACKING` instead of `NO_TRACKING`. To keep the previous Android behaviour, set `user: { trackingMode: 'NO_TRACKING' }` in the agent configuration.

### Fixed
* **iOS app start no longer reports background time or JavaScript start-up as launch time.** The SDK still records app lifecycle events before JavaScript installs the agent, but it now hands them to the iOS AppStart module together with how the app was launched (in the foreground, in the background, or in the foreground and then interrupted).
* **iOS attribute types now match Android.** Whole numbers in custom event, workflow, and global attributes are sent as integers instead of doubles, and the numbers `0` and `1` are no longer converted to booleans.
* **Android attribute arrays no longer fail on `null` or mixed-type elements.** Arrays take the type of their first non-null element, and other elements are dropped. Previously such an array rejected the call, and on `WorkflowHandle.end()` the workflow span was never ended or exported.

## 1.3.0

* Version bump in sync with `@splunk/otel-session-replay-react-native`.

## 1.2.0

### Added
* **Manual error tracking.** New `SplunkRum.instance.customTracking.trackError(error, options?)` reports a caught JS error or exception (from a `try/catch`, error boundary, or handled promise rejection) as a first-class RUM error span (`component=error`, `error=true`, OTel `exception.type` / `exception.message` / `exception.stacktrace`). Accepts either an `Error` object or a message `string`, plus a `ReportErrorOptions` argument (`attributes`, `source`, `handled`). The raw JS stacktrace is transported verbatim as `exception.stacktrace`, and `splunk.rum.platform=react-native` is set for backend symbolication routing. The call is side-effect only: it never consumes the error and never throws back into the caller (the returned `Promise` always resolves). Exposes the new `ErrorSource` enum and `ReportErrorOptions` type, and a new `reportError` bridge method on both platforms.

### Changed
* Bumped the native iOS RUM SDK to `2.4.1`.
* Upgraded the SDK development and example-app baseline to React Native `0.86.2` and React `19.2.3`, including the matching New Architecture toolchain.

## 1.1.0

### Added
* **Automatic navigation tracking for `react-navigation`.** New `reactNavigationIntegration()` (imported from the `@splunk/otel-react-native/react-navigation` subpath) observes the `NavigationContainer` ref and reports JS screen changes as `app.ui.navigation` telemetry via the native navigation module, which also propagates `screen.name` to all other telemetry. Supports `viewNamePredicate`, `shouldTrackView`, `attributesFromRoute`, and `trackInitialRoute` options; captures the initial screen from the container's `ready` event, and declares `@react-navigation/native` only as an optional peer dependency (no runtime import). Works with Expo Router.
* **Navigation attributes.** `SplunkRum.instance.navigation.track(screenName, attributes?)` now accepts optional attributes, forwarded to the native navigation module (reserved keys `component`, `navigation.name`, `screen.name`, `last.screen.name` are stripped).

### Changed
* Bumped the native Splunk Android RUM SDK to `2.3.2` and the native iOS RUM SDK to `2.3.1`.

## 1.0.2

### Added
* **HTTP header capture for Network instrumentation.** `NetworkInstrumentationModuleConfiguration`, `HttpURLModuleConfiguration` and `OkHttp3AutoModuleConfiguration` now accept `capturedRequestHeaders` and `capturedResponseHeaders` to capture specific HTTP headers as span attributes (`http.request.header.<name>` / `http.response.header.<name>`). All the headers undergo RFC 7230 header name sanitization.

## 1.0.1

### Changed

* **iOS: Removed `USE_FRAMEWORKS=dynamic` requirement.** The native iOS SDK is now distributed as vendored xcframeworks instead of being resolved via SPM at `pod install` time. This means the SDK now works with any CocoaPods linkage mode, including `use_frameworks! :linkage => :static` (required by Firebase, Adobe AEP, and similar dependencies). No Podfile changes are needed to integrate the SDK.

* **iOS Bumped native iOS Splunk RUM SDK to 2.2.3**, which fixes an App Store validation failure (`Validation failed (409) CFBundleIdentifier Collision`) that prevented users from uploading their apps.

## 1.0.0

First stable release of `@splunk/otel-react-native`.

### Added
* `AgentPreferences` API for server-driven agent configuration.
* SDK and React Native framework version attributes (`rum.sdk.rn.version`, `splunk.app.framework.rn.version`) on all telemetry.
* `SessionReplayModuleConfiguration` for configuring Session Replay from the core package.
* Endpoint configuration is now optional.

### Changed
* Ingest URLs updated from `*.signalfx.com` to `*.observability.splunkcloud.com`.
* Native Splunk OTel SDKs updated to `2.2.2`.

### Fixed
* Global attributes not being applied correctly on Android.

## 1.0.0-alpha.1

* An alpha release of the new, next-generation Splunk OTel SDK

### Added
* Modular feature configuration via `ModuleConfiguration` classes (ANR, crash reports, network, navigation, startup, etc.).
* Declarative `SplunkRumProvider` + React context, and `SplunkWebView` integration.
* Expo config plugin for prebuild/autoconfiguration.
* Session, user, state, and custom tracking APIs plus `MutableAttributes`.
* TurboModule spec with New Architecture support, Kotlin & Swift native implementations.
* iOS SPM integration of `splunk-otel-ios` (requires dynamic frameworks linking of Pod dependencies).

### Changed
* Initialization now uses async `SplunkRum.install` with `AgentConfiguration`/`EndpointConfiguration`.
* Export/instrumentation moved to native SDKs - JS layer no longer manages OTel pipelines.
* Updated platform/tooling requirements and packaging.

### Deprecated
* Legacy wrapper/init helpers (e.g., `OtelWrapper`, `SplunkRum.init`) in favor of provider/install.
* Legacy navigation helper APIs superseded by module-based navigation configuration.

### Removed
* Legacy JS OpenTelemetry exporters/instrumentations (XHR/errors/Zipkin) in favor of native SDKs.
* Legacy config flags for buffering/insecure endpoints now handled by native defaults.

### Fixed
* Improved type safety, initialization ordering, and state API consistency.
* Improved overall stability by utilising native Splunk OTel SDKs.

## 1.0.0-dev.1

* Test release of the new, alpha version of the SDK

## 0.3.4

* Add Privacyinfo for iOS

## 0.3.3

* Fix session timeout causing a crash

## 0.3.2

* Upgrade OTEL components to 1.20
* Fix iOS number conversion

## 0.3.1

* Fix global attributes

## 0.3.0

* Add carrier info

## 0.2.0

* Add disk caching for java
