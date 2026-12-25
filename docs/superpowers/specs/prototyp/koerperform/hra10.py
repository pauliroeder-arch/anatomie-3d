"""Einzelne Netze aus dem 374-MB-Gesamtmodell lesen (nur Daten, nichts ausführen)."""
import json,struct,mmap,numpy as np
P="/tmp/claude-0/s/161924082559/scratchpad/hraf/v110.glb"
def oeffne(p=P):
    f=open(p,"rb"); m=mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ); n=struct.unpack("<I",m[12:16])[0]; return json.loads(m[20:20+n]),m,20+n+8
def lage(g):
    eltern={}; 
    for i,k in enumerate(g["nodes"]):
        for c in k.get("children",[]): eltern[c]=i
    def M(k):
        if "matrix" in k: return np.array(k["matrix"]).reshape(4,4).T
        T=np.eye(4); 
        x,y,z,w=k.get("rotation",[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); T[:3,:3]=R*np.array(k.get("scale",[1,1,1])); T[:3,3]=k.get("translation",[0,0,0]); return T
    def welt(i):
        W=M(g["nodes"][i])
        while i in eltern: i=eltern[i]; W=M(g["nodes"][i])@W
        return W
    return welt
def netz(g,m,o,i,welt):
    k=g["nodes"][i]; vs,fs,v0=[],[],0
    for q in g["meshes"][k["mesh"]]["primitives"]:
        def lies(a,typ,n):
            a=g["accessors"][a]; b=g["bufferViews"][a["bufferView"]]; s=o+b.get("byteOffset",0)+a.get("byteOffset",0); st=b.get("byteStride")
            if st and st!=n*np.dtype(typ).itemsize: r=np.frombuffer(m,"u1",st*a["count"]-(st-n*np.dtype(typ).itemsize),s); return np.stack([np.frombuffer(r[j*st:j*st+n*np.dtype(typ).itemsize].tobytes(),typ) for j in range(a["count"])])
            return np.frombuffer(m,typ,a["count"]*n,s).reshape(-1,n)
        v=lies(q["attributes"]["POSITION"],"<f4",3); ct=g["accessors"][q["indices"]]["componentType"]; f=lies(q["indices"],{5125:"<u4",5123:"<u2",5121:"u1"}[ct],1).reshape(-1,3).astype(np.int64); vs.append(v); fs.append(f+v0); v0+=len(v)
    v=np.vstack(vs).astype(float); f=np.vstack(fs); W=welt(i); v=v@W[:3,:3].T+W[:3,3]
    e,z=np.unique(v.round(6),axis=0,return_inverse=True); return e,z.reshape(-1)[f]
