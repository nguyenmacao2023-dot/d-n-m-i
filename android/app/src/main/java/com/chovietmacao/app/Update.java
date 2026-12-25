package com.chovietmacao.app;

import android.content.SharedPreferences;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.function.BiConsumer;

/** Hỏi web xem có bản app mới không, bằng tệp ung-dung.json. Mỗi ngày nhắc nhiều nhất một lần; tệp chưa có hoặc mất mạng thì im lặng. */
final class Update {
    private static final long DAY = 86400000L;

    private Update() { }

    static void check(SharedPreferences prefs, BiConsumer<String, String> onNew) {
        if (System.currentTimeMillis() - prefs.getLong("nhac", 0) < DAY) return;
        new Thread(() -> {
            try {
                JSONObject a = new JSONObject(read(BuildConfig.HOME + "ung-dung.json")).getJSONObject("android");
                String url = a.optString("tai");
                if (a.optInt("so") <= BuildConfig.VERSION_CODE || !Links.isOurDownload(url, BuildConfig.HOME)) return;
                prefs.edit().putLong("nhac", System.currentTimeMillis()).apply();
                onNew.accept(a.optString("ten"), url);
            } catch (Exception e) { Log.i("ChoViet", "Chưa hỏi được bản mới: " + e); }
        }, "ban-moi").start();
    }

    private static String read(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(8000);
        c.setInstanceFollowRedirects(false);
        try (InputStream in = c.getInputStream()) {
            if (c.getResponseCode() != 200) throw new IllegalStateException("HTTP " + c.getResponseCode());
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0 && out.size() < 65536; ) out.write(buffer, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } finally { c.disconnect(); }
    }
}
