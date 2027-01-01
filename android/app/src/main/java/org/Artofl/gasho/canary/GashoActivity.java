// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

package org.Artofl.gasho.canary;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

import dev.gpui.mobile.GpuiActivity;

/**
 * The app's one activity: gpui-mobile's, which starts android_main (src/lib.rs) and draws the screens. It tells the
 * screens which notification was pressed, and whether the person allows them (src/shell.rs).
 */
public final class GashoActivity extends GpuiActivity {
    /** The notification pressed, by its id, in the intent {@link ShellCalls#notify} gives it. */
    static final String PRESSED = "org.Artofl.gasho.canary.PRESSED";

    private static final int ALLOW_NOTIFICATIONS = 1;

    /** Android's dialog is open: it takes one request at a time. */
    private boolean asking;

    @Override
    protected void onCreate(Bundle state) {
        // Loads the library, which has the native methods below.
        super.onCreate(state);
        nativeStarted();
        // Made anew, or opened from the list of recent apps, it still has the intent of the notification pressed before.
        boolean again = state != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (!again) tellPressed(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        tellPressed(intent);
    }

    private static void tellPressed(Intent intent) {
        String id = intent.getStringExtra(PRESSED);
        if (id != null) nativeNotificationPressed(id);
    }

    /** Asks the person to allow the notifications, unless that is settled, and tells the answer. From any thread. */
    @SuppressWarnings("unused") // src/shell.rs
    public void allowNotifications() {
        runOnUiThread(() -> {
            boolean ask = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                    // True once the person refused: Android would ask again.
                    && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS);
            if (!ask) {
                tellAllowed();
            } else if (!asking) {
                asking = true;
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, ALLOW_NOTIFICATIONS);
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != ALLOW_NOTIFICATIONS) return;
        asking = false;
        // None: the dialog of the activity before this one is still open, and its answer comes here.
        if (results.length > 0) tellAllowed();
    }

    private void tellAllowed() {
        nativeNotificationsAllowed(getSystemService(NotificationManager.class).areNotificationsEnabled());
    }

    private static native void nativeStarted();

    private static native void nativeNotificationPressed(String id);

    private static native void nativeNotificationsAllowed(boolean allowed);
}
