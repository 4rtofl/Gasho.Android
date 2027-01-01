// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

//! The notifications pressed, told to the screens (`gasho_android::pressed`).

use std::sync::mpsc::{Receiver, channel};

use gasho_android::pressed::Pressed;

fn listen(pressed: &Pressed) -> Receiver<String> {
    let (tell, told) = channel();
    pressed.listen(Box::new(move |id| {
        tell.send(id).ok();
    }));
    told
}

fn all(told: &Receiver<String>) -> Vec<String> {
    told.try_iter().collect()
}

#[test]
fn one_pressed_before_the_screens_listen_is_told_once() {
    let pressed = Pressed::new();
    pressed.press("n1".into());
    pressed.press("n2".into());
    let told = listen(&pressed);
    assert_eq!(all(&told), ["n2"], "the last one pressed");
    pressed.press("n3".into());
    assert_eq!(all(&told), ["n3"]);
    assert!(all(&listen(&pressed)).is_empty(), "each is told once");
}

#[test]
fn the_screens_that_listen_last_are_told() {
    let pressed = Pressed::new();
    let (before, after) = (listen(&pressed), listen(&pressed));
    pressed.press("n1".into());
    assert!(all(&before).is_empty());
    assert_eq!(all(&after), ["n1"]);
}

// Android made the activity anew for the notification: the screens before it are gone, and still listen.
#[test]
fn one_pressed_as_the_screens_start_anew_waits_for_them() {
    let pressed = Pressed::new();
    let before = listen(&pressed);
    pressed.restart();
    pressed.press("n1".into());
    assert!(all(&before).is_empty());
    assert_eq!(all(&listen(&pressed)), ["n1"]);
}
