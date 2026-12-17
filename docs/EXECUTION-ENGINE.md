# Remote Execution Engine — GitHub Actions

Nimbus OS executes builds, tests, and Android APK compilation on temporary GitHub Actions runners via `worker/api-router.ts` and `.github/workflows/*.yml`.

## Supported Workflows

| Workflow Type | File | Capabilities |
| :--- | :--- | :--- |
| `general-execution` | `.github/workflows/general-execution.yml` | Bounded repository inspection and scripts |
| `python-execution` | `.github/workflows/python-execution.yml` | Python 3.12 script & `unittest` execution |
| `node-execution` | `.github/workflows/node-execution.yml` | Node.js 22 `npm` build, test, lint, start |
| `java-execution` | `.github/workflows/java-execution.yml` | Temurin JDK 17 `javac` / Gradle builds |
| `kotlin-execution` | `.github/workflows/kotlin-execution.yml` | `kotlinc` / Gradle Kotlin builds |
| `cpp-execution` | `.github/workflows/cpp-execution.yml` | `g++` (C++20) & `gcc` (C17) compilation |
| `android-build` | `.github/workflows/android-build.yml` | Android SDK 35 + Gradle APK compilation |
| `android-test` | `.github/workflows/android-test.yml` | macOS runner Android Emulator instrumented tests |
| `zip-utility` | `.github/workflows/zip-utility.yml` | Archive packing & extraction |
| `project-test` | `.github/workflows/project-test.yml` | Auto-detected Node/Python/Gradle tests |

## Preview Fallback vs Live Runners

When `GITHUB_TOKEN` and `GITHUB_OWNER` are unconfigured (such as local development or preview sandboxes), Nimbus OS executes a local validation check marked `preview-sandbox` rather than fabricating GitHub Actions runs. Once `GITHUB_TOKEN` is configured via `wrangler secret put GITHUB_TOKEN`, dispatches trigger real GitHub Actions workflows and retrieve live run status and artifacts.
