"""Stream inert page snapshots to the training or evaluation script. No navigation."""
import json,subprocess,sys,re
from pathlib import Path
import pyarrow.parquet as pq
def rows(path):
    for batch in pq.ParquetFile(path).iter_batches(batch_size=40, columns=['url','label','html']):
        for row in batch.to_pylist():
            label=row['label']
            assert label in ('phish','benign')
            yield [row['url'],int(label=='phish'),(row['html'] or '')[:262144]]
if __name__=='__main__':
    root=Path(sys.argv[1])
    if sys.argv[2]=='--test':
        if sys.stdout.isatty():
            raise SystemExit('Pipe output to the offline evaluation script')
        for name in sys.argv[3:]:
            if not re.fullmatch(r'test-[0-9]{3}', name):
                raise ValueError('Expected test shard')
            for row in rows(root/(name+'.parquet')):
                sys.stdout.buffer.write((json.dumps(row)+'\n').encode())
        sys.exit(0)
    for name in sys.argv[2:]:
        if not re.fullmatch(r'train-[0-9]{3}', name):
            raise ValueError('Expected training shard')
        path=root/(name+'.parquet')
        with path.with_suffix('.csv').open('w',encoding='utf8') as out:
            p=subprocess.Popen(['node','scripts/page-rows.mjs',path.with_suffix('.tokens')],stdin=subprocess.PIPE,stdout=out)
            for row in rows(path):
                p.stdin.write((json.dumps(row,ensure_ascii=True)+'\n').encode())
            p.stdin.close()
            if p.wait():raise RuntimeError('Feature extraction failed')
        print(name,'extracted',flush=True)
