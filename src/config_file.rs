// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! The settings, as the JSON the screens give: they hold the device's token. What it says is in no error and no log.

use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};

/// The file the settings are in, `config.json` of a folder no other app reads. Read and written by several threads.
pub struct ConfigFile {
    folder: PathBuf,
    /// Held while one is written.
    writing: Mutex<()>,
}

impl ConfigFile {
    /// `folder` is made as the first settings are saved.
    pub fn new(folder: PathBuf) -> Self {
        Self {
            folder,
            writing: Mutex::new(()),
        }
    }

    /// What was saved last, `None` before the first.
    pub fn read(&self) -> Result<Option<String>, String> {
        match fs::read_to_string(self.folder.join("config.json")) {
            Ok(json) => Ok(Some(json)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(e) => Err(format!("設定を読めませんでした：{e}")),
        }
    }

    /// Keeps `json`, on the storage once this returns; on an error, what was kept before is still there.
    pub fn save(&self, json: &str) -> Result<(), String> {
        let _writing = self.writing.lock().unwrap_or_else(PoisonError::into_inner);
        self.replace(json)
            .map_err(|e| format!("設定を保存できませんでした：{e}"))
    }

    /// Writes `json` beside the file, and puts it in its place whole.
    fn replace(&self, json: &str) -> io::Result<()> {
        fs::create_dir_all(&self.folder)?;
        let new = self.folder.join("config.json.new");
        let mut options = OpenOptions::new();
        options.write(true).create(true).truncate(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        let mut file = options.open(&new)?;
        file.write_all(json.as_bytes())?;
        file.sync_all()?;
        fs::rename(&new, self.folder.join("config.json"))?;
        // The rename itself, which only a folder's own sync keeps; a computer that has none still renamed it.
        File::open(&self.folder).and_then(|folder| folder.sync_all()).ok();
        Ok(())
    }
}
