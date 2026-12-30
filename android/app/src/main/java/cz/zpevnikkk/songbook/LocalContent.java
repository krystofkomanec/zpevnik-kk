package cz.zpevnikkk.songbook;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;

final class LocalContent extends WebViewClient {
    final String page;
    private static final String REPO = "https://github.com/krystofkomanec/zpevnik-kk/";
    private static final String WEB = "https://krystofkomanec.github.io/zpevnik-kk/";
    private static final String RAW = "https://raw.githubusercontent.com/krystofkomanec/zpevnik-kk/main/";
    private static final String API = "https://api.github.com/repos/krystofkomanec/zpevnik-kk/contents/";
    static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String REPORTS = "https://krystofkomanec.cz/zpevnik/report.php";
    private static final String FORECAST = "https://api.open-meteo.com/v1/forecast";
    private static final String PLACES = "https://geocoding-api.open-meteo.com/v1/search";
    private static final String POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
        + "img-src data: blob:; connect-src " + RAW + " " + WEB + " " + API + " " + FORECAST + " " + PLACES + " " + REPORTS + " blob:; "
        + "worker-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
    private final AssetManager assets;
    private final String adapter;

    LocalContent(AssetManager assets, PackageInfo installed) {
        this.assets = assets;
        // A fresh document URL per APK, on the same origin as the user's local data.
        page = Uri.parse(ORIGIN + "/index.html").buildUpon()
            .appendQueryParameter("apk", Integer.toString(installed.versionCode))
            .appendQueryParameter("version", installed.versionName).build().toString();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(assets.open("platform.js"), "UTF-8"))) {
            StringBuilder js = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) js.append(line).append('\n');
            adapter = js.toString();
        } catch (IOException e) {
            throw new IllegalStateException("Missing platform.js", e);
        }
    }

    @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
        String url = request.getUrl().toString();
        if (page.equals(url)) return false;
        boolean issue = url.matches(java.util.regex.Pattern.quote(REPO) + "issues/[1-9][0-9]*");
        if (request.isForMainFrame() && request.hasGesture() &&
            (issue || url.equals(REPO + "upload/main/inbox") || url.equals(REPO + "releases") ||
             url.equals("https://open-meteo.com/") ||
             url.equals("https://krystofkomanec.github.io/zpevnik-kk/download.html") ||
             url.equals(REPO + "releases/latest/download/zpevnik-kk.apk") ||
             url.equals(REPO + "releases/latest/download/zpevnik-kk.html") ||
             url.equals(REPO + "releases/latest/download/library.json"))) {
            try {
                w.getContext().startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(w.getContext(), "No browser installed", Toast.LENGTH_SHORT).show();
            }
        }
        return true;
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
        Uri u = request.getUrl();
        if (request.isForMainFrame() && page.equals(u.toString())) {
            try {
                Map<String,String> headers = new HashMap<>();
                headers.put("Content-Security-Policy", POLICY);
                headers.put("Cache-Control", "no-store");
                headers.put("Referrer-Policy", "no-referrer");
                return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers, assets.open("index.html"));
            } catch (IOException e) {
                return blocked();
            }
        }
        if (!request.isForMainFrame() && REPORTS.equals(u.toString()) &&
            ("POST".equals(request.getMethod()) || "OPTIONS".equals(request.getMethod()))) return null;
        String base = u.buildUpon().clearQuery().fragment(null).build().toString();
        if (!request.isForMainFrame() && ("GET".equals(request.getMethod()) || "OPTIONS".equals(request.getMethod())) &&
            (base.equals(FORECAST) || base.equals(PLACES) ||
             base.equals(WEB+"version.json") || base.equals(WEB+"library.json") ||
             base.equals(RAW+"version.json") || base.equals(RAW+"library.json") ||
             base.equals(API+"version.json") || base.equals(API+"library.json"))) return null;
        return blocked();
    }

    private WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @Override public void onPageFinished(WebView view, String url) {
        if (page.equals(url)) view.evaluateJavascript(adapter, null);
    }
}
