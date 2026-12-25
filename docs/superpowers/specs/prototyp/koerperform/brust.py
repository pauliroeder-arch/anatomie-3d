import sys; sys.path.insert(0,"/tmp/claude-0/s/161924082559/scratchpad")
from hra10 import *
import trimesh, fast_simplification as fs
from scipy.ndimage import gaussian_filter
from scipy.interpolate import griddata
S="/tmp/claude-0/s/161924082559/scratchpad/"
g,m,o=oeffne(); w=lage(g); N={k.get("name"):i for i,k in enumerate(g["nodes"]) if "mesh" in k}
Tl={n:netz(g,m,o,N["VH_F_"+n+"_L"],w) for n in("fat","areola","nipple","mammary_lobes","main_lactiferous_ducts","main_lactiferous_sinuses")}
st=netz(g,m,o,N["VH_F_sternum"],w)[0]
import trimesh as tm
def szene(p):
    s=tm.load(p); return {k:(tm.transform_points(s.geometry[s.graph[k][1]].vertices,s.graph[k][0]),np.asarray(s.geometry[s.graph[k][1]].faces)) for k in s.graph.nodes_geometry}
K=szene(S+"w/build/knochen.glb"); M=szene(S+"w/build/muskeln.glb"); cs=K["corpus-sterni"][0]
vs=np.array([-st[:,0].mean(), cs[:,1].max()-st[:,1].max(), cs[:,2].max()-st[:,2].max()]); print("Verschiebung",vs.round(3),"Brust y",(Tl["fat"][0][:,1]+vs[1]).min().round(3),(Tl["fat"][0][:,1]+vs[1]).max().round(3))
for n in sorted(K): 
    if n.startswith("costa-") and n.endswith("-l") and n[6:-2] in "1234567": v=K[n][0]; print(n,"vorn y",v[v[:,2]>np.percentile(v[:,2],95)][:,1].mean().round(3),end="; ")
print()
# Brustwand: vorderste Fläche von Rippen, Knorpel, Pectoralis links
W=np.vstack([v for n,(v,_) in {**K,**M}.items() if n.endswith("-l") and (n.startswith(("costa-","cartilago-costalis","pectoralis","serratus-anterior","obliquus-externus","intercostal")))]+[cs]); print(sorted(n for n in M if n.startswith("pector")))
H=.004; x=np.arange(-.01,.2,H); y=np.arange(1.08,1.45,H); Z=np.full((len(x),len(y)),np.nan)
ix=((W[:,0]-x[0])/H).round().astype(int); iy=((W[:,1]-y[0])/H).round().astype(int); ok=(ix>=0)&(ix<len(x))&(iy>=0)&(iy<len(y))
for a,b,z in zip(ix[ok],iy[ok],W[ok,2]): Z[a,b]=np.nanmax([Z[a,b],z])
F=Tl["fat"][0]+vs; R=np.full_like(Z,np.nan); fx=((F[:,0]-x[0])/H).round().astype(int); fy=((F[:,1]-y[0])/H).round().astype(int); ok=(fx>=0)&(fx<len(x))&(fy>=0)&(fy<len(y))
for a,b,z in zip(fx[ok],fy[ok],F[ok,2]): R[a,b]=np.nanmin([R[a,b],z])
D=Z-R; X,Y=np.meshgrid(x,y,indexing="ij"); gut=~np.isnan(D); print("Abstand Rückseite zu Brustwand mm",np.nanpercentile(D,[5,50,95])*1000)
D=np.where(gut,D,griddata((X[gut],Y[gut]),D[gut],(X,Y),method="nearest")); D=gaussian_filter(D,3)
def lege(v):
    v=v+vs; i=np.clip((v[:,0]-x[0])/H,0,len(x)-1.01); j=np.clip((v[:,1]-y[0])/H,0,len(y)-1.01); a,b=i.astype(int),j.astype(int); p,q=i-a,j-b
    d=(D[a,b]*(1-p)*(1-q)+D[a+1,b]*p*(1-q)+D[a,b+1]*(1-p)*q+D[a+1,b+1]*p*q); return v+np.c_[0*d,0*d,d-.002]
import json; aus={}
for n,(v,f) in Tl.items():
    v=lege(v); z=min(len(f),{"fat":14000,"mammary_lobes":12000}.get(n,6000)); v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-z/len(f)) if z<len(f) else (v,f); aus[n]={"v":np.round(v,5).ravel().tolist(),"f":np.asarray(f).ravel().tolist()}; print(n,len(f),v.min(0).round(3),v.max(0).round(3))
h=np.load(S+"hueften.npz"); fm=h["Frau"].mean(0); mm=h["Mann"].mean(0); s=float(np.load(S+"w/becken.npz")["skala"]); FR=szene("/home/user/anatomie-3d/build/weiblich.glb")
for n,(v,f) in FR.items():
    if "os-" in n: continue
    v=(v-fm)*s+[0,mm[1],mm[2]]; z=min(len(f),6000); v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=1-z/len(f)) if z<len(f) else (v,f); aus[n]={"v":np.round(v,5).ravel().tolist(),"f":np.asarray(f).ravel().tolist()}
json.dump(aus,open(S+"w/zusatz.json","w"))
