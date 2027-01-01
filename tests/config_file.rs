// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! The settings as the shell keeps them (`gasho_android::config_file`): they hold the device's token.

use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::thread;

use gasho_android::config_file::ConfigFile;

/// A folder of the test's own, not there yet.
fn folder(name: &str) -> PathBuf {
    let folder = std::env::temp_dir().join(format!("gasho-android-{}-{name}", std::process::id()));
    fs::remove_dir_all(&folder).ok();
    folder
}

#[test]
fn what_was_saved_last_is_read_back_and_nothing_before_the_first() {
    let folder = folder("saved");
    let kept = ConfigFile::new(folder.clone());
    assert_eq!(kept.read(), Ok(None));
    kept.save(r#"{"server":"http://a","token":"1"}"#).unwrap();
    kept.save(r#"{"server":"http://b"}"#).unwrap();
    assert_eq!(kept.read().unwrap().as_deref(), Some(r#"{"server":"http://b"}"#));
    // As the app starts anew.
    let again = ConfigFile::new(folder.clone());
    assert_eq!(again.read().unwrap().as_deref(), Some(r#"{"server":"http://b"}"#));
    // Nothing else is left with a token in it.
    let left: Vec<_> = fs::read_dir(&folder)
        .unwrap()
        .map(|one| one.unwrap().file_name())
        .collect();
    assert_eq!(left, ["config.json"]);
    fs::remove_dir_all(folder).unwrap();
}

#[test]
fn what_was_saved_before_stays_when_it_cannot_be_saved() {
    let folder = folder("refused");
    let kept = ConfigFile::new(folder.clone());
    kept.save("{}").unwrap();
    // A folder where the new file is written first.
    fs::create_dir(folder.join("config.json.new")).unwrap();
    let why = kept.save(r#"{"token":"gasho-secret-1"}"#).unwrap_err();
    assert!(
        !why.contains("gasho-secret-1"),
        "the reason is shown, and the token is not: {why}"
    );
    assert_eq!(kept.read().unwrap().as_deref(), Some("{}"));
    fs::remove_dir_all(folder).unwrap();
}

#[cfg(unix)]
#[test]
fn no_other_user_reads_the_file() {
    use std::os::unix::fs::PermissionsExt;

    let folder = folder("mode");
    ConfigFile::new(folder.clone()).save("{}").unwrap();
    let mode = fs::metadata(folder.join("config.json")).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);
    fs::remove_dir_all(folder).unwrap();
}

#[test]
fn saved_from_several_threads_it_is_whole() {
    let folder = folder("threads");
    let kept = Arc::new(ConfigFile::new(folder.clone()));
    let texts: Vec<String> = (0..8u8)
        .map(|n| char::from(b'a' + n).to_string().repeat(50_000))
        .collect();
    let saving: Vec<_> = texts
        .iter()
        .cloned()
        .map(|text| {
            let kept = kept.clone();
            thread::spawn(move || {
                for _ in 0..10 {
                    kept.save(&text).unwrap();
                    assert!(kept.read().unwrap().is_some_and(|read| read.len() == 50_000));
                }
            })
        })
        .collect();
    for thread in saving {
        thread.join().unwrap();
    }
    assert!(texts.contains(&kept.read().unwrap().unwrap()));
    fs::remove_dir_all(folder).unwrap();
}
