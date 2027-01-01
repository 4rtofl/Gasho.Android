// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

// Packs the APK of Gasho Canary: the library ci/build-rust.sh built (target/apk/jniLibs), the Java of this folder and of
// gpui-mobile, and what ci/prepare-apk.sh took from the sources (target/apk/res, target/apk/assets).

plugins {
    id("com.android.application")
}

val built = rootDir.resolve("../target/apk")
val gpuiMobile = rootDir.resolve("../target/gpui-mobile")

android {
    namespace = "org.Artofl.gasho.canary"
    compileSdk = 34

    defaultConfig {
        applicationId = "org.Artofl.gasho.canary"
        minSdk = 26
        targetSdk = 34
        // CI gives its run's number, so that Android knows the newer of two.
        versionCode = providers.gradleProperty("versionCode").map(String::toInt).getOrElse(1)
        versionName = providers.gradleProperty("versionName").getOrElse("0.1.0")
        ndk {
            abiFilters += listOf("arm64-v8a", "x86_64")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets {
        getByName("main") {
            jniLibs.srcDir(built.resolve("jniLibs"))
            res.srcDir(built.resolve("res"))
            assets.srcDir(built.resolve("assets"))
            // Of gpui-mobile's packages, those of the features Cargo.toml turns on.
            java.srcDir(gpuiMobile.resolve("src/android/java"))
            java.srcDir(gpuiMobile.resolve("src/packages/clipboard/java"))
        }
    }

    packaging {
        // Cargo strips it already, but for the names of the functions.
        jniLibs.keepDebugSymbols += "**/libgasho_android.so"
    }
}

dependencies {
    // gpui-mobile's GpuiActivity holds the splash screen with it.
    implementation("androidx.core:core-splashscreen:1.0.1")
}
