package local.aegis.check;

import java.util.regex.Pattern;

/** Only the package root is a document. Resource names are literal APK paths. */
final class OfflinePolicy {
  static final String HOME = "https://android.aegis.invalid/";
  private static final Pattern RESOURCE = Pattern.compile(
      "(?:assets|models|runtime)/[A-Za-z0-9_-][A-Za-z0-9_.-]*|aegis\\.svg|inference\\.js|THIRD-PARTY\\.txt");

  static String asset(String method, String url, boolean mainFrame) {
    if (!"GET".equals(method) || !url.startsWith(HOME)) return null;
    if (mainFrame) return HOME.equals(url) ? "index.html" : null;
    String path = url.substring(HOME.length());
    return RESOURCE.matcher(path).matches() ? path : null;
  }

  private OfflinePolicy() {}
}
