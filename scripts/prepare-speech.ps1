$ErrorActionPreference='Stop'
$path=Join-Path $env:LOCALAPPDATA 'Aegis\build-cache\speech-evaluation-05'
$env:AEGIS_EVAL=$path
@'
import os, pathlib, hashlib, urllib.request, pyarrow.parquet as pq,json
p=pathlib.Path(os.environ['AEGIS_EVAL']);p.mkdir(parents=True,exist_ok=True)
a=p/'samples.parquet'
data=a.read_bytes() if a.exists() else urllib.request.urlopen("https://huggingface.co/datasets/hf-internal-testing/librispeech_asr_dummy/resolve/5be91486e11a2d616f4ec5db8d3fd248585ac07a/clean/validation-00000-of-00001.parquet",timeout=90).read()
assert hashlib.sha256(data).hexdigest()=='4e69a06fa5edc90921e5e7e39a7084881f8b3ed9c805c574f4f39c6fde27c603'
if not a.exists():a.write_bytes(data)
t=pq.read_table(a)
print(t.column_names,t.num_rows)
rows=t.slice(0,12).to_pylist()
info=[]
for i,row in enumerate(rows):
 (p/f'human-{i}.flac').write_bytes(row['audio']['bytes'])
 info.append({'id':row['id'],'text':row['text'],'index':i})
(p/'references.json').write_text(json.dumps(info),encoding='utf8')
print(len(info),'public samples prepared')
'@ | python -
if($LASTEXITCODE -ne 0){exit 1}
$tts=New-Object -ComObject SAPI.SpVoice
$tts.Rate=0
foreach($sample in (Get-Content -LiteralPath (Join-Path $path 'references.json') -Raw | ConvertFrom-Json)){
 $to=Join-Path $path ("synthetic-"+$sample.index+".wav")
 if(Test-Path -LiteralPath $to){continue}
 $stream=New-Object -ComObject SAPI.SpFileStream
 $stream.Format.Type=18
 $stream.Open($to,3,$false)
 try{
 $tts.AudioOutputStream=$stream
 [void]$tts.Speak($sample.text.ToLowerInvariant(),16)
 }finally{$stream.Close()}
}
"Prepared 12 locally synthesized matched controls."
