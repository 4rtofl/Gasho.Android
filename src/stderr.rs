// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! What the screens write to stderr (`eprintln!`), which goes nowhere in an app of Android, to logcat.

use std::fs::File;
use std::io::{BufRead, BufReader};
use std::os::fd::{AsRawFd, FromRawFd, OwnedFd};
use std::thread;

/// Writes each line of the process's stdout and stderr to the log from now on.
pub fn to_log() {
    let mut ends = [0; 2];
    // SAFETY: `pipe` fills in the two descriptors, which are then owned here alone.
    let (read, write) = unsafe {
        if libc::pipe(ends.as_mut_ptr()) != 0 {
            log::warn!("stderr is not in the log: {}", std::io::Error::last_os_error());
            return;
        }
        (OwnedFd::from_raw_fd(ends[0]), OwnedFd::from_raw_fd(ends[1]))
    };
    for standard in [libc::STDOUT_FILENO, libc::STDERR_FILENO] {
        // SAFETY: both are open descriptors.
        unsafe { libc::dup2(write.as_raw_fd(), standard) };
    }
    thread::spawn(move || {
        for line in BufReader::new(File::from(read)).split(b'\n') {
            match line {
                Ok(line) => log::warn!(target: "stderr", "{}", String::from_utf8_lossy(&line)),
                Err(_) => return,
            }
        }
    });
}
