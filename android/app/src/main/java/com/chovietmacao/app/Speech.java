package com.chovietmacao.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.MissingResourceException;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;

/** Giọng đọc có sẵn của máy. Trang mở trong app không tự đọc thành tiếng được như Chrome nên nhờ app. Chỉ khởi động khi trang cần tới. */
final class Speech {
    private final Context context;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<Runnable> waiting = new ArrayList<>();
    private final Map<String, Consumer<Boolean>> reading = new ConcurrentHashMap<>();
    private final Map<String, Voice> voices = new TreeMap<>();
    private TextToSpeech engine;
    private Boolean works; // null: chưa khởi động xong
    private int round; // tăng mỗi lần dừng: câu còn chờ khởi động của lượt trước thì bỏ

    Speech(Context context) { this.context = context.getApplicationContext(); }

    private void whenReady(Runnable then) {
        if (works != null) { then.run(); return; }
        waiting.add(then);
        if (engine == null) engine = new TextToSpeech(context, (status) -> main.post(() -> ready(status == TextToSpeech.SUCCESS)));
    }
    private void ready(boolean ok) {
        if (engine == null || works != null) return;
        works = ok;
        if (ok) {
            engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { finish(id, true); }
                @Override public void onError(String id) { finish(id, false); }
                @Override public void onError(String id, int code) { finish(id, false); }
                @Override public void onStop(String id, boolean interrupted) { finish(id, false); }
            });
            try {
                Set<Voice> all = engine.getVoices();
                if (all != null) for (Voice v : all) if (v.getFeatures() == null || !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) voices.merge(tag(v.getLocale()), v, Speech::better);
            } catch (RuntimeException e) { /* có bộ đọc của hãng máy trả lời sai: coi như không rõ có giọng nào */ }
        }
        List<Runnable> all = new ArrayList<>(waiting);
        waiting.clear();
        all.forEach(Runnable::run);
    }
    private static Voice better(Voice a, Voice b) {
        if (a.isNetworkConnectionRequired() != b.isNetworkConnectionRequired()) return a.isNetworkConnectionRequired() ? b : a;
        return b.getQuality() > a.getQuality() ? b : a;
    }
    /** Mã giọng như trên web (vi-VN). Bộ đọc của Samsung ghi theo kiểu ba chữ (vie-VNM). */
    static String tag(Locale from) {
        String language = from.getLanguage(), country = from.getCountry();
        if (language.length() == 3) for (String x : Locale.getISOLanguages()) if (iso3(new Locale(x), false).equals(language)) { language = x; break; }
        if (country.length() == 3) for (String x : Locale.getISOCountries()) if (iso3(new Locale("", x), true).equals(country)) { country = x; break; }
        return country.isEmpty() ? language : language + "-" + country;
    }
    private static String iso3(Locale x, boolean isCountry) { try { return isCountry ? x.getISO3Country() : x.getISO3Language(); } catch (MissingResourceException e) { return ""; } }

    void languages(Consumer<Set<String>> to) { whenReady(() -> to.accept(voices.keySet())); }

    /** `done` nhận true khi đọc hết, false khi bị dừng hoặc máy không đọc được. */
    void say(String id, String text, String language, float rate, Consumer<Boolean> done) {
        int mine = round;
        whenReady(() -> {
            if (mine != round || !works || !choose(language)) { done.accept(false); return; }
            engine.setSpeechRate(rate);
            reading.put(id, done);
            if (engine.speak(text.substring(0, Math.min(text.length(), TextToSpeech.getMaxSpeechInputLength() - 1)), TextToSpeech.QUEUE_ADD, null, id) != TextToSpeech.SUCCESS) finish(id, false);
        });
    }
    private boolean choose(String language) {
        Voice v = voices.get(language);
        return v != null ? engine.setVoice(v) == TextToSpeech.SUCCESS : engine.setLanguage(Locale.forLanguageTag(language)) >= TextToSpeech.LANG_AVAILABLE;
    }
    private void finish(String id, boolean ok) {
        Consumer<Boolean> done = reading.remove(id);
        if (done != null) main.post(() -> done.accept(ok));
    }
    void stop() {
        round++;
        if (works != null && works) engine.stop();
        for (String id : reading.keySet()) finish(id, false);
    }
    void close() {
        stop();
        if (engine != null) engine.shutdown();
        engine = null;
    }
}
