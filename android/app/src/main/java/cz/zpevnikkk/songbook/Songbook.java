package cz.zpevnikkk.songbook;

import android.app.*;
import android.content.*;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class Songbook extends Activity {
    private static final int PICK = 10, SAVE = 11, LOCATION = 12;
    private GeolocationPermissions.Callback locationReply;
    private String locationOrigin;
    private WebView book;
    private LocalContent content;
    private ValueCallback<Uri[]> pending;
    private String document;
    private boolean held;
    // Keep the system launch screen until the reader's first complete frame is available.
    private boolean waitingForReader = true;
    private final ViewTreeObserver.OnPreDrawListener firstDraw = () -> !waitingForReader;
    private final Runnable unlockDraw = this::showReader;
    private void showReader() {
        if (!waitingForReader) return;
        waitingForReader = false;
        book.removeCallbacks(unlockDraw);
        book.getViewTreeObserver().removeOnPreDrawListener(firstDraw);
        book.invalidate();
    }
    private void readerReady() {
        if (!waitingForReader || isDestroyed()) return;
        book.postVisualStateCallback(1, new WebView.VisualStateCallback() {
            @Override public void onComplete(long requestId) { showReader(); }
        });
    }
    private final Runnable restoreBars = () -> {
        if (hasWindowFocus() && !isFinishing() && !isDestroyed()) fullscreen();
    };
    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        fullscreen();
        book = new WebView(this);
        book.setBackgroundColor(0xff193e32);
        setContentView(book);
        // Android 7 can leave both bars over the play controls after closing the IME.
        getWindow().getDecorView().setOnSystemUiVisibilityChangeListener(flags -> {
            if ((flags & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) == 0) restoreFullscreenSoon();
        });
        WebSettings options = book.getSettings();
        options.setJavaScriptEnabled(true);
        options.setDomStorageEnabled(true);
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        options.setGeolocationEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(book,false);
        PackageInfo installed;
        try {
            installed = getPackageManager().getPackageInfo(getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
        content = new LocalContent(getAssets(), installed);
        book.setWebViewClient(content);
        book.setWebChromeClient(new Chrome());
        book.getViewTreeObserver().addOnPreDrawListener(firstDraw);
        // Fail open if a broken or outdated WebView never returns a frame callback.
        book.postDelayed(unlockDraw, 2000);
        book.loadUrl(content.page);
        SharedPreferences device = getSharedPreferences("device", 0);
        if (device.getInt("lastShownBuild", 0) != installed.versionCode) {
            toast("Zpěvník KK · APK " + installed.versionCode);
            device.edit().putInt("lastShownBuild", installed.versionCode).apply();
        }
        if (Startup.supported() && !getSharedPreferences("device",0).contains("startup")) preferences();
    }
    private void restoreFullscreenSoon() {
        book.removeCallbacks(restoreBars);
        book.postDelayed(restoreBars, 450);
    }
    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_UP &&
                (getWindow().getDecorView().getSystemUiVisibility() & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0) {
            restoreFullscreenSoon();
        }
        return super.dispatchTouchEvent(event);
    }
    private void preferences() {
        if (!Startup.supported()) return;
        new AlertDialog.Builder(this).setTitle("Zpěvník KK")
            .setMessage("Open automatically after this tablet starts?\n\nHold Back to change this setting.")
            .setPositiveButton("Auto-start",(d,which)->setBoot(true))
            .setNegativeButton("Manual only",(d,which)->setBoot(false))
            .setCancelable(getSharedPreferences("device",0).contains("startup")).show();
    }
    private void setBoot(boolean yes) {
        getSharedPreferences("device",0).edit().putBoolean("startup",yes).apply();
        Toast.makeText(this,yes?"Auto-start on":"Auto-start off",Toast.LENGTH_SHORT).show();
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if(e.getKeyCode()==KeyEvent.KEYCODE_BACK && Startup.supported()) {
            if(e.getAction()==KeyEvent.ACTION_DOWN && e.getRepeatCount()==0) held=false;
            if(e.isLongPress() && !held) { held=true; preferences(); return true; }
            if(held) return true;
        }
        return super.dispatchKeyEvent(e);
    }
    @Override public void onBackPressed() {
        if(book.canGoBack()) book.goBack(); else moveTaskToBack(true);
    }
    private void finishLocation(boolean allowed) {
        GeolocationPermissions.Callback reply = locationReply;
        String origin = locationOrigin;
        locationReply = null;
        locationOrigin = null;
        if (reply != null) reply.invoke(origin, allowed && content.page.equals(book.getUrl()), false);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(code, permissions, grants);
        if (code == LOCATION) finishLocation(grants.length == 1 && grants[0] == PackageManager.PERMISSION_GRANTED);
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (!(LocalContent.ORIGIN.equals(origin) || (LocalContent.ORIGIN + "/").equals(origin))
                    || !content.page.equals(book.getUrl()) || locationReply != null) {
                cb.invoke(origin, false, false);
                return;
            }
            locationReply = cb;
            locationOrigin = origin;
            String coarse = android.Manifest.permission.ACCESS_COARSE_LOCATION;
            if (checkSelfPermission(coarse) == PackageManager.PERMISSION_GRANTED) finishLocation(true);
            else requestPermissions(new String[]{coarse}, LOCATION);
        }

        @Override public void onGeolocationPermissionsHidePrompt() {
            locationReply = null;
            locationOrigin = null;
        }

        @Override public boolean onJsPrompt(WebView view,String url,String message,String value,JsPromptResult result) {
            if(!content.page.equals(url)) { result.cancel(); return true; }
            if("kk-ready".equals(message)) {
                result.confirm("");
                book.post(Songbook.this::readerReady);
                return true;
            }
            if("kk-play".equals(message)) {
                book.setKeepScreenOn("1".equals(value));
                restoreFullscreenSoon();
                result.confirm(""); return true;
            }
            if(message.startsWith("kk-export:")) {
                result.confirm("");
                if(document==null && value!=null && value.length()<8*1024*1024) {
                    String name=message.substring("kk-export:".length());
                    if(!name.matches("[a-zA-Z0-9._-]{1,100}\\.json")) name="songbook.json";
                    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE,name);
                    document=value;
                    try { startActivityForResult(save,SAVE); }
                    catch(ActivityNotFoundException ex){document=null;toast("No file picker installed");}
                } else toast("Export unavailable");
                return true;
            }
            return false;
        }
        @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params) {
            if(pending!=null) pending.onReceiveValue(null);
            pending=cb;
            Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(open,PICK); }
            catch(ActivityNotFoundException ex){pending=null;cb.onReceiveValue(null);toast("No file picker installed");}
            return true;
        }
    }
    private void toast(String message) { Toast.makeText(this,message,Toast.LENGTH_SHORT).show(); }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK && data!=null ? data.getData() : null;
        if(uri!=null && !"content".equals(uri.getScheme())) uri=null;
        if(request==PICK && pending!=null) {
            pending.onReceiveValue(uri==null ? null : new Uri[]{uri});
            pending=null;
        }
        if(request==SAVE && document!=null) {
            final String payload=document;
            final Uri dest=uri;
            document=null;
            if(dest!=null) new Thread(()->{
                try(OutputStream output=getContentResolver().openOutputStream(dest,"wt")){
                    if(output==null) throw new IOException("No output");
                    output.write(payload.getBytes(StandardCharsets.UTF_8));
                } catch(IOException | SecurityException e){runOnUiThread(()->toast("Could not save file"));return;}
                runOnUiThread(()->toast("Saved"));
            }).start();
        }
    }
    @Override protected void onPause(){book.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();book.onResume();fullscreen();}
    @Override protected void onDestroy(){
        finishLocation(false);
        showReader();
        book.removeCallbacks(restoreBars);
        if(pending!=null)pending.onReceiveValue(null);
        ((ViewGroup)book.getParent()).removeView(book);
        book.destroy();
        super.onDestroy();
    }
}
