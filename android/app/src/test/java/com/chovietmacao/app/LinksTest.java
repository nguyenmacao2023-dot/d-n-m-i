package com.chovietmacao.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.chovietmacao.app.Links.Where;

import org.junit.Test;

public class LinksTest {
    private static final String HOME = "https://d-n-m-i-tau.vercel.app/";
    private static final String APP = "com.chovietmacao.app";
    private static final String AUTH = "https://oblkqkabncxrkmldsckv.supabase.co/auth/v1/authorize";

    private static void goes(Where where, String... urls) { for (String url : urls) assertEquals(url, where, Links.where(url, HOME)); }

    @Test public void homeStaysInside() { goes(Where.INSIDE, HOME, HOME + "#/tin/1", HOME + "tin/abc?x=1#y", "https://D-N-M-I-TAU.vercel.app/"); }
    @Test public void lookalikesNeverStayInside() {
        goes(Where.WEB, "http://d-n-m-i-tau.vercel.app/", "https://d-n-m-i-tau.vercel.app.evil.com/", "https://evil.com/d-n-m-i-tau.vercel.app", "https://d-n-m-i-tau.vercel.app@evil.com/", "https://evil.com\\@d-n-m-i-tau.vercel.app/",
            "https://a@d-n-m-i-tau.vercel.app/", "https://d-n-m-i-tau.vercel.app:444/", "https://d-n-m-i-git-preview-ui-nguyenmacao.vercel.app/");
    }
    @Test public void othersGoOut() { goes(Where.WEB, "https://www.facebook.com/x", "https://maps.google.com/?q=a b", "https://oblkqkabncxrkmldsckv.supabase.co/storage/v1/x.jpg"); }
    @Test public void phoneAppsOpen() { goes(Where.APP, "tel:+85366666666", "mailto:a@b.c", "geo:22.19,113.54?q=22.19,113.54(A)", "zalo://x", "weixin://", "TEL:123"); }
    @Test public void dangerousAreBlocked() { goes(Where.BLOCK, "javascript:alert(1)", "JavaScript:alert(1)", " javascript:alert(1)", "file:///etc/hosts", "content://x", "data:text/html,x", "intent://x#Intent;end", "blob:" + HOME + "1", "", "abc", null); }

    @Test public void googleLoginReturnsToApp() {
        assertEquals(Where.LOGIN, Links.where(AUTH + "?provider=google", HOME));
        assertEquals(Where.WEB, Links.where(AUTH.replace("supabase.co", "supabase.co.evil.com"), HOME));
        assertEquals(AUTH + "?provider=google&code_challenge=x&code_challenge_method=s256&redirect_to=https%3A%2F%2Fd-n-m-i-tau.vercel.app%2Fapp-ve.html",
            Links.login(AUTH + "?provider=google&redirect_to=https%3A%2F%2Fd-n-m-i-tau.vercel.app%2F&code_challenge=x&code_challenge_method=s256", HOME));
    }
    @Test public void loginComesBack() {
        assertEquals(HOME + "?code=a-b", Links.fromOutside(APP + "://dang-nhap?code=a-b", HOME, APP));
        assertEquals(HOME + "?code=a-b", Links.fromOutside(HOME + "app-ve.html?code=a-b", HOME, APP));
        assertEquals(HOME + "?error=access_denied&error_description=x+y", Links.fromOutside(APP + "://dang-nhap?error=access_denied&next=https://evil.com&error_description=x+y", HOME, APP));
        assertEquals(HOME, Links.fromOutside(APP + "://dang-nhap", HOME, APP));
    }
    @Test public void sharedLinksOpenInside() { assertEquals(HOME + "tin/abc", Links.fromOutside(HOME + "tin/abc", HOME, APP)); }
    @Test public void strangersCannotPickThePage() { for (String url : new String[]{null, "https://evil.com/", APP + "://khac?code=1", "javascript:alert(1)", "file:///x", "a b"}) assertNull(url, Links.fromOutside(url, HOME, APP)); }

    @Test public void updatesOnlyFromUs() {
        assertTrue(Links.isOurDownload("https://github.com/nguyenmacao2023-dot/d-n-m-i/releases/download/a/b.apk", HOME));
        assertTrue(Links.isOurDownload(HOME + "x.apk", HOME));
        for (String url : new String[]{"https://github.com/evil/d-n-m-i/x.apk", "http://github.com/nguyenmacao2023-dot/d-n-m-i/x.apk", "https://github.com/nguyenmacao2023-dot/d-n-m-i/../../evil/x.apk", "https://evil.com/x.apk", ""}) assertFalse(url, Links.isOurDownload(url, HOME));
    }
}
