package com.chovietmacao.app;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Một địa chỉ thì mở ở đâu. Không dùng gì của Android để thử được trên máy tính. */
final class Links {
    /** INSIDE: ngay trong app. LOGIN: đăng nhập Google, phải ra trình duyệt vì Google không cho đăng nhập trong app nhúng. WEB: trang của người khác. APP: gọi điện, email, bản đồ, Zalo... BLOCK: không mở. */
    enum Where { INSIDE, LOGIN, WEB, APP, BLOCK }

    private static final Set<String> NEVER = Set.of("javascript", "file", "content", "data", "blob", "about", "filesystem", "view-source", "chrome", "intent");
    /** Những gì được phép mang từ trang đăng nhập về app. */
    private static final Set<String> BACK = Set.of("code", "error", "error_code", "error_description");

    private Links() { }

    static Where where(String url, String home) {
        String scheme = scheme(url);
        if (scheme.isEmpty() || NEVER.contains(scheme)) return Where.BLOCK;
        if (!scheme.equals("https") && !scheme.equals("http")) return Where.APP;
        URI u = parse(url);
        if (u == null || u.getHost() == null) return Where.WEB; // địa chỉ viết lạ: để trình duyệt lo, không bao giờ coi là trang nhà
        if (isHome(u, home)) return Where.INSIDE;
        return scheme.equals("https") && u.getHost().endsWith(".supabase.co") && "/auth/v1/authorize".equals(u.getPath()) ? Where.LOGIN : Where.WEB;
    }

    private static boolean isHome(URI u, String home) {
        URI h = URI.create(home);
        return h.getScheme().equalsIgnoreCase(u.getScheme()) && h.getHost().equalsIgnoreCase(u.getHost()) && h.getPort() == u.getPort() && u.getRawUserInfo() == null;
    }

    /** Đăng nhập xong thì về app-ve.html, trang này gọi app mở lại. */
    static String login(String url, String home) {
        int q = url.indexOf('?');
        if (q < 0) return url;
        StringBuilder out = new StringBuilder(url.substring(0, q));
        char join = '?';
        for (String part : url.substring(q + 1).split("&")) {
            if (part.startsWith("redirect_to=")) continue;
            out.append(join).append(part);
            join = '&';
        }
        return out.append(join).append("redirect_to=").append(home.replace(":", "%3A").replace("/", "%2F")).append("app-ve.html").toString();
    }

    /** Địa chỉ mở trong app khi được gọi từ ngoài: liên kết chia sẻ, hoặc vừa đăng nhập xong. null: không phải của mình. */
    static String fromOutside(String url, String home, String appScheme) {
        URI u = url == null ? null : parse(url);
        if (u == null) return null;
        boolean isBack = appScheme.equals(u.getScheme()) && "dang-nhap".equals(u.getHost());
        if (!isBack && !isHome(u, home)) return null;
        if (!isBack && !"/app-ve.html".equals(u.getPath())) return url;
        List<String> kept = new ArrayList<>();
        if (u.getRawQuery() != null) for (String part : u.getRawQuery().split("&")) if (BACK.contains(part.split("=", 2)[0])) kept.add(part);
        return kept.isEmpty() ? home : home + "?" + String.join("&", kept);
    }

    /** Chỉ tải bản mới từ web của chợ hoặc kho mã của chợ. */
    static boolean isOurDownload(String url, String home) {
        URI u = parse(url);
        if (u == null || u.getHost() == null || !"https".equals(u.getScheme()) || u.getRawUserInfo() != null) return false;
        return isHome(u, home) || (u.getHost().equals("github.com") && u.getPath().startsWith("/nguyenmacao2023-dot/d-n-m-i/") && !u.getPath().contains("..")) || u.getHost().equals("play.google.com");
    }

    private static String scheme(String url) {
        int colon = url == null ? -1 : url.indexOf(':');
        return colon < 1 ? "" : url.substring(0, colon).trim().toLowerCase(Locale.ROOT);
    }

    private static URI parse(String url) {
        try { return new URI(url); } catch (URISyntaxException e) { return null; }
    }
}
