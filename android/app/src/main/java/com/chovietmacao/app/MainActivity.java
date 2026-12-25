package com.chovietmacao.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.ColorUtils;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;

/** Cả app là một cửa sổ mở web của chợ, cộng những việc trang web trong app không tự làm được: chọn ảnh, micro, vị trí, chia sẻ, lưu ảnh, đọc thành tiếng, mở ứng dụng khác, đăng nhập Google. */
public final class MainActivity extends ComponentActivity {
    private static final String HOME = BuildConfig.HOME;
    private static final String ORIGIN = HOME.substring(0, HOME.length() - 1);

    private View root;
    private ViewGroup page;
    private View opening;
    private View offline;
    private WebView web;
    private boolean isFailed;
    private Speech speech;

    private ValueCallback<Uri[]> choosing;
    private File photo;
    private Consumer<Boolean> asking;
    private final ActivityResultLauncher<Intent> chooser = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), (r) -> {
        ValueCallback<Uri[]> to = choosing;
        choosing = null;
        if (to != null) to.onReceiveValue(r.getResultCode() == Activity.RESULT_OK ? Files.picked(this, r.getData(), photo) : null);
        photo = null;
    });
    private final ActivityResultLauncher<String[]> permissions = registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), (r) -> {
        Consumer<Boolean> to = asking;
        asking = null;
        if (to != null) to.accept(r.containsValue(true)); // vị trí: cho vị trí gần đúng cũng dùng được
    });

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        setContentView(R.layout.main);
        root = findViewById(R.id.root);
        page = findViewById(R.id.page);
        opening = findViewById(R.id.opening);
        offline = findViewById(R.id.offline);
        findViewById(R.id.retry).setOnClickListener((v) -> retry());
        // Chừa thanh trạng thái, thanh điều hướng và bàn phím. Phần chừa ra mang màu của trang.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        paintBars(getColor(R.color.ground));
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { if (!isFailed && web.canGoBack()) web.goBack(); else moveTaskToBack(true); }
        });

        speech = new Speech(this);
        openWeb();
        String asked = Links.fromOutside(getIntent().getDataString(), HOME, getPackageName());
        String before = saved == null ? null : Links.fromOutside(saved.getString("url"), HOME, getPackageName());
        web.loadUrl(before != null ? before : asked != null ? asked : HOME);
        new Thread(() -> Files.clean(this), "don-tep").start();
        Update.check(getSharedPreferences("app", MODE_PRIVATE), (name, url) -> runOnUiThread(() -> offerUpdate(name, url)));
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        String url = Links.fromOutside(intent.getDataString(), HOME, getPackageName());
        if (url != null) web.loadUrl(url);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (isFailed) retry();
    }
    @Override
    protected void onSaveInstanceState(@NonNull Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("url", web.getUrl());
    }
    @Override
    protected void onStop() {
        super.onStop();
        speech.stop();
    }
    @Override
    protected void onDestroy() {
        speech.close();
        page.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    /* ---- Trang web ---- */
    @SuppressLint("SetJavaScriptEnabled") // chỉ mở đúng web của chợ, địa chỉ khác đều ra ngoài app
    private void openWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.ground));
        page.addView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false); // chuông cuộc gọi
        s.setSupportMultipleWindows(true); // liên kết mở trang mới đi qua onCreateWindow
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100); // giống Chrome: cỡ chữ của trang đã đủ lớn, phóng theo máy sẽ vỡ khung
        s.setUserAgentString(s.getUserAgentString() + " ChoVietApp/" + BuildConfig.VERSION_NAME);
        web.setWebViewClient(new Page());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, agent, disposition, type, size) -> openOutside(url));
        Set<String> mine = Set.of(ORIGIN);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "ChoViet", mine, (view, message, origin, isMain, reply) -> { if (isMain && message.getData() != null) hear(message.getData(), reply); });
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(web, script(), mine);
    }

    private String script() {
        try (InputStream in = getAssets().open("cau-noi.js")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) { throw new IllegalStateException(e); }
    }

    private void retry() {
        isFailed = false;
        offline.setVisibility(View.GONE);
        opening.setVisibility(View.VISIBLE);
        String url = web.getUrl();
        if (url == null || Links.where(url, HOME) != Links.Where.INSIDE) web.loadUrl(HOME); else web.reload();
    }
    private void fail() {
        isFailed = true;
        opening.setVisibility(View.GONE);
        offline.setVisibility(View.VISIBLE);
        paintBars(getColor(R.color.ground));
    }

    /** Trả về true khi đã lo xong, trang trong app giữ nguyên. */
    private boolean route(String url) {
        switch (Links.where(url, HOME)) {
            case INSIDE: return false;
            case LOGIN: openTab(Links.login(url, HOME)); return true;
            case WEB: openOutside(url); return true;
            case APP: openApp(url); return true;
            default: Log.w("ChoViet", "Không mở địa chỉ lạ"); return true;
        }
    }

    private final class Page extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
            String url = r.getUrl().toString();
            if (r.isForMainFrame()) return route(url);
            return !url.startsWith("https://"); // bản đồ OpenStreetMap nhúng trong trang
        }
        @Override public void onPageStarted(WebView view, String url, Bitmap icon) { isFailed = false; speech.stop(); }
        @Override public void onPageCommitVisible(WebView view, String url) {
            if (isFailed) return;
            opening.setVisibility(View.GONE);
            offline.setVisibility(View.GONE);
        }
        /** Mạng chập chờn: trang về được mà tệp khởi động rơi mất thì màn hình trống mãi, cũng phải báo. Các tệp sau đó do chính tệp này lo. */
        @Override public void onReceivedError(WebView view, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() || r.getUrl().toString().equals(HOME + "js/boot.js")) fail(); }
        @Override public void onReceivedHttpError(WebView view, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame() && e.getStatusCode() >= 500) fail(); }
        @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError e) {
            handler.cancel(); // không bao giờ bỏ qua chứng chỉ sai
            if (e.getUrl() != null && e.getUrl().equals(view.getUrl())) fail();
        }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate(); // máy thiếu bộ nhớ nên Android tắt phần trang web: mở lại đúng trang đang xem
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (choosing != null) choosing.onReceiveValue(null);
            choosing = done;
            photo = null;
            List<String> types = Files.types(p);
            boolean isPhoto = Files.allStart(types, "image/");
            try {
                Intent camera = null;
                if (isPhoto) { photo = Files.newPhoto(MainActivity.this); camera = Files.camera(MainActivity.this, photo); if (camera.resolveActivity(getPackageManager()) == null) camera = null; }
                if (camera != null && p.isCaptureEnabled()) { chooser.launch(camera); return true; }
                Intent pick = Intent.createChooser(Files.picker(types, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE), getString(isPhoto ? R.string.pick_photo : R.string.pick_file));
                if (camera != null) pick.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
                chooser.launch(pick);
            } catch (IOException | ActivityNotFoundException e) {
                choosing = null;
                done.onReceiveValue(null);
                say(R.string.no_app);
            }
            return true;
        }
        @Override public void onPermissionRequest(PermissionRequest r) {
            boolean isMic = Arrays.equals(r.getResources(), new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            if (!isMic || Links.where(r.getOrigin().toString(), HOME) != Links.Where.INSIDE) { r.deny(); return; }
            allow((ok) -> { if (ok) r.grant(r.getResources()); else r.deny(); }, Manifest.permission.RECORD_AUDIO);
        }
        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback done) {
            if (Links.where(origin, HOME) != Links.Where.INSIDE) { done.invoke(origin, false, false); return; }
            allow((ok) -> done.invoke(origin, ok, false), Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        /** Liên kết mở cửa sổ mới: một WebView tạm chỉ để biết địa chỉ rồi bỏ. */
        @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean byUser, Message result) {
            if (!byUser) return false;
            WebView temp = new WebView(MainActivity.this);
            temp.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                    String url = r.getUrl().toString();
                    if (Links.where(url, HOME) == Links.Where.INSIDE) openTab(url); else route(url);
                    v.post(v::destroy);
                    return true;
                }
            });
            ((WebView.WebViewTransport) result.obj).setWebView(temp);
            result.sendToTarget();
            return true;
        }
        @Override public boolean onJsAlert(WebView view, String url, String text, JsResult r) { return ask(text, r, false); }
        @Override public boolean onJsConfirm(WebView view, String url, String text, JsResult r) { return ask(text, r, true); }
        private boolean ask(String text, JsResult r, boolean canRefuse) {
            if (isFinishing()) { r.cancel(); return true; }
            AlertDialog.Builder b = new AlertDialog.Builder(MainActivity.this).setMessage(text).setPositiveButton(R.string.ok, (d, w) -> r.confirm()).setOnCancelListener((d) -> r.cancel());
            if (canRefuse) b.setNegativeButton(R.string.cancel, (d, w) -> r.cancel());
            b.show();
            return true;
        }
        @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    }

    /* ---- Quyền: chỉ hỏi đúng lúc người dùng bấm việc cần tới ---- */
    private void allow(Consumer<Boolean> then, String... names) {
        for (String name : names) if (ContextCompat.checkSelfPermission(this, name) == PackageManager.PERMISSION_GRANTED) { then.accept(true); return; }
        if (asking != null) { then.accept(false); return; }
        asking = then;
        permissions.launch(names);
    }

    /* ---- Mở ra ngoài ---- */
    /** Trang của người khác: có ứng dụng riêng (Facebook, Google Maps) thì mở ứng dụng đó, không thì mở trình duyệt đè lên app, bấm X là về. */
    private void openOutside(String url) {
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER));
                return;
            } catch (ActivityNotFoundException e) { /* chỉ trình duyệt mở được */ }
        }
        openTab(url);
    }
    private void openTab(String url) {
        CustomTabsIntent tab = new CustomTabsIntent.Builder().setShowTitle(true).build();
        String browser = CustomTabsClient.getPackageName(this, null);
        if (browser != null) tab.intent.setPackage(browser); // chỉ định rõ trình duyệt, nếu không liên kết của chợ lại quay về app
        try { tab.launchUrl(this, Uri.parse(url)); } catch (ActivityNotFoundException e) { say(R.string.no_app); }
    }
    private void openApp(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (ActivityNotFoundException | SecurityException e) { say(R.string.no_app); }
    }

    /* ---- Trang nhờ app làm (assets/cau-noi.js) ---- */
    private void hear(String text, JavaScriptReplyProxy reply) {
        int id = 0;
        boolean ok = false;
        try {
            JSONObject m = new JSONObject(text);
            id = m.optInt("id");
            switch (m.getString("k")) {
                case "bar": paintBars(Color.parseColor(m.getString("color"))); ok = true; break;
                case "awake":
                    if (m.getBoolean("on")) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    ok = true;
                    break;
                case "copy": getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("", m.getString("text"))); ok = true; break;
                case "share": startActivity(Files.share(this, m.optString("title"), m.optString("text"), items(m.optJSONArray("files")))); ok = true; break;
                case "save": keep(items(new JSONArray().put(m.getJSONObject("file"))).get(0)); ok = true; break;
                case "voices": speech.languages((all) -> reply.postMessage("{\"voices\":" + new JSONArray(all) + "}")); ok = true; break;
                case "speak": {
                    String said = String.valueOf(m.getInt("say"));
                    speech.say(said, m.getString("text"), m.getString("lang"), (float) m.optDouble("rate", 1), (done) -> reply.postMessage("{\"said\":" + said + ",\"ok\":" + done + "}"));
                    ok = true;
                    break;
                }
                case "hush": speech.stop(); ok = true; break;
                default: Log.w("ChoViet", "Việc lạ");
            }
        } catch (JSONException | IOException | IllegalArgumentException | ActivityNotFoundException e) { Log.w("ChoViet", "Chưa làm được việc trang nhờ", e); }
        if (id != 0) reply.postMessage("{\"id\":" + id + ",\"ok\":" + ok + "}");
    }
    private static List<Files.Item> items(JSONArray all) throws JSONException {
        List<Files.Item> out = new ArrayList<>();
        for (int i = 0; all != null && i < all.length(); i++) {
            JSONObject f = all.getJSONObject(i);
            out.add(new Files.Item(f.optString("name"), f.optString("type"), Base64.decode(f.getString("data"), Base64.DEFAULT)));
        }
        return out;
    }
    private void keep(Files.Item item) throws IOException {
        if (item.type.equals("text/calendar")) { try { startActivity(Files.open(this, item)); return; } catch (ActivityNotFoundException e) { /* máy không có Lịch: lưu tệp */ } }
        try {
            if (Files.save(this, item)) say(item.type.startsWith("image/") ? R.string.saved_photo : R.string.saved_file);
            else startActivity(Files.share(this, "", "", List.of(item)));
        } catch (IOException | RuntimeException e) { say(R.string.save_failed); throw e; }
    }

    private void paintBars(int color) {
        root.setBackgroundColor(color);
        opening.setBackgroundColor(color);
        boolean isLight = ColorUtils.calculateLuminance(color) > 0.4;
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), root);
        c.setAppearanceLightStatusBars(isLight);
        c.setAppearanceLightNavigationBars(isLight);
    }
    private void say(int text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    private void offerUpdate(String name, String url) {
        if (isFinishing() || isDestroyed()) return;
        new AlertDialog.Builder(this).setTitle(R.string.update_title).setMessage(getString(R.string.update_text, name)).setPositiveButton(R.string.update_yes, (d, w) -> openTab(url)).setNegativeButton(R.string.later, null).show();
    }
}
