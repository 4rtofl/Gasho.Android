// SPDX-FileCopyrightText: 2026 4rtofl
//
// SPDX-License-Identifier: MPL-2.0

package org.Artofl.gasho.canary;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

/** What src/shell.rs asks of Android, from the thread the screens run on. */
@SuppressWarnings("unused")
final class ShellCalls {
    private static final String CHANNEL = "sessions";

    private ShellCalls() {}

    /** The name the person gave the phone, or its model's. */
    static String deviceName(Activity activity) {
        String name = Settings.Global.getString(activity.getContentResolver(), Settings.Global.DEVICE_NAME);
        return name == null || name.trim().isEmpty() ? Build.MODEL : name;
    }

    /**
     * Shows a notification, in the place of the last one of the same tag. Returns why it could not, or an empty text.
     *
     * @param waiting how many sessions wait for a confirmation, for the launchers that show a number on the icon
     */
    static String notify(Activity activity, String id, String title, String body, String tag, int waiting) {
        Context app = activity.getApplicationContext();
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled()) {
            return "Android の設定で、Gasho Canary の通知が許可されていません";
        }
        // Made once: as Android keeps it, with what the person changed of it, when it is there.
        manager.createNotificationChannel(new NotificationChannel(
                CHANNEL, app.getString(R.string.channel_sessions), NotificationManager.IMPORTANCE_HIGH));

        Intent open = new Intent(app, GashoActivity.class)
                // An action of its own for each: Android takes intents that differ in their extras alone for the same one.
                .setAction(GashoActivity.PRESSED + ":" + id)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra(GashoActivity.PRESSED, id);
        PendingIntent pressed = PendingIntent.getActivity(
                app, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder notification = new Notification.Builder(app, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(pressed)
                .setAutoCancel(true);
        if (waiting > 0) notification.setNumber(waiting);
        manager.notify(tag, 0, notification.build());
        return "";
    }
}
