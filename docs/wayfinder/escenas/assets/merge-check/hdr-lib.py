import numpy as np
def read_hdr(path):
    f=open(path,'rb')
    while f.readline().strip()!=b'': pass
    res=f.readline().decode().split(); h=int(res[1]); w=int(res[3]); data=f.read()
    out=np.zeros((h,w,4),np.uint8); pos=0
    for y in range(h):
        assert data[pos]==2 and data[pos+1]==2; pos+=4
        for c in range(4):
            x=0
            while x<w:
                n=data[pos]; pos+=1
                if n>128: n-=128; out[y,x:x+n,c]=data[pos]; pos+=1
                else: out[y,x:x+n,c]=np.frombuffer(data[pos:pos+n],np.uint8); pos+=n
                x+=n
    e=out[...,3].astype(np.float32); s=np.where(e>0,2.0**(e-136),0)
    return out[...,:3].astype(np.float32)*s[...,None]
def to_rgbe(rgb):
    m=rgb.max(axis=-1); 
    with np.errstate(divide='ignore'):
        ex=np.where(m>1e-32,np.floor(np.log2(np.maximum(m,1e-32)))+1,0)
    sc=np.where(m>1e-32,2.0**(8-ex),0)   # mantissa = v*256/2^ex
    mant=np.clip(rgb*sc[...,None],0,255).astype(np.uint8)
    e=np.where(m>1e-32,ex+128,0).astype(np.uint8)
    return np.dstack([mant,e])
def write_hdr(path,rgb):
    h,w,_=rgb.shape; r=to_rgbe(rgb)
    with open(path,'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n'+('-Y %d +X %d\n'%(h,w)).encode())
        for y in range(h):
            f.write(bytes([2,2,w>>8,w&255]))
            for c in range(4):
                row=r[y,:,c]; i=0
                while i<w:
                    # run if >=4 equal
                    j=i
                    while j<w and row[j]==row[i] and j-i<127: j+=1
                    if j-i>=4: f.write(bytes([128+j-i,row[i]])); i=j
                    else:
                        k=i; 
                        while k<w and k-i<128:
                            if k+3<w and row[k]==row[k+1]==row[k+2]==row[k+3]: break
                            k+=1
                        if k==i: k=i+1
                        f.write(bytes([k-i])+row[i:k].tobytes()); i=k
def down(rgb,f):
    h,w,_=rgb.shape; return rgb.reshape(h//f,f,w//f,f,3).mean(axis=(1,3))
