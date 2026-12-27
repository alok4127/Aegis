package local.aegis.check;

public final class OfflinePolicyTest {
  public static void main(String[] args) throws java.io.IOException {
    assert "text/plain".equals(OfflinePolicy.exportMime("aegis-recovery.txt"));
    assert "application/json".equals(OfflinePolicy.exportMime("aegis-feedback.json"));
    assert "application/octet-stream".equals(OfflinePolicy.exportMime("profiles.aegis"));
    assert OfflinePolicy.exportMime("../aegis-feedback.json") == null;
    assert OfflinePolicy.exportMime("unknown.html") == null;
    String root = OfflinePolicy.HOME;
    // Exercise the actual help destinations in the app to catch guide/policy drift.
    String guide = java.nio.file.Files.readString(java.nio.file.Path.of("src/Guides.tsx"));
    var links = java.util.regex.Pattern.compile("['\\x22](https://[^'\\x22\\s]+|tel:[0-9]+)['\\x22]").matcher(guide);
    int checked = 0;
    while (links.find()) {
      String url = links.group(1);
      assert OfflinePolicy.canOpenExternal(root, url, true, true) : url;
      assert !OfflinePolicy.canOpenExternal(root, url, true, false);
      assert !OfflinePolicy.canOpenExternal(root, url, false, true);
      assert !OfflinePolicy.canOpenExternal("https://example.org/", url, true, true);
      assert OfflinePolicy.asset("GET", url, true) == null;
      checked++;
    }
    assert checked >= 9 : "Missing safety guide links";
    for (String url : new String[]{"https://example.org/", "https://github.com/other", "tel:1234",
        "http://reportfraud.ftc.gov/", "https://reportfraud.ftc.gov/?extra=1"}) {
      assert !OfflinePolicy.canOpenExternal(root, url, true, true);
    }
    assert "index.html".equals(OfflinePolicy.asset("GET", root, true));
    assert OfflinePolicy.asset("POST", root, true) == null;
    assert OfflinePolicy.asset("GET", root, false) == null;
    for (String name : new String[]{"assets/index-X_1.js", "runtime/ort.wasm", "models/vocab.txt", "inference.js"}) {
      assert name.equals(OfflinePolicy.asset("GET", root + name, false));
      assert OfflinePolicy.asset("GET", root + name, true) == null;
    }
    for (String url : new String[]{"https://example.org/", root + "index.html", root + "assets/../index.html",
        root + "runtime/%2e%2e/file", root + "assets/app.js?query", "file:///index.html", "content://other"}) {
      assert OfflinePolicy.asset("GET", url, true) == null;
      assert OfflinePolicy.asset("GET", url, false) == null;
    }
  }
}
