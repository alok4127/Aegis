package local.aegis.check;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
  private WebView view;
  private ValueCallback<Uri[]> picker;
  private Button guard;
  private static final String HOME=OfflinePolicy.HOME;
  private boolean delivered;
  private WebMessagePort channel;
  private byte[] pendingExport;
  private static final int SAVE_DOCUMENT = 16;
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    LinearLayout root=new LinearLayout(this);
    root.setOrientation(LinearLayout.VERTICAL);
    root.setFitsSystemWindows(true);
    guard=new Button(this);
    guard.setOnClickListener(v->manageGuard());
    root.addView(guard);
    view=new WebView(this);
    root.addView(view,new LinearLayout.LayoutParams(-1,0,1));
    setContentView(root);
    WebSettings settings=view.getSettings();
    // Only the packaged offline app runs here. No network, file access or JS bridge.
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
    view.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    settings.setBlockNetworkLoads(true);
    view.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView web,ValueCallback<Uri[]> result,FileChooserParams params){
        if(!HOME.equals(web.getUrl()))return false;
        if(picker!=null)picker.onReceiveValue(null);
        picker=result;
        Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
        if(params.getAcceptTypes().length>0 && !params.getAcceptTypes()[0].startsWith("."))open.putExtra(Intent.EXTRA_MIME_TYPES,params.getAcceptTypes());
        startActivityForResult(open,15);
        return true;
      }
    });
    view.setWebViewClient(new WebViewClient(){
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
        String path=OfflinePolicy.asset(request.getMethod(),request.getUrl().toString(),request.isForMainFrame());
        if(path!=null){
          String mime=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":path.endsWith(".js")||path.endsWith(".mjs")?"text/javascript":path.endsWith(".wasm")?"application/wasm":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".woff2")?"font/woff2":"application/octet-stream";
          try{return new WebResourceResponse(mime,null,getAssets().open(path));}catch(Exception ignored){}
        }
        return new WebResourceResponse("text/plain","UTF-8",null);
      }
      @Override public boolean shouldOverrideUrlLoading(WebView web,WebResourceRequest request){
        Uri uri=request.getUrl();
        if(OfflinePolicy.canOpenExternal(web.getUrl(),uri.toString(),request.isForMainFrame(),request.hasGesture())){
          try{
            startActivity(new Intent("tel".equals(uri.getScheme())?Intent.ACTION_DIAL:Intent.ACTION_VIEW,uri));
          }catch(ActivityNotFoundException unavailable){
            Toast.makeText(MainActivity.this,"No app available to open this link.",Toast.LENGTH_SHORT).show();
          }
        }
        return true;
      }
      @Override public void onPageStarted(WebView web,String url,android.graphics.Bitmap icon){
        if(!HOME.equals(url)){
          web.getSettings().setJavaScriptEnabled(false);
          web.stopLoading();
        }
      }
      @Override public void onPageFinished(WebView web,String url){
        if(delivered||!HOME.equals(url)||!HOME.equals(web.getUrl()))return;
        delivered=true;
        connectDocument(web);
        deliverShare(getIntent());
      }
    });
    // Never grant script execution before the packaged-only client is installed.
    boolean isolated = settings.getBlockNetworkLoads() && !settings.getAllowFileAccess()
        && !settings.getAllowContentAccess() && !settings.getJavaScriptCanOpenWindowsAutomatically()
        && settings.getMixedContentMode()==WebSettings.MIXED_CONTENT_NEVER_ALLOW
        && checkSelfPermission(android.Manifest.permission.INTERNET)!=android.content.pm.PackageManager.PERMISSION_GRANTED;
    settings.setJavaScriptEnabled(isolated);
    if(!isolated){
      Toast.makeText(this,"Unable to start the offline checker safely.",Toast.LENGTH_LONG).show();
      finish();
      return;
    }
    if(Build.VERSION.SDK_INT>=33){
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
          android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
    }
    view.loadUrl(HOME);
  }
  // A single port is transferred only to the verified, packaged main document.
  private void connectDocument(WebView web){
    WebMessagePort[] ports=web.createWebMessageChannel();
    channel=ports[0];
    channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
      @Override public void onMessage(WebMessagePort port,WebMessage message){
        if(port!=channel||isDestroyed()||!HOME.equals(web.getUrl()))return;
        String value=message.getData();
        if(value==null||value.length()>4_100_000)return;
        if("back-at-root".equals(value)){
          if(backPending)leaveScreen();
          return;
        }
        if("back-handled".equals(value)){
          backPending=false;
          return;
        }
        if(pendingExport!=null)return;
        try{
          JSONObject request=new JSONObject(value);
          String name=request.getString("name");
          String mime=OfflinePolicy.exportMime(name);
          if(mime==null)return;
          byte[] bytes=request.getString("body").getBytes(java.nio.charset.StandardCharsets.UTF_8);
          if(bytes.length>2_000_000)throw new IOException();
          pendingExport=bytes;
          Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(mime).putExtra(Intent.EXTRA_TITLE,name);
          startActivityForResult(save,SAVE_DOCUMENT);
        }catch(Exception error){
          pendingExport=null;
          notifySave(false);
        }
      }
    });
    web.postWebMessage(new WebMessage("aegis-document",new WebMessagePort[]{ports[1]}),Uri.parse(HOME));
  }
  private void notifySave(boolean ok){
    runOnUiThread(()->{
      if(!isDestroyed())Toast.makeText(this,ok?"File saved.":"Unable to save the file. Try again.",Toast.LENGTH_SHORT).show();
    });
  }
  private boolean backPending;
  private void leaveScreen(){
    backPending=false;
    if(isTaskRoot())moveTaskToBack(true);
    else finish();
  }
  // Android 9–12 use this callback. Android 13+ uses the dispatcher registered in onCreate.
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed(){handleBack();}
  private void handleBack(){
    if(channel==null||!HOME.equals(view.getUrl())||backPending){
      leaveScreen();
      return;
    }
    backPending=true;
    channel.postMessage(new WebMessage("back"));
  }
  private int shareSequence;
  @Override protected void onNewIntent(Intent intent){
    super.onNewIntent(intent);
    if(!Intent.ACTION_SEND.equals(intent.getAction()))return;
    if(delivered)deliverShare(intent);
    else setIntent(intent);
  }
  private void deliverShare(Intent intent){
    if(!Intent.ACTION_SEND.equals(intent.getAction()))return;
    setIntent(new Intent());
    // A slow file read must never replace a newer share.
    int sequence=++shareSequence;
    new Thread(()->receive(intent,sequence)).start();
  }
  private static Uri sharedUri(Intent intent){
    if(Build.VERSION.SDK_INT >= 33){
      return intent.getParcelableExtra(Intent.EXTRA_STREAM,Uri.class);
    }
    // Android 9–12 have no typed overload. Check the value before using it.
    @SuppressWarnings("deprecation")
    Parcelable stream=intent.getParcelableExtra(Intent.EXTRA_STREAM);
    return stream instanceof Uri ? (Uri)stream : null;
  }
  private void receive(Intent intent,int sequence){
    JSONObject payload=new JSONObject();
    String reason="Unable to read this share. Select the file directly or paste the text.";
    try{
      String text=intent.getStringExtra(Intent.EXTRA_TEXT);
      if(text!=null&&text.length()<=10000)payload.put("text",text);
      if(text!=null&&text.length()>10000){
        reason="Share up to 10,000 characters at a time.";
        throw new IOException();
      }
      Uri uri=sharedUri(intent);
      if(uri!=null){
        if(!"content".equals(uri.getScheme()))throw new IOException();
        String mime=getContentResolver().getType(uri);
        if(mime==null||!mime.matches("(image|video|audio)/[A-Za-z0-9.+-]+"))throw new IOException();
        try(InputStream stream=getContentResolver().openInputStream(uri);ByteArrayOutputStream data=new ByteArrayOutputStream()){
          byte[] block=new byte[16384];int n;
          while((n=stream.read(block))>0){
            if(data.size()+n>8*1024*1024){
              reason="Use the file picker for files over 8 MB.";
              throw new IOException();
            }
            data.write(block,0,n);
          }
          payload.put("mime",mime).put("bytes",Base64.encodeToString(data.toByteArray(),Base64.NO_WRAP));
        }
      }
      if(payload.length()==0)throw new IOException();
    }catch(Exception e){
      payload.remove("text");
      try{payload.put("error",reason);}catch(org.json.JSONException ignored){}
    }
    // Share data is never compiled as JavaScript, even when it contains quotes or markup.
    runOnUiThread(()->{
      if(sequence==shareSequence&&!isDestroyed()&&!isFinishing()&&HOME.equals(view.getUrl())){
        view.postWebMessage(new WebMessage(payload.toString()),Uri.parse(HOME));
      }
    });
  }
  private boolean opted(){return getSharedPreferences("settings",MODE_PRIVATE).getBoolean("guard",false);}
  private void manageGuard(){
    new AlertDialog.Builder(this).setTitle("Messaging warnings")
      .setMessage("Android notification access can expose all notifications. Aegis checks only Google Messages, WhatsApp and Telegram text previews locally for selected scam patterns. No content is stored or sent. Alerts may be missed. Revoke access in Android settings to disconnect completely.")
      .setPositiveButton(opted()?"Turn off and review access":"Enable and review access",(dlg,which)->{
        boolean enabled=!opted();
        getSharedPreferences("settings",MODE_PRIVATE).edit().putBoolean("guard",enabled).apply();
        if(enabled&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},19);
        else openSettings();
      }).setNegativeButton("Cancel",null).setNeutralButton("Android settings",(d,w)->openSettings()).show();
  }
  private void openSettings(){try{startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));}catch(Exception ignored){}}
  @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] result){super.onRequestPermissionsResult(request,permissions,result);if(request==19&&result.length>0&&result[0]==0)openSettings();}
  @Override protected void onResume(){
    super.onResume();
    NotificationManager m=getSystemService(NotificationManager.class);
    boolean active=opted()&&m.areNotificationsEnabled()&&m.isNotificationListenerAccessGranted(new ComponentName(this,NotificationGuard.class));
    guard.setText(active?"Notification warnings · Enabled":opted()?"Notification warnings · Permission needed":"Notification warnings · Off");
  }
  @Override protected void onActivityResult(int code,int result,Intent intent){
    super.onActivityResult(code,result,intent);
    if(code==SAVE_DOCUMENT){
      byte[] bytes=pendingExport;
      pendingExport=null;
      if(result!=RESULT_OK)return;
      Uri uri=intent==null?null:intent.getData();
      if(bytes==null||uri==null||!"content".equals(uri.getScheme())){
        notifySave(false);
        return;
      }
      new Thread(()->{
        try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
          if(stream==null)throw new IOException();
          stream.write(bytes);
        }catch(IOException|RuntimeException error){notifySave(false);return;}
        notifySave(true);
      }).start();
      return;
    }
    if(code==15&&picker!=null){
      Uri uri=intent!=null?intent.getData():null;
      picker.onReceiveValue(result==RESULT_OK&&uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);picker=null;
    }
  }
  @Override protected void onDestroy(){
    pendingExport=null;
    if(channel!=null)channel.close();
    view.destroy();
    super.onDestroy();
  }
}
