// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! The notifications the person pressed, from Android's main thread to the screens, which may not have started yet.

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

/// Called with the id of a notification pressed, as Gasho.GPUI's `android_host::Opened`.
pub type Opened = Box<dyn Fn(String) + Send + Sync>;

#[derive(Default)]
pub struct Pressed(Mutex<State>);

#[derive(Default)]
struct State {
    /// The one pressed last while no screens listened.
    waiting: Option<String>,
    listener: Option<Arc<Opened>>,
}

impl Pressed {
    pub const fn new() -> Self {
        Self(Mutex::new(State {
            waiting: None,
            listener: None,
        }))
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The notification `id` was pressed: told to the screens, now or once they listen.
    pub fn press(&self, id: String) {
        let listener = {
            let mut state = self.state();
            let Some(listener) = state.listener.clone() else {
                state.waiting = Some(id);
                return;
            };
            listener
        };
        listener(id);
    }

    /// Has `opened` called from now on, in the place of the one before, and at once with the one that waits.
    pub fn listen(&self, opened: Opened) {
        let listener = Arc::new(opened);
        let waiting = {
            let mut state = self.state();
            state.listener = Some(listener.clone());
            state.waiting.take()
        };
        if let Some(id) = waiting {
            listener(id);
        }
    }

    /// The screens start anew with a new activity: the ones that listen now are gone, and what is pressed waits for the
    /// new ones.
    pub fn restart(&self) {
        self.state().listener = None;
    }
}
