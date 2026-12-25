// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! What the screens ask of the app of Android ([`gasho_gpui::android_host::Host`]; Gasho.GPUI's docs/android-host.md).
//! What needs Android's own API is in Java (android/app/src/main/java: `ShellCalls`, and `GashoActivity`, which tells
//! what the person answered and pressed).

use std::ffi::c_void;
use std::sync::atomic::{AtomicI32, Ordering};
use std::sync::{Mutex, PoisonError};

use android_activity::AndroidApp;
use futures_channel::oneshot;
use gasho_gpui::android_host::{Allowed, Host, Opened};
use gasho_gpui::notify::Notice;
use gpui_mobile::android::jni::{activity, find_app_class, get_string, with_env};
use jni::objects::{JClass, JObject, JValue};
use jni::{Env, jni_sig, jni_str};

use crate::config_file::ConfigFile;
use crate::pressed::Pressed;

const CALLS: &str = "org.Artofl.gasho.canary.ShellCalls";

static PRESSED: Pressed = Pressed::new();

/// Those waiting for the person to answer whether the notifications are allowed.
static ASKED: Mutex<Vec<oneshot::Sender<bool>>> = Mutex::new(Vec::new());

pub struct Shell {
    config: Result<ConfigFile, String>,
    /// How many sessions wait for a confirmation. Android's icons have no badge of an app's own: the launchers that show
    /// a number take it from the notifications.
    badge: AtomicI32,
}

impl Shell {
    /// For the screens `app`'s activity starts, once those of the one before are gone.
    pub fn new(app: &AndroidApp) -> Self {
        // `Context.getNoBackupFilesDir()`, beside `getFilesDir()`: kept out of the backups and of the move to a new phone.
        let folder = app
            .internal_data_path()
            .and_then(|files| Some(files.parent()?.join("no_backup")));
        Self {
            config: folder
                .map(ConfigFile::new)
                .ok_or_else(|| "アプリの内部ストレージがありません".to_owned()),
            badge: AtomicI32::new(0),
        }
    }

    fn config_file(&self) -> Result<&ConfigFile, String> {
        self.config.as_ref().map_err(Clone::clone)
    }
}

impl Host for Shell {
    fn device_name(&self) -> String {
        call(|env, activity, calls| {
            let name = env
                .call_static_method(
                    calls,
                    jni_str!("deviceName"),
                    jni_sig!("(Landroid/app/Activity;)Ljava/lang/String;"),
                    &[JValue::Object(activity)],
                )?
                .l()?;
            Ok(get_string(env, &name))
        })
        .unwrap_or_default()
    }

    fn config(&self) -> Result<Option<String>, String> {
        self.config_file()?.read()
    }

    fn save_config(&self, json: &str) -> Result<(), String> {
        self.config_file()?.save(json)
    }

    fn allow_notifications(&self) -> Allowed {
        let (tell, told) = oneshot::channel();
        ASKED.lock().unwrap_or_else(PoisonError::into_inner).push(tell);
        // Answers by `nativeNotificationsAllowed`, whether it had to ask or not.
        let asked = call(|env, activity, _| {
            env.call_method(activity, jni_str!("allowNotifications"), jni_sig!("()V"), &[])?;
            Ok(())
        });
        Box::pin(async move {
            asked?;
            match told.await {
                Ok(true) => Ok(()),
                Ok(false) => Err("Android の設定で、Gasho Canary の通知が許可されていません".to_owned()),
                Err(_) => Err("通知を許すかを聞けませんでした".to_owned()),
            }
        })
    }

    fn notify(&self, notice: &Notice) -> Result<(), String> {
        let badge = self.badge.load(Ordering::Relaxed);
        let why = call(|env, activity, calls| {
            let [id, title, body, tag] = [
                env.new_string(&notice.id)?,
                env.new_string(&notice.title)?,
                env.new_string(&notice.body)?,
                env.new_string(&notice.tag)?,
            ];
            let why = env
                .call_static_method(
                    calls,
                    jni_str!("notify"),
                    jni_sig!(
                        "(Landroid/app/Activity;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;I)Ljava/lang/String;"
                    ),
                    &[
                        JValue::Object(activity),
                        JValue::Object(&id),
                        JValue::Object(&title),
                        JValue::Object(&body),
                        JValue::Object(&tag),
                        JValue::Int(badge),
                    ],
                )?
                .l()?;
            Ok(get_string(env, &why))
        })?;
        if why.is_empty() { Ok(()) } else { Err(why) }
    }

    fn on_notification_opened(&self, opened: Opened) {
        PRESSED.listen(opened);
    }

    fn set_badge(&self, count: usize) -> Result<(), String> {
        self.badge
            .store(i32::try_from(count).unwrap_or(i32::MAX), Ordering::Relaxed);
        Ok(())
    }
}

/// Runs `ask` with the activity and the class `ShellCalls`. What Java threw is the error, and does not stay thrown.
fn call<T>(
    ask: impl for<'local> FnOnce(&mut Env<'local>, &JObject<'local>, &JClass<'local>) -> jni::errors::Result<T>,
) -> Result<T, String> {
    with_env(|env| {
        let activity = activity(env)?;
        let calls = find_app_class(env, CALLS)?;
        ask(env, &activity, &calls).map_err(|e| {
            env.exception_clear();
            e.to_string()
        })
    })
}

/// `GashoActivity.nativeStarted`: Android made an activity, whose screens start anew.
///
/// # Safety
/// Called by JNI.
#[unsafe(no_mangle)]
unsafe extern "C" fn Java_org_Artofl_gasho_canary_GashoActivity_nativeStarted(_env: *mut c_void, _class: *mut c_void) {
    PRESSED.restart();
}

/// `GashoActivity.nativeNotificationPressed`: the notification `id` was pressed.
///
/// # Safety
/// Called by JNI, `id` a Java string.
#[unsafe(no_mangle)]
unsafe extern "C" fn Java_org_Artofl_gasho_canary_GashoActivity_nativeNotificationPressed(
    _env: *mut c_void,
    _class: *mut c_void,
    id: *mut c_void,
) {
    let id = with_env(|env| {
        // SAFETY: JNI's, for as long as this call.
        let id = unsafe { JObject::from_raw(env, id as jni::sys::jobject) };
        Ok(get_string(env, &id))
    });
    match id {
        Ok(id) => PRESSED.press(id),
        Err(e) => log::error!("the notification pressed was not read: {e}"),
    }
}

/// `GashoActivity.nativeNotificationsAllowed`: what the person answered, or settled before.
///
/// # Safety
/// Called by JNI.
#[unsafe(no_mangle)]
unsafe extern "C" fn Java_org_Artofl_gasho_canary_GashoActivity_nativeNotificationsAllowed(
    _env: *mut c_void,
    _class: *mut c_void,
    allowed: u8,
) {
    let asked = std::mem::take(&mut *ASKED.lock().unwrap_or_else(PoisonError::into_inner));
    for tell in asked {
        tell.send(allowed != 0).ok();
    }
}
