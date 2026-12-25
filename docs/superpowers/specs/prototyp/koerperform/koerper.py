"""Ganzes Feld: Knochen (Stützpunkte) plus schmalere Muskeln; schreibt verformte build/*.glb nach w/build."""
import numpy as np, trimesh, json, struct, sys, time, os
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist
from scipy.ndimage import gaussian_filter, map_coordinates
t0=time.time(); W="/home/user/anatomie-3d/"; S="/tmp/claude-0/s/161924082559/scratchpad/"
P=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
HO=162.6/175.5; SCH=36.6/40.9/HO; TH=np.sqrt(.90); OBEN=P.get("oben",.60/HO**3); UNTEN=P.get("unten",.67/HO**3)
kO,kU,kR=P.get("kO",.785),P.get("kU",.845),P.get("kR",.60); DECKEL=P.get("deckel",.045)
rng=np.random.default_rng(4)
def lade(p):
    s=trimesh.load(p); a={}
    for k in s.graph.nodes_geometry:
        t,g=s.graph[k]; m=s.geometry[g]; a[k]=(trimesh.transform_points(m.vertices,t),np.asarray(m.faces))
    return a
KN=lade(W+"build/knochen.glb"); h=np.load(S+"hueften.npz"); M=h["Mann"]; b=np.load(S+"w/becken.npz")
C,U=[],[]
def st(v,u,n):
    i=rng.choice(len(v),min(n,len(v)),replace=False); C.append(v[i]); U.append(np.broadcast_to(u,v.shape)[i] if np.ndim(u)<2 else u[i])
for n,z in(("os-coxae-r",420),("os-sacrum",110),("os-coccygis",30)): st(b[n+"_P"],b[n+"_U"],z)
sk=U[1][C[1][:,1]>np.percentile(C[1][:,1],85)].mean(0)*[0,1,1]
G=169.9/169.3/HO; dH=np.array([-(G-1)*abs(M[0][0]-M[1][0])/2,0,0])
f=KN["femur-r"][0]; yk=f[:,1].min()+.02; st(f,np.clip((f[:,1]-yk)/(M[0][1]-yk),0,1)[:,None]*dH,220)
for n in("tibia-r","fibula-r","patella-r","calcaneus-r","talus-r"):
    if n in KN: st(KN[n][0],[0,0,0],50)
sch=np.array([abs(KN["scapula-r"][0][:,0].min())*(1-SCH),0,0])
arm=[k for k in KN if k.endswith("-r") and KN[k][0][:,0].max()<-.14 and KN[k][0][:,1].min()>.55]; print("Arm:",len(arm),"Teile; Schulter je Seite mm",round(sch[0]*1000,1),"Hüfte",(dH*1000).round(1),"Kreuzbein oben",(sk*1000).round(1))
for n in arm: st(KN[n][0],sch,60 if n in("humerus-r","radius-r","ulna-r") else 6)
c=KN["clavicula-r"][0]; st(c,np.c_[-c[:,0]*(1-SCH),0*c[:,0],0*c[:,0]],50)
zs=-.02
def thorax(v): return np.c_[-v[:,0]*(1-TH),0*v[:,0],-(v[:,2]-zs)*(1-TH)*np.clip(np.abs(v[:,2]-zs)/.02,0,1)]
s=KN["scapula-r"][0]; st(s,sch+[0,0,.002],80)
for k,(v,_) in KN.items():
    if (k.startswith(("costa-","cartilago-costalis")) and k.endswith("-r")) or k in("corpus-sterni","manubrium-sterni","processus-xiphoideus"): st(v,thorax(v),28)
    elif k.startswith("vertebra-l"): st(v,sk*(int(k[-1])/5)**1.5,22)
    elif k.startswith("vertebra-"): st(v,[0,0,0],10)
    elif v[:,1].min()>1.48: st(v,[0,0,0],14)
C=np.vstack(C); U=np.vstack(U); C=np.vstack([C,C*[-1,1,1]]); U=np.vstack([U,U*[-1,1,1]]); 
_,e=np.unique((C/.004).round(),axis=0,return_index=True); C,U=C[e],U[e]; print("Stützpunkte",len(C))
A=cdist(C,C); A[np.diag_indices(len(C))]=-.004; N=np.c_[np.ones(len(C)),C]; K=np.block([[-A,N],[N.T,np.zeros((4,4))]]); L=np.linalg.solve(K,np.vstack([U,np.zeros((4,3))]))
# Raster (rechte Körperhälfte, x<=0 gespiegelt gespeichert als |x|)
H=.007; lo=np.array([0,-.01,-.15]); n=np.ceil((np.array([.35,1.73,.155])-lo)/H).astype(int)+1; ax=[lo[i]+H*np.arange(n[i]) for i in range(3)]
g=np.stack(np.meshgrid(*ax,indexing="ij"),-1).reshape(-1,3).astype(np.float32); R=g*np.float32([-1,1,1])
F=np.empty((len(g),3),np.float32); Cf=C.astype(np.float32); Lf=L.astype(np.float32); q=(Cf**2).sum(1)
for i in range(0,len(g),40000):
    r=R[i:i+40000]; d=np.sqrt(np.maximum((r**2).sum(1)[:,None]+q-2*r@Cf.T,0)); F[i:i+40000]=-d@Lf[:-4]+Lf[-4]+r@Lf[-3:]
print("Raster",n,len(g),round(time.time()-t0,1),"s")
# Weichteile: zum nächsten Knochen hin zusammenrücken
kp=np.vstack([trimesh.sample.sample_surface(trimesh.Trimesh(v,f,process=False),int(np.clip(len(f)/3,150,2500)),seed=5)[0] for v,f in KN.values()]); T=cKDTree(kp); d,j=T.query(R,k=6); ab=R-kp[j].mean(1); d=d[:,0]
gl=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
rumpf=gl(-np.abs(R[:,0]),-.17,-.13)*gl(R[:,1],.80,.90); mitte=np.c_[R[:,0],R[:,2]+.0]; aus=(ab[:,[0,2]]*mitte).sum(1)/(np.linalg.norm(ab[:,[0,2]],axis=1)*np.linalg.norm(mitte,axis=1)+1e-6)
gew=1-rumpf*(1-gl(aus,-.2,.5)); kopf=gl(R[:,1],1.44,1.52); k=(1-kU)+(kU-kO)*gl(R[:,1],.95,1.12); arm_=gl(np.abs(R[:,0]),.15,.18)*gl(R[:,1],.6,.7); k=k+(kO-kR)*rumpf*gl(R[:,1],1.0,1.1); k=np.maximum(k,(1-kO)*arm_)*(1-.6*kopf)*(1-gl(-R[:,1],-.10,-.05))
sl=-(k*gew*np.minimum(1,DECKEL/np.maximum(d,1e-6)))[:,None]*ab; sl=sl.reshape(*n,3)
sl=np.stack([gaussian_filter(np.concatenate([sl[6:0:-1,...,a]*(-1 if a==0 else 1),sl[...,a]]),1.0)[6:] for a in range(3)],-1)
F=F.reshape(*n,3)+sl.astype(np.float32); F[0,...,0]=0
np.savez_compressed(S+"w/feld.npz",F=F,lo=lo,H=H); i8=np.clip((F*4000).round(),-127,127).astype(np.int8); np.save(S+"w/feld8.npy",i8); print("max mm",(np.abs(F).max((0,1,2))*1000).round(1),"Datei gepackt KB",len(__import__("zlib").compress(i8.tobytes(),9))//1024,round(time.time()-t0,1),"s")
def warp(v):
    s=np.where(v[:,0]>0,-1,1); p=np.c_[np.abs(v[:,0]),v[:,1],v[:,2]]; q=((p-lo)/H).T; u=np.stack([map_coordinates(F[...,a],q,order=1,mode="nearest") for a in range(3)],1); u[:,0]*=s; return v+u
# verformte Modelle schreiben (nur Punkte ersetzen; Normalen neu)
os.makedirs(S+"w/build",exist_ok=True); vol={}
for name in("knochen","muskeln","baender","knorpel","nerven"):
    B=bytearray(open(W+f"build/{name}.glb","rb").read()); nj=struct.unpack("<I",B[12:16])[0]; J=json.loads(B[20:20+nj]); o=20+nj+8
    for kn in J["nodes"]:
        if "mesh" not in kn: continue
        assert not({"matrix","scale","rotation","translation"}&set(kn)),kn
        for pr in J["meshes"][kn["mesh"]]["primitives"]:
            def sicht(i):
                a=J["accessors"][i]; bv=J["bufferViews"][a["bufferView"]]; assert not bv.get("byteStride") or bv["byteStride"]==12 or a["type"]!="VEC3"; return a,o+bv.get("byteOffset",0)+a.get("byteOffset",0)
            a,at=sicht(pr["attributes"]["POSITION"]); v=np.frombuffer(B,"<f4",a["count"]*3,at).reshape(-1,3).astype(float); w=warp(v)
            ia,it=sicht(pr["indices"]); fa=np.frombuffer(B,{5125:"<u4",5123:"<u2"}[ia["componentType"]],ia["count"],it).reshape(-1,3)
            if name=="muskeln":
                V=lambda x:abs(np.einsum("ij,ij->i",x[fa[:,0]],np.cross(x[fa[:,1]],x[fa[:,2]])).sum()/6); vol[kn["name"]]=(V(v),V(w),v[:,1].mean(),abs(v[:,0]).mean())
            B[at:at+12*len(w)]=w.astype("<f4").tobytes(); a["min"]=w.min(0).tolist(); a["max"]=w.max(0).tolist()
            if "NORMAL" in pr["attributes"]:
                e=1e-4; na,nt=sicht(pr["attributes"]["NORMAL"]); nn=np.frombuffer(B,"<f4",na["count"]*3,nt).reshape(-1,3).astype(float)
                t1=np.cross(nn,np.where(np.abs(nn[:,[0]])<.9,[[1.,0,0]],[[0,1.,0]])); t1/=np.linalg.norm(t1,axis=1,keepdims=True)+1e-9; t2=np.cross(nn,t1); r=.002; q=np.cross(warp(v+r*t1)-warp(v-r*t1),warp(v+r*t2)-warp(v-r*t2)); q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-12; B[nt:nt+12*len(q)]=q.astype("<f4").tobytes()
    js=json.dumps(J,ensure_ascii=False).encode(); js+=b" "*(-len(js)%4); out=struct.pack("<4sII",b"glTF",2,12+8+len(js)+len(B)-o+8)+struct.pack("<I4s",len(js),b"JSON")+js+bytes(B[o-8:]); open(S+f"w/build/{name}.glb","wb").write(out)
x=np.array([a[:4] for a in vol.values()]); arm=(x[:,3]>.15); be=(x[:,2]<.86)&~arm; ob=~be
for t,m,z in(("Arme",arm,OBEN),("Rumpf/Hals",ob&~arm,OBEN),("Oberkörper gesamt",ob,OBEN),("Beine",be,UNTEN)): print(t,"Volumen nachher/vorher",round(x[m,1].sum()/x[m,0].sum(),3),"Ziel",round(z,3))
json.dump({k:v[:2] for k,v in vol.items()},open(S+"w/vol.json","w")); print(round(time.time()-t0,1),"s")
