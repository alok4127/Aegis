"""Fit from archived training shards only. Calibrate against disjoint domains."""
import sys,json,base64
from array import array
from scipy.sparse import csr_matrix
from sklearn.linear_model import SGDClassifier
from sklearn.preprocessing import normalize
from pathlib import Path
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier

def pack(nodes, i=0):
    n=nodes[i]
    if n['is_leaf']:
        return round(float(n['value']),8)
    return [int(n['feature_idx']),float(n['num_threshold']),pack(nodes,n['left']),pack(nodes,n['right'])]

def main():
    files=sorted(Path(sys.argv[1]).glob('train-*.csv'))
    data=np.vstack([np.loadtxt(f,delimiter=',') for f in files])
    dev=data[:,0].astype(bool)
    y=data[:,1]
    x=data[:,3:]
    model=HistGradientBoostingClassifier(max_iter=210,max_leaf_nodes=16,max_depth=5,
        l2_regularization=2,min_samples_leaf=45,early_stopping=False,random_state=42)
    model.fit(x[~dev],y[~dev])
    indices=array('i')
    offsets=[0]
    for f in files:
        with f.with_suffix('.tokens').open(encoding='ascii') as rows:
            for line in rows:
                indices.extend(map(int,line.strip().split(',')))
                offsets.append(len(indices))
    assert len(offsets)==len(data)+1
    sparse=csr_matrix((np.ones(len(indices),dtype=np.float32),indices,offsets),shape=(len(data),131072))
    normalize(sparse,copy=False)
    linear=SGDClassifier(loss='log_loss',alpha=1e-6,max_iter=30,tol=None,random_state=42,fit_intercept=False)
    linear.fit(sparse[~dev],y[~dev])
    encoded=np.clip(np.rint(linear.coef_[0]*32),-127,127).astype(np.int8)
    words=(sparse[dev]@encoded)/32
    page=model.decision_function(x[dev])
    lexical=data[dev,2]
    # Use the independent URL score only on held-out domains for calibration.
    # Cap its influence to keep the HTML signal meaningful.
    print('shards',len(files),'fit',sum(~dev),'dev',sum(dev))
    pos=y[dev]==1
    for scale in [0,.25,.5,1]:
      for weight in [0.5,1,1.5]:
        scores=page+scale*words+weight*np.clip(lexical,-6,6)
        cutoff=np.quantile(scores[~pos],0.9995,method='higher')
        target=np.quantile(scores[pos],.05,method='lower')
        print(scale,weight,round(cutoff,3),round((scores[pos]>cutoff).mean(),4),sum(scores[~pos]>cutoff),sum(~pos),'FP at 95%',sum(scores[~pos]>target))
    weight=1.5
    scale=1
    cutoff=np.quantile((page+scale*words+weight*np.clip(lexical,-6,6))[~pos],0.9995,method='higher')
    artifact=dict(terms=base64.b64encode(encoded).decode(),scale=scale,weight=weight,cutoff=float(cutoff)+1e-6,width=x.shape[1],
        intercept=float(model._baseline_prediction[0,0]),trees=[pack(t[0].nodes) for t in model._predictors])
    dst=Path(__file__).resolve().parents[1]/'src/pageModel.json'
    dst.write_text(json.dumps(artifact,separators=(',',':'))+'\n',encoding='utf8')
if __name__=='__main__':
    main()
