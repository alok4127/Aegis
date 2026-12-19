package local.aegis.check;
import android.app.*;
import android.content.Context;
import android.service.notification.*;
import java.util.regex.Pattern;

public final class NotificationGuard extends NotificationListenerService {
  static final String CHANNEL="local_warnings";
  // Evaluate only supported messaging previews. No notification content is retained.
  static final Pattern STRONG=Pattern.compile("(?i)(send|share|tell|forward|give).{0,35}(otp|verification code|upi pin|password)|digital arrest|ओटीपी.{0,18}(बताओ|भेजें)|buy.{0,20}gift cards");
  static final Pattern URGENCY=Pattern.compile("(?i)urgent|immediately|suspended|blocked|जल्दी|तुरंत");
  static final Pattern ACTION=Pattern.compile("(?i)https?://|pay |transfer |send money|पैसे भेज");
  long last=0;
  @Override public void onNotificationPosted(StatusBarNotification item){
    if(!getSharedPreferences("settings",MODE_PRIVATE).getBoolean("guard",false))return;
    String pkg=item.getPackageName();
    if(!pkg.equals("com.whatsapp")&&!pkg.equals("org.telegram.messenger")&&!pkg.equals("com.google.android.apps.messaging"))return;
    CharSequence value=item.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT);
    if(value==null||value.length()>4096)return;
    if(!STRONG.matcher(value).find()&&!(URGENCY.matcher(value).find()&&ACTION.matcher(value).find()))return;
    long now=android.os.SystemClock.elapsedRealtime();
    if(last!=0&&now-last<30000)return;
    last=now;
    NotificationManager manager=(NotificationManager)getSystemService(Context.NOTIFICATION_SERVICE);
    if(!manager.areNotificationsEnabled())return;
    manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Local scam warnings",NotificationManager.IMPORTANCE_HIGH));
    Notification warning=new Notification.Builder(this,CHANNEL)
      .setSmallIcon(android.R.drawable.ic_dialog_alert).setContentTitle("Pause and verify")
      .setContentText("A messaging notification contains a possible scam pattern. Check the sender independently.")
      .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
    manager.notify(13,warning);
  }
}
