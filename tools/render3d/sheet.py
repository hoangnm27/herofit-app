import sys,glob,os
from PIL import Image
ids=sys.argv[2:]; out=sys.argv[1]
rows=[]
for i in ids:
    fs=sorted(glob.glob(f'out/{i}/f*.png'))
    rows.append([Image.open(f).resize((320,240)) for f in fs])
w=max(len(r) for r in rows)
S=Image.new('RGB',(320*w,240*len(rows)))
for y,r in enumerate(rows):
    for x,im in enumerate(r): S.paste(im,(x*320,y*240))
S.save(out)
