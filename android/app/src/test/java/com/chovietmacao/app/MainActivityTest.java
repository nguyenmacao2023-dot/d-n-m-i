package com.chovietmacao.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowTextToSpeech;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Mã Android thật chạy trên máy tính, WebView là bản giả: thử phần của app, không thử trang web. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {28, 34})
public class MainActivityTest {
    private static final String HOME = BuildConfig.HOME;

    private static WebView web(Activity a) { return (WebView) ((ViewGroup) a.findViewById(R.id.page)).getChildAt(0); }
    private static boolean tap(Activity a, String url) { return shadowOf(web(a)).getWebViewClient().shouldOverrideUrlLoading(web(a), request(url, true)); }
    private static WebResourceRequest request(String url, boolean isMain) {
        return new WebResourceRequest() {
            @Override public Uri getUrl() { return Uri.parse(url); }
            @Override public boolean isForMainFrame() { return isMain; }
            @Override public boolean isRedirect() { return false; }
            @Override public boolean hasGesture() { return true; }
            @Override public String getMethod() { return "GET"; }
            @Override public Map<String, String> getRequestHeaders() { return Map.of(); }
        };
    }

    @Test public void opensTheMarket() {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        assertEquals(HOME, shadowOf(web(a)).getLastLoadedUrl());
        assertTrue(web(a).getSettings().getJavaScriptEnabled() && web(a).getSettings().getDomStorageEnabled());
        assertFalse(web(a).getSettings().getAllowFileAccess() || web(a).getSettings().getAllowContentAccess());
        assertTrue(web(a).getSettings().getUserAgentString().contains(" ChoVietApp/"));
    }
    @Test public void comesBackFromGoogle() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        c.newIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("com.chovietmacao.app://dang-nhap?code=ab-1")));
        assertEquals(HOME + "?code=ab-1", shadowOf(web(c.get())).getLastLoadedUrl());
        c.newIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("https://evil.com/")));
        assertEquals(HOME + "?code=ab-1", shadowOf(web(c.get())).getLastLoadedUrl());
    }
    @Test public void remembersThePage() {
        Bundle saved = new Bundle();
        saved.putString("url", HOME + "#/tin/1");
        assertEquals(HOME + "#/tin/1", shadowOf(web(Robolectric.buildActivity(MainActivity.class).setup(saved).get())).getLastLoadedUrl());
        saved.putString("url", "https://evil.com/");
        assertEquals(HOME, shadowOf(web(Robolectric.buildActivity(MainActivity.class).setup(saved).get())).getLastLoadedUrl());
    }
    @Test public void linksLeaveTheApp() {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        assertFalse(tap(a, HOME + "#/tin/1"));
        assertNull(shadowOf(a).getNextStartedActivity());
        assertTrue(tap(a, "tel:+85366666666"));
        assertEquals("tel:+85366666666", shadowOf(a).getNextStartedActivity().getDataString());
        assertTrue(tap(a, "https://www.facebook.com/x"));
        assertEquals("https://www.facebook.com/x", shadowOf(a).getNextStartedActivity().getDataString());
        assertTrue(tap(a, "javascript:alert(1)") && tap(a, "file:///etc/hosts"));
        assertNull(shadowOf(a).getNextStartedActivity());
    }
    @Test public void googleLoginOpensTheBrowser() {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        assertTrue(tap(a, "https://oblkqkabncxrkmldsckv.supabase.co/auth/v1/authorize?provider=google&redirect_to=x&code_challenge=y"));
        Intent out = shadowOf(a).getNextStartedActivity();
        assertNotNull(out);
        assertEquals(HOME + "app-ve.html", out.getData().getQueryParameter("redirect_to"));
        assertEquals("y", out.getData().getQueryParameter("code_challenge"));
    }
    @Test public void showsOfflineThenRetries() {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        var client = shadowOf(web(a)).getWebViewClient();
        client.onReceivedError(web(a), request(HOME + "x.png", false), null);
        assertEquals(View.GONE, a.findViewById(R.id.offline).getVisibility());
        client.onReceivedError(web(a), request(HOME + "js/boot.js", false), null); // trang về được một nửa
        assertEquals(View.VISIBLE, a.findViewById(R.id.offline).getVisibility());
        a.findViewById(R.id.retry).performClick();
        assertEquals(View.GONE, a.findViewById(R.id.offline).getVisibility());
        client.onReceivedError(web(a), request(HOME, true), null);
        client.onPageCommitVisible(web(a), HOME); // trang báo lỗi của WebView không được che mất màn hình của app
        assertEquals(View.VISIBLE, a.findViewById(R.id.offline).getVisibility());
        a.findViewById(R.id.retry).performClick();
        client.onPageStarted(web(a), HOME, null);
        client.onPageCommitVisible(web(a), HOME);
        assertEquals(View.GONE, a.findViewById(R.id.offline).getVisibility());
        assertEquals(View.GONE, a.findViewById(R.id.opening).getVisibility());
    }
    @Test public void readsAloud() {
        ShadowTextToSpeech.addVoice(new Voice("yue-hk-x-jar-local", new Locale("yue", "HK"), Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, Set.of()));
        ShadowTextToSpeech.addVoice(new Voice("thieu", Locale.FRANCE, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, Set.of(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)));
        Speech speech = new Speech(RuntimeEnvironment.getApplication());
        List<Object> got = new ArrayList<>();
        speech.languages((all) -> got.addAll(all));
        speech.say("1", "bỏ", "yue-HK", 1, got::add);
        speech.stop(); // dừng khi bộ đọc còn đang khởi động: câu đó không được đọc nữa
        speech.say("2", "你好", "yue-HK", 0.85f, got::add);
        ShadowTextToSpeech engine = shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance());
        engine.getOnInitListener().onInit(TextToSpeech.SUCCESS);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(List.of("yue-HK", false, true), got);
        assertEquals(List.of("你好"), engine.getSpokenTextList());
        speech.close();
        assertTrue(engine.isShutdown());
    }
    @Test public void phoneWithoutVoicesSaysSo() {
        Speech speech = new Speech(RuntimeEnvironment.getApplication());
        List<Object> got = new ArrayList<>();
        speech.languages((all) -> got.add(all.size()));
        speech.say("1", "a", "vi-VN", 1, got::add);
        shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).getOnInitListener().onInit(TextToSpeech.ERROR);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(List.of(0, false), got);
    }
    @Test public void readsVoiceCodesOfEveryMaker() {
        assertEquals("vi-VN", Speech.tag(new Locale("vie", "VNM")));
        assertEquals("vi-VN", Speech.tag(new Locale("vi", "VN")));
        assertEquals("zh-HK", Speech.tag(new Locale("zho", "HKG")));
        assertEquals("yue-HK", Speech.tag(new Locale("yue", "HK")));
        assertEquals("en", Speech.tag(Locale.ENGLISH));
    }
    @Test public void picksOnlyWhatOtherAppsGive() {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        Uri photo = Uri.parse("content://media/1");
        assertArrayEquals(new Uri[]{photo}, Files.picked(a, new Intent().setData(photo), null));
        assertNull(Files.picked(a, new Intent().setData(Uri.parse("content://" + a.getPackageName() + ".tep/tam/x")), null));
        assertNull(Files.picked(a, new Intent().setData(Uri.parse("file:///data/x")), null));
        assertNull(Files.picked(a, null, null));
    }
    @Test public void picksTheRightKindOfFile() {
        Intent photos = Files.picker(List.of("image/jpeg", "image/png"), true);
        assertEquals("image/*", photos.getType());
        assertArrayEquals(new String[]{"image/jpeg", "image/png"}, photos.getStringArrayExtra(Intent.EXTRA_MIME_TYPES));
        assertTrue(photos.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false));
        assertEquals("video/*", Files.picker(List.of("video/mp4", "video/webm"), false).getType());
        assertEquals("*/*", Files.picker(List.of(), false).getType());
    }
    @Test public void sharesFilesSafely() throws Exception {
        MainActivity a = Robolectric.setupActivity(MainActivity.class);
        Files.Item bad = new Files.Item("../../x y.jpg", "image/jpeg", new byte[]{1});
        assertFalse(bad.name.contains("/"));
        Intent send = Files.share(a, "", "chào", List.of(bad)).getParcelableExtra(Intent.EXTRA_INTENT);
        assertEquals(Intent.ACTION_SEND, send.getAction());
        assertEquals("image/jpeg", send.getType());
        assertEquals("chào", send.getStringExtra(Intent.EXTRA_TEXT));
        assertEquals("content", ((Uri) send.getParcelableExtra(Intent.EXTRA_STREAM)).getScheme());
    }
}
