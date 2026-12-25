package com.chovietmacao.app;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.WebChromeClient;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Chọn ảnh và tệp để gửi lên, lưu và chia sẻ ảnh từ trang. App không xin quyền đọc bộ nhớ: người dùng chọn tệp nào thì chỉ thấy tệp đó. */
final class Files {
    private static final long DAY = 86400000L;

    private Files() { }

    /** Thư mục tạm cho ảnh vừa chụp và ảnh đem chia sẻ. */
    private static File temp(Context c) throws IOException {
        File dir = new File(new File(c.getCacheDir(), "tam"), UUID.randomUUID().toString());
        if (!dir.mkdirs()) throw new IOException("tam");
        return dir;
    }

    static void clean(Context c) {
        File[] all = new File(c.getCacheDir(), "tam").listFiles();
        if (all == null) return;
        for (File dir : all) {
            if (System.currentTimeMillis() - dir.lastModified() < DAY) continue;
            File[] inside = dir.listFiles();
            if (inside != null) for (File f : inside) f.delete();
            dir.delete();
        }
    }

    private static Uri uri(Context c, File f) { return FileProvider.getUriForFile(c, c.getPackageName() + ".tep", f); }

    static File newPhoto(Context c) throws IOException { return new File(temp(c), "anh.jpg"); }

    static Intent camera(Context c, File photo) {
        Uri to = uri(c, photo);
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, to).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", to));
        return i;
    }

    static List<String> types(WebChromeClient.FileChooserParams p) {
        List<String> out = new ArrayList<>();
        for (String group : p.getAcceptTypes()) for (String type : group.split(",")) if (type.contains("/")) out.add(type.trim());
        return out;
    }
    static boolean allStart(List<String> types, String prefix) {
        for (String t : types) if (!t.startsWith(prefix)) return false;
        return !types.isEmpty();
    }

    static Intent picker(List<String> types, boolean many) {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many);
        i.setType(types.size() == 1 ? types.get(0) : allStart(types, "image/") ? "image/*" : allStart(types, "video/") ? "video/*" : "*/*");
        if (types.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
        return i;
    }

    static Uri[] picked(Context c, Intent data, File photo) {
        List<Uri> out = new ArrayList<>();
        if (data != null && data.getClipData() != null) for (int i = 0; i < data.getClipData().getItemCount(); i++) { Uri u = data.getClipData().getItemAt(i).getUri(); if (isSafe(c, u)) out.add(u); }
        if (out.isEmpty() && data != null && isSafe(c, data.getData())) out.add(data.getData());
        if (out.isEmpty() && photo != null && photo.length() > 0) out.add(uri(c, photo));
        return out.isEmpty() ? null : out.toArray(new Uri[0]);
    }
    /** Ứng dụng khác không được trả về tệp nằm trong bộ nhớ riêng của app này. */
    private static boolean isSafe(Context c, Uri u) {
        return u != null && ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) && u.getAuthority() != null && !u.getAuthority().endsWith(c.getPackageName() + ".tep");
    }

    static final class Item {
        final String name;
        final String type;
        final byte[] data;
        Item(String name, String type, byte[] data) {
            String clean = name == null ? "" : name.replaceAll("[^\\p{L}\\p{N}._ -]", "_").replaceAll("^\\.+", "");
            this.name = clean.isEmpty() ? "cho-viet" : clean.length() > 80 ? clean.substring(clean.length() - 80) : clean;
            this.type = type != null && type.matches("[a-z]+/[a-z0-9.+-]+") ? type : "application/octet-stream";
            this.data = data;
        }
    }

    private static Uri keep(Context c, Item item) throws IOException {
        File f = new File(temp(c), item.name);
        try (OutputStream out = new FileOutputStream(f)) { out.write(item.data); }
        return uri(c, f);
    }

    static Intent share(Context c, String title, String text, List<Item> items) throws IOException {
        ArrayList<Uri> uris = new ArrayList<>();
        for (Item item : items) uris.add(keep(c, item));
        Intent i = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(uris.isEmpty() ? "text/plain" : items.get(0).type);
        if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
        if (!title.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title);
        if (uris.size() == 1) i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
        if (uris.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        if (!uris.isEmpty()) {
            ClipData clip = ClipData.newRawUri("", uris.get(0));
            for (int n = 1; n < uris.size(); n++) clip.addItem(new ClipData.Item(uris.get(n)));
            i.setClipData(clip);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }
        return Intent.createChooser(i, null);
    }

    static Intent open(Context c, Item item) throws IOException {
        return new Intent(Intent.ACTION_VIEW).setDataAndType(keep(c, item), item.type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }

    /** Lưu vào Thư viện ảnh hoặc mục Tải về. Android 9 trở xuống phải xin quyền ghi bộ nhớ nên không lưu thẳng: trả về false để nơi gọi mở bảng chia sẻ. */
    static boolean save(Context c, Item item) throws IOException {
        if (Build.VERSION.SDK_INT < 29) return false;
        boolean isPhoto = item.type.startsWith("image/");
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, item.name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, item.type);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, isPhoto ? Environment.DIRECTORY_PICTURES + "/Cho Viet Macao" : Environment.DIRECTORY_DOWNLOADS);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        ContentResolver r = c.getContentResolver();
        Uri at = r.insert(isPhoto ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (at == null) throw new IOException("MediaStore");
        try (OutputStream out = r.openOutputStream(at)) {
            if (out == null) throw new IOException("MediaStore");
            out.write(item.data);
        } catch (IOException e) { r.delete(at, null, null); throw e; }
        v.clear();
        v.put(MediaStore.MediaColumns.IS_PENDING, 0);
        r.update(at, v, null, null);
        return true;
    }
}
