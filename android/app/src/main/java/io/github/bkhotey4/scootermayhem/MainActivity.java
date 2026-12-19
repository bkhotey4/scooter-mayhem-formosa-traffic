package io.github.bkhotey4.scootermayhem;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.webkit.WebViewAssetLoader;

/**
 * Hosts the web game in a full-screen WebView. The game files are bundled in assets/www and
 * served from https://appassets.androidplatform.net/ so the page gets a normal secure origin
 * (WebGL, Web Audio, localStorage all behave like in Chrome) and loads without any network.
 */
public class MainActivity extends Activity {
    static final String TAG = "SMF";
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/index.html";
    /** Added to the WebView user agent; the web code uses it to skip the service worker and the "add to home screen" button. */
    static final String UA_MARK = "SMFAndroidApp/";

    private FrameLayout root;
    private WebView web;
    private WebViewAssetLoader assetLoader;
    private final Handler main = new Handler(Looper.getMainLooper());
    private long lastBackAt = 0;
    private long loadStartedAt = 0;
    private String lastProbe = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(20, 20, 20));
        setContentView(root);
        // Keep the game clear of a notch / punch-hole camera (the page has no safe-area CSS),
        // so HUD corners are never hidden. Android 15+ always draws the app edge to edge.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                DisplayCutout c = insets.getDisplayCutout();
                v.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
            } else {
                v.setPadding(0, 0, 0, 0);
            }
            return insets;
        });
        enterImmersive();

        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/", new GamePathHandler(new WebViewAssetLoader.AssetsPathHandler(this)))
                .build();

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        createWebView();
        if (savedInstanceState == null || !restoreWeb(savedInstanceState)) loadGame();
    }

    /** Maps "/", "/?map=…" and other folder URLs to index.html, everything else to assets/www/<path>. */
    static final class GamePathHandler implements WebViewAssetLoader.PathHandler {
        private final WebViewAssetLoader.AssetsPathHandler assets;
        GamePathHandler(WebViewAssetLoader.AssetsPathHandler assets) { this.assets = assets; }
        @Override
        public WebResourceResponse handle(@NonNull String path) {
            if (path.isEmpty() || path.endsWith("/")) path = path + "index.html";
            return assets.handle("www/" + path);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void createWebView() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(20, 20, 20));
        web.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        // Phone font-size settings must not blow up the HUD text.
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " " + UA_MARK + BuildConfig.VERSION_NAME);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOST.equals(uri.getHost())) return false;
                // Outside links (GitHub, maps…) open in the phone's browser instead of replacing the game.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // The page's process was killed (usually the phone ran short of memory). Without this the
                // whole app would crash; instead start a fresh WebView and reload the game.
                Log.w(TAG, "renderer gone, crashed=" + (Build.VERSION.SDK_INT >= 26 && detail.didCrash()));
                if (view == web) {
                    root.removeView(web);
                    web.destroy();
                    web = null;
                    main.post(() -> {
                        createWebView();
                        loadGame();
                        Toast.makeText(MainActivity.this, R.string.renderer_restarted, Toast.LENGTH_LONG).show();
                    });
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                String line = "console " + m.messageLevel() + ": " + m.message()
                        + " (" + m.sourceId() + ":" + m.lineNumber() + ")";
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, line);
                else if (m.messageLevel() == ConsoleMessage.MessageLevel.WARNING) Log.w(TAG, line);
                else Log.i(TAG, line);
                return true;
            }
        });

        root.addView(web);
    }

    private void loadGame() {
        loadStartedAt = SystemClock.elapsedRealtime();
        lastProbe = "";
        web.loadUrl(START_URL);
        main.removeCallbacks(probe);
        main.postDelayed(probe, 2000);
    }

    /**
     * Logs the loading-screen state to logcat while the game starts (tag SMF, "SMF-STATE …").
     * Lets `adb logcat -s SMF` (and the CI emulator check) see whether loading finished.
     */
    private final Runnable probe = new Runnable() {
        @Override
        public void run() {
            if (web == null) return;
            final long secs = (SystemClock.elapsedRealtime() - loadStartedAt) / 1000;
            web.evaluateJavascript(
                    "(function(){var l=document.getElementById('game-loader');"
                            + "var g=document.getElementById('boot-guard-text');"
                            + "var p=document.getElementById('loader-pct-display');"
                            + "return JSON.stringify({loader:l?(l.classList.contains('fade-out')?'done':'loading'):'gone',"
                            + "pct:p?p.textContent:'',guard:g?g.textContent:''});})()",
                    value -> {
                        if (value != null && !value.equals(lastProbe)) {
                            lastProbe = value;
                            Log.i(TAG, "SMF-STATE t=" + secs + "s " + value);
                        }
                        boolean finished = value != null && (value.contains("done") || value.contains("gone"));
                        if (!finished && secs < 300) main.postDelayed(probe, 2000);
                    });
        }
    };

    private boolean restoreWeb(Bundle state) {
        try {
            return web.restoreState(state) != null;
        } catch (RuntimeException e) {
            return false;
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        long now = SystemClock.elapsedRealtime();
        if (now - lastBackAt < 1800) {
            moveTaskToBack(true);
            return;
        }
        lastBackAt = now;
        // Back acts like Esc in the browser version: pause menu / close the open panel.
        if (web != null) {
            web.evaluateJavascript(
                    "(function(){var t=document.activeElement||document.body;"
                            + "var o={key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true};"
                            + "t.dispatchEvent(new KeyboardEvent('keydown',o));"
                            + "t.dispatchEvent(new KeyboardEvent('keyup',o));})()", null);
        }
        Toast.makeText(this, R.string.press_back_again, Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            web.onPause();
            web.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        enterImmersive();
        if (web != null) {
            web.resumeTimers();
            web.onResume();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterImmersive();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void enterImmersive() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }
}
