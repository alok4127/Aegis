package local.aegis.check;

public final class OfflinePolicyTest {
  public static void main(String[] args) {
    String root = OfflinePolicy.HOME;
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
