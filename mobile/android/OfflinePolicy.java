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

  // These destinations are handed to Android, never loaded inside the WebView.
  static boolean canOpenExternal(String page, String destination, boolean mainFrame, boolean gesture) {
    if (!mainFrame || !gesture || !HOME.equals(page) || destination == null) return false;
    switch (destination) {
      case "tel:1930":
      case "https://cybercrime.gov.in/":
      case "https://reportfraud.ftc.gov/":
      case "https://www.reportfraud.police.uk/":
      case "https://stopthinkfraud.campaign.gov.uk/reporting-fraud/":
      case "https://www.cyber.gov.au/submit-a-report?report_type=individual":
      case "https://consumer.ftc.gov/articles/what-do-if-you-were-scammed":
      case "https://cert.pl/en/warning-list/":
      case "https://github.com/phishdestroy/destroylist":
        return true;
      default:
        return false;
    }
  }

  // Only app-defined, local export names can open the system document picker.
  static String exportMime(String name) {
    if (name == null) return null;
    switch (name) {
      case "aegis-history.json":
      case "aegis-feedback.json":
      case "aegis-account.json":
      case "aegis-practice.json":
        return "application/json";
      case "aegis-recovery.txt":
      case "aegis-family-advice.txt":
        return "text/plain";
      case "profiles.aegis":
        return "application/octet-stream";
      default:
        return null;
    }
  }

  private OfflinePolicy() {}
}
