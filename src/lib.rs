// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! The app of Android around Gasho Canary's screens: Gasho.GPUI's library (`gasho_gpui`), on gpui-mobile's platform. It
//! gives the screens what only an app of Android can do ([`shell`]; Gasho.GPUI's docs/android-host.md), and starts them.

pub mod config_file;
pub mod pressed;
#[cfg(target_os = "android")]
mod shell;
#[cfg(target_os = "android")]
mod stderr;

/// The name the app writes to logcat under.
#[cfg(target_os = "android")]
const LOG_TAG: &str = "gasho";

/// Called on a thread of its own for each activity Android makes: again in the same process as it makes one anew, once
/// the one before has returned (gpui-mobile's `init_platform`).
#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
fn android_main(app: android_activity::AndroidApp) {
    use gpui_mobile::android::jni as mobile;

    static PROCESS: std::sync::Once = std::sync::Once::new();
    PROCESS.call_once(|| {
        android_logger::init_once(
            android_logger::Config::default()
                .with_max_level(log::LevelFilter::Info)
                .with_tag(LOG_TAG),
        );
        stderr::to_log();
        mobile::install_panic_hook();
    });

    mobile::init_platform(&app);
    let Some(platform) = mobile::shared_platform() else {
        log::error!("gpui-mobile has no platform");
        return;
    };
    gasho_gpui::android_host::set(shell::Shell::new(&app));
    // ci/emulator.mjs waits for this line.
    let opened = || log::info!("the window is open");
    gasho_gpui::app::run(gpui::Application::with_platform(platform.into_rc()), None, opened);
}
