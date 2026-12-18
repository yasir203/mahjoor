package com.mahjoor.pixelpairs;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;

public final class MainActivity extends Activity {
    // This origin exists only inside WebView. Every response comes from the APK.
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView game;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // The bundled game uses JS. No native bridge is exposed.
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.night));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        game = new WebView(this);
        game.setBackgroundColor(getColor(R.color.night));
        WebSettings settings = game.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        game.setWebViewClient(new LocalGameClient());
        frame.addView(game);
        setContentView(frame);
        game.loadUrl(ORIGIN + "index.html");

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    private final class LocalGameClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            // A round never navigates away from the initial document.
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (url.startsWith(ORIGIN) && "GET".equals(request.getMethod())) {
                String file = url.substring(ORIGIN.length());
                String type = mimeType(file);
                if (type != null) {
                    try {
                        String encoding = type.startsWith("image/") ? null : "UTF-8";
                        return new WebResourceResponse(type, encoding, getAssets().open(file));
                    } catch (IOException missing) {
                        // Missing files must never fall through to a network request.
                    }
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }

        private String mimeType(String file) {
            if ("index.html".equals(file)) return "text/html";
            if ("script1.js".equals(file)) return "application/javascript";
            if ("style1.css".equals(file)) return "text/css";
            if (file.matches("art/[a-z]+\\.png") || "lion.jpg".equals(file)) return "image/png";
            if (file.matches("[a-zA-Z]+\\.jpg")) return "image/jpeg";
            return null;
        }
    }

    private void handleBack() {
        game.evaluateJavascript("typeof handleGameBack === 'function' && handleGameBack()", handled -> {
            if (!"true".equals(handled) && !isFinishing()) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onPause() {
        game.evaluateJavascript("typeof pause === 'function' && pause()", null);
        game.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        game.onResume();
    }

    @Override
    protected void onDestroy() {
        ((FrameLayout) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }
}
