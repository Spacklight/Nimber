import type { InstalledAppRecord, VirtualFile } from './types.ts';

const NOW = '2026-12-16T10:00:00.000Z';

function makeFolder(id: string, path: string, parent_path: string, name: string): VirtualFile {
  return {
    id,
    workspace_id: 'primary',
    path,
    parent_path,
    name,
    type: 'folder',
    mime_type: 'inode/directory',
    size: 0,
    storage_provider: 'd1-inline',
    storage_reference: '',
    content_preview: '',
    created_at: NOW,
    updated_at: NOW,
  };
}

function makeFile(
  id: string,
  path: string,
  parent_path: string,
  name: string,
  mime_type: string,
  content: string
): VirtualFile {
  return {
    id,
    workspace_id: 'primary',
    path,
    parent_path,
    name,
    type: 'file',
    mime_type,
    size: new TextEncoder().encode(content).byteLength,
    storage_provider: 'd1-inline',
    storage_reference: '',
    content_preview: content,
    created_at: NOW,
    updated_at: NOW,
  };
}

export const DEFAULT_VIRTUAL_FILES: VirtualFile[] = [
  makeFolder('dir-home', '/home', '/', 'home'),
  makeFolder('dir-owner', '/home/owner', '/home', 'owner'),
  makeFolder('dir-desktop', '/home/owner/Desktop', '/home/owner', 'Desktop'),
  makeFolder('dir-documents', '/home/owner/Documents', '/home/owner', 'Documents'),
  makeFolder('dir-downloads', '/home/owner/Downloads', '/home/owner', 'Downloads'),
  makeFolder('dir-pictures', '/home/owner/Pictures', '/home/owner', 'Pictures'),
  makeFolder('dir-projects', '/home/owner/Projects', '/home/owner', 'Projects'),
  makeFolder('dir-applications', '/home/owner/Applications', '/home/owner', 'Applications'),
  makeFolder('dir-android', '/home/owner/Android', '/home/owner', 'Android'),
  makeFolder('dir-temporary', '/home/owner/Temporary', '/home/owner', 'Temporary'),

  // Documents
  makeFile(
    'file-readme',
    '/home/owner/Documents/Welcome-to-Nimbus-OS.md',
    '/home/owner/Documents',
    'Welcome-to-Nimbus-OS.md',
    'text/markdown',
    `# Nimbus OS Personal Workspace

Nimbus OS is your single-owner cloud desktop hosted permanently on Cloudflare Workers and Cloudflare D1, paired with GitHub Actions for temporary remote builds, tests, and Android APK compilation.

## Directory Layout
- **/home/owner/Desktop** — Pinned workspace shortcuts and notes
- **/home/owner/Documents** — Personal markdown documents and manuals
- **/home/owner/Projects** — Multi-language repositories (Python, Node.js, C++, Java)
- **/home/owner/Android** — Kotlin & Java Android Studio projects
- **/home/owner/Downloads** — Retrieved GitHub Actions artifacts and archives
`
  ),
  makeFile(
    'file-arch-spec',
    '/home/owner/Documents/Cloudflare-Access-Policy.txt',
    '/home/owner/Documents',
    'Cloudflare-Access-Policy.txt',
    'text/plain',
    `Nimbus OS Security Checklist
1. Protect custom domain AND *.workers.dev subdomain via Cloudflare Access.
2. Authentication method: One-time PIN (Email).
3. Policy Action: Allow -> Include Emails -> Exact owner email.
4. Keep GITHUB_TOKEN strictly inside Cloudflare Worker Secrets.
`
  ),

  // Desktop file
  makeFile(
    'file-desktop-note',
    '/home/owner/Desktop/Workspace-Checklist.txt',
    '/home/owner/Desktop',
    'Workspace-Checklist.txt',
    'text/plain',
    `Daily Engineering Tasks:
- Review GitHub Actions build workflows
- Compile Android debug APK in Android Studio
- Sync /Projects repository commits
`
  ),

  // Sample Python project
  makeFolder('dir-proj-py', '/home/owner/Projects/telemetry-analyzer', '/home/owner/Projects', 'telemetry-analyzer'),
  makeFile(
    'file-py-main',
    '/home/owner/Projects/telemetry-analyzer/main.py',
    '/home/owner/Projects/telemetry-analyzer',
    'main.py',
    'text/x-python',
    `import json
import statistics
from datetime import datetime, timezone

SAMPLES = [18.4, 19.1, 17.8, 22.3, 18.9, 19.5]

def summarize(values: list[float]) -> dict:
    return {
        "count": len(values),
        "mean_ms": round(statistics.mean(values), 2),
        "median_ms": round(statistics.median(values), 2),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

if __name__ == "__main__":
    print(json.dumps(summarize(SAMPLES), indent=2))
`
  ),
  makeFile(
    'file-py-test',
    '/home/owner/Projects/telemetry-analyzer/test_main.py',
    '/home/owner/Projects/telemetry-analyzer',
    'test_main.py',
    'text/x-python',
    `import unittest
from main import summarize

class TestTelemetry(unittest.TestCase):
    def test_mean(self):
        result = summarize([10.0, 20.0, 30.0])
        self.assertEqual(result["count"], 3)
        self.assertEqual(result["mean_ms"], 20.0)

if __name__ == "__main__":
    unittest.main()
`
  ),

  // Sample Node.js project
  makeFolder('dir-proj-node', '/home/owner/Projects/api-toolkit', '/home/owner/Projects', 'api-toolkit'),
  makeFile(
    'file-node-pkg',
    '/home/owner/Projects/api-toolkit/package.json',
    '/home/owner/Projects/api-toolkit',
    'package.json',
    'application/json',
    `{
  "name": "api-toolkit",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node index.js",
    "test": "node --test index.test.js"
  }
}
`
  ),
  makeFile(
    'file-node-idx',
    '/home/owner/Projects/api-toolkit/index.js',
    '/home/owner/Projects/api-toolkit',
    'index.js',
    'application/javascript',
    `export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return \`\${(bytes / Math.pow(1024, index)).toFixed(2)} \${units[index]}\`;
}

console.log('API Toolkit ready:', formatBytes(1548288));
`
  ),

  // Sample C++ project
  makeFolder('dir-proj-cpp', '/home/owner/Projects/matrix-kernel', '/home/owner/Projects', 'matrix-kernel'),
  makeFile(
    'file-cpp-main',
    '/home/owner/Projects/matrix-kernel/main.cpp',
    '/home/owner/Projects/matrix-kernel',
    'main.cpp',
    'text/x-c++src',
    `#include <iostream>
#include <vector>

int main() {
    std::vector<int> values = {2, 4, 6, 8, 10};
    int sum = 0;
    for (int v : values) sum += v;
    std::cout << "Matrix Kernel Sum = " << sum << std::endl;
    return 0;
}
`
  ),

  // Sample Android Studio Kotlin Project
  makeFolder('dir-android-app', '/home/owner/Android/NimbusFieldNotes', '/home/owner/Android', 'NimbusFieldNotes'),
  makeFolder('dir-android-src', '/home/owner/Android/NimbusFieldNotes/app', '/home/owner/Android/NimbusFieldNotes', 'app'),
  makeFolder('dir-android-java', '/home/owner/Android/NimbusFieldNotes/app/src', '/home/owner/Android/NimbusFieldNotes/app', 'src'),
  makeFolder('dir-android-main', '/home/owner/Android/NimbusFieldNotes/app/src/main', '/home/owner/Android/NimbusFieldNotes/app/src', 'main'),
  makeFolder('dir-android-kt', '/home/owner/Android/NimbusFieldNotes/app/src/main/java', '/home/owner/Android/NimbusFieldNotes/app/src/main', 'java'),
  makeFile(
    'file-android-settings',
    '/home/owner/Android/NimbusFieldNotes/settings.gradle.kts',
    '/home/owner/Android/NimbusFieldNotes',
    'settings.gradle.kts',
    'text/x-kotlin',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "NimbusFieldNotes"
include(":app")
`
  ),
  makeFile(
    'file-android-root-gradle',
    '/home/owner/Android/NimbusFieldNotes/build.gradle.kts',
    '/home/owner/Android/NimbusFieldNotes',
    'build.gradle.kts',
    'text/x-kotlin',
    `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  ),
  makeFile(
    'file-android-app-gradle',
    '/home/owner/Android/NimbusFieldNotes/app/build.gradle.kts',
    '/home/owner/Android/NimbusFieldNotes/app',
    'build.gradle.kts',
    'text/x-kotlin',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "dev.nimbusos.fieldnotes"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.nimbusos.fieldnotes"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
`
  ),
  makeFile(
    'file-android-manifest',
    '/home/owner/Android/NimbusFieldNotes/app/src/main/AndroidManifest.xml',
    '/home/owner/Android/NimbusFieldNotes/app/src/main',
    'AndroidManifest.xml',
    'application/xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="Nimbus Field Notes"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`
  ),
  makeFile(
    'file-android-main-kt',
    '/home/owner/Android/NimbusFieldNotes/app/src/main/java/MainActivity.kt',
    '/home/owner/Android/NimbusFieldNotes/app/src/main/java',
    'MainActivity.kt',
    'text/x-kotlin',
    `package dev.nimbusos.fieldnotes

import android.os.Bundle
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = TextView(this).apply {
            text = "Nimbus Field Notes — Built via GitHub Actions"
            textSize = 18f
            setPadding(48, 64, 48, 48)
        }
        setContentView(view)
    }
}
`
  ),

  // Pictures reference item
  makeFile(
    'file-pic-wallpaper',
    '/home/owner/Pictures/Alpine-Dusk-Metadata.json',
    '/home/owner/Pictures',
    'Alpine-Dusk-Metadata.json',
    'application/json',
    JSON.stringify(
      {
        title: 'Alpine Dusk',
        resolution: '1920x1080',
        assetUrl: '/src/assets/images/wallpaper_alpine_dusk_1797488052181.jpg',
      },
      null,
      2
    )
  ),
  makeFile(
    'file-pic-fjord',
    '/home/owner/Pictures/Nordic-Fjord-Metadata.json',
    '/home/owner/Pictures',
    'Nordic-Fjord-Metadata.json',
    'application/json',
    JSON.stringify(
      {
        title: 'Nordic Fjord',
        resolution: '1920x1080',
        assetUrl: '/src/assets/images/wallpaper_nordic_fjord_1797488049939.jpg',
      },
      null,
      2
    )
  ),
];

export const DEFAULT_INSTALLED_APPS: InstalledAppRecord[] = [
  { id: 'file-manager', workspace_id: 'primary', name: 'File Manager', category: 'System', version: '1.4.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['filesystem:read', 'filesystem:write', 'archive:zip'], installed_at: NOW },
  { id: 'terminal', workspace_id: 'primary', name: 'Terminal', category: 'Developer', version: '1.3.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['execution:dispatch', 'execution:logs', 'filesystem:read'], installed_at: NOW },
  { id: 'code-studio', workspace_id: 'primary', name: 'Code Studio', category: 'Developer', version: '2.1.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['filesystem:read', 'filesystem:write', 'execution:dispatch', 'github:sync'], installed_at: NOW },
  { id: 'android-studio', workspace_id: 'primary', name: 'Android Studio', category: 'Mobile Dev', version: '1.8.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['filesystem:read', 'filesystem:write', 'execution:android', 'artifacts:download'], installed_at: NOW },
  { id: 'git-manager', workspace_id: 'primary', name: 'Git Manager', category: 'Developer', version: '1.5.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['github:repos', 'github:workflows', 'github:releases'], installed_at: NOW },
  { id: 'browser', workspace_id: 'primary', name: 'Web Browser', category: 'Internet', version: '1.2.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['network:https'], installed_at: NOW },
  { id: 'text-editor', workspace_id: 'primary', name: 'Text Editor', category: 'Utilities', version: '1.1.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['filesystem:read', 'filesystem:write'], installed_at: NOW },
  { id: 'pdf-viewer', workspace_id: 'primary', name: 'PDF Viewer', category: 'Documents', version: '1.0.5', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['filesystem:read'], installed_at: NOW },
  { id: 'image-viewer', workspace_id: 'primary', name: 'Image Viewer', category: 'Media', version: '1.1.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['filesystem:read'], installed_at: NOW },
  { id: 'archive-manager', workspace_id: 'primary', name: 'Archive Manager', category: 'Utilities', version: '1.2.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['filesystem:read', 'filesystem:write', 'archive:zip'], installed_at: NOW },
  { id: 'download-manager', workspace_id: 'primary', name: 'Download Manager', category: 'System', version: '1.1.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['artifacts:download', 'filesystem:write'], installed_at: NOW },
  { id: 'calculator', workspace_id: 'primary', name: 'Calculator', category: 'Utilities', version: '1.0.2', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: [], installed_at: NOW },
  { id: 'notes', workspace_id: 'primary', name: 'Notes', category: 'Productivity', version: '1.2.0', enabled: true, pinned_desktop: true, pinned_dock: false, permissions: ['filesystem:read', 'filesystem:write'], installed_at: NOW },
  { id: 'system-monitor', workspace_id: 'primary', name: 'System Monitor', category: 'System', version: '1.3.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['system:telemetry', 'execution:read'], installed_at: NOW },
  { id: 'task-manager', workspace_id: 'primary', name: 'Task Manager', category: 'System', version: '1.2.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['windows:manage', 'execution:cancel'], installed_at: NOW },
  { id: 'app-manager', workspace_id: 'primary', name: 'App Manager', category: 'System', version: '1.0.0', enabled: true, pinned_desktop: false, pinned_dock: false, permissions: ['apps:manage'], installed_at: NOW },
  { id: 'settings', workspace_id: 'primary', name: 'Settings', category: 'System', version: '1.4.0', enabled: true, pinned_desktop: true, pinned_dock: true, permissions: ['settings:write', 'workspace:read'], installed_at: NOW },
];
