"""Read numeric buffers without executing pickle instructions. Python 3."""
import hashlib, json, pickletools, struct, urllib.request
url = 'https://raw.githubusercontent.com/tatheer583/E-Nose-system-/667c47c633d0192827006c094c81fb8b8e58a208/models/trained_ai_model.pkl'
data = urllib.request.urlopen(url).read()
assert hashlib.sha256(data).hexdigest() == 'fadf7c3319061fd73190ccf7a16ffc826acf91f11978e0c40878dda658da6830'
buffers = [v for _,v,_ in pickletools.genops(data) if isinstance(v,bytes) and len(v)>40]
assert len(buffers)==200
forest=[]
for nodes, values in zip(buffers[::2],buffers[1::2]):
    tree=[]
    assert len(nodes)//64 == len(values)//40
    for i,(left,right,feature,cut) in enumerate(struct.iter_unpack('<qqqd32x',nodes)):
        probs=struct.unpack_from('<5d',values,i*40)
        assert left!=-1 or max(probs)==1
        tree.append(probs.index(1) if left==-1 else [feature,cut,left,right])
    forest.append(tree)
with open('forest.json','w') as out:
    json.dump(forest,out,separators=(',',':'))
