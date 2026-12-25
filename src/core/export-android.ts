import type { ProjectRecord, SceneData, VfsEntry } from './types';

function slugifyPackage(name: string): string {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return `com.ketengine.${clean || 'game'}`;
}

export function exportAndroidProjectGuide(project: ProjectRecord, scene: SceneData, entries: VfsEntry[]): void {
  const pkg = slugifyPackage(project.name);
  const safeName = project.name.replace(/["<>]/g, '');

  const bundle = {
    format: 'ket-android-webview-v2',
    generatedAt: new Date().toISOString(),
    applicationId: pkg,
    appName: safeName,
    targetSdk: 36,
    minSdk: 24,
    notes:
      'Clean open-source Android WebView wrapper (Apache 2.0 AndroidX). Build APK via ./gradlew assembleDebug or Google Play AAB via ./gradlew bundleRelease.',
    files: {
      'settings.gradle.kts': `pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "${safeName}"
include(":app")`,
      'build.gradle.kts': `plugins {
    id("com.android.application") version "8.9.0" apply false
}`,
      'app/build.gradle.kts': `plugins {
    id("com.android.application")
}

android {
    namespace = "${pkg}"
    compileSdk = 36

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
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
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
}`,
      'app/src/main/AndroidManifest.xml': `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="${safeName}"
        android:hardwareAccelerated="true"
        android:theme="@style/Theme.AppCompat.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="sensorLandscape"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`,
      'app/src/main/java/MainActivity.java': `package ${pkg};

import android.annotation.SuppressLint;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }
}`,
      'BUILD_ANDROID.md': `# Сборка ${safeName} для Android (APK / Google Play AAB)

1. Экспортируйте HTML5-файл игры (\`Проект → Экспорт в HTML5\`) и поместите его в \`app/src/main/assets/index.html\`.
2. Откройте папку в **Android Studio** (или установите Android SDK).
3. Сборка тестового **APK**: \`./gradlew assembleDebug\`
4. Сборка для **Google Play (AAB)**: \`./gradlew bundleRelease\` (требует подписи своим ключом и Policy/Data Safety форму в Play Console).

## Юридическая чистота
- Используются только стандартные открытые API **Android SDK** и **AndroidX** (` + '`androidx.appcompat`' + `, лицензия **Apache 2.0**).
- \`targetSdk = 36\` (Android 16) — соответствует актуальным требованиям Google Play.
- Приложение оборачивает **вашу собственную** оффлайн HTML5-игру из \`assets/index.html\`, без чужих сайтов и проприетарных шаблонов.`,
    },
    meta: {
      sceneName: scene.name,
      nodesCount: scene.nodes.length,
      assetsCount: entries.filter((e) => e.kind !== 'folder').length,
    },
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_')}_android_webview.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
