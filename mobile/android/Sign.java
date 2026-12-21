import com.android.apksig.ApkSigner;
import com.android.apksig.KeyConfig;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.util.*;
import java.security.*;
import java.security.cert.X509Certificate;

class Sign {
 public static void main(String[] args) throws Exception {
  boolean signed="signed".equals(args[3]);
  String alias=signed?System.getenv("AEGIS_KEY_ALIAS"):"test";
  char[] password=System.getenv(signed?"AEGIS_SIGNING_PASSWORD":"AEGIS_TEST_PASS").toCharArray();
  KeyStore ks=KeyStore.getInstance("PKCS12");
  try(InputStream input=new FileInputStream(args[0])){ks.load(input,password);}
  KeyConfig key=new KeyConfig.Jca((PrivateKey)ks.getKey(alias,password));
  ApkSigner.SignerConfig signer=new ApkSigner.SignerConfig.Builder(
      alias,key,List.of((X509Certificate)ks.getCertificate(alias))).build();
  new ApkSigner.Builder(List.of(signer)).setInputApk(new File(args[1])).setOutputApk(new File(args[2])).setMinSdkVersion(28).setV1SigningEnabled(false).setV4SigningEnabled(false).build().sign();
  ApkVerifier.Result result=new ApkVerifier.Builder(new File(args[2])).build().verify();
  if(!result.isVerified())throw new IOException(result.getErrors().toString());
  System.out.println("Verified "+args[3]+" APK, v2="+result.isVerifiedUsingV2Scheme()+" v3="+result.isVerifiedUsingV3Scheme());
 }
}
