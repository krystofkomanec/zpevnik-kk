package cz.zpevnikkk.songbook;

import android.content.*;
import android.os.Build;

public final class Startup extends BroadcastReceiver {
    static boolean supported() { return Build.VERSION.SDK_INT < 29; }
    static boolean enabled(Context context) {
        return supported() && context.getSharedPreferences("device", 0).getBoolean("startup", false);
    }
    @Override public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) && enabled(context)) {
            context.startActivity(new Intent(context, Songbook.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
        }
    }
}
