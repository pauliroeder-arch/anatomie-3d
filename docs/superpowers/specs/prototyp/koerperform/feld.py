"""Weibliches Modell als Verformung des vorhandenen: Feld aus Stützpunkten auf den Knochen (Versuch)."""
import numpy as np, trimesh, json, sys, time
from scipy.spatial import cKDTree
W="/home/user/anatomie-3d/"; S="/tmp/claude-0/s/161924082559/scratchpad/"
rng=np.random.default_rng(1)
def lade(p):
    s=trimesh.load(p); a={}
    for k in s.graph.nodes_geometry:
        t,g=s.graph[k]; m=s.geometry[g]; a[k]=(trimesh.transform_points(m.vertices,t),np.asarray(m.faces))
    return a
KN=lade(W+"build/knochen.glb"); FR=lade(W+"build/weiblich.glb")
HOEHE=162.6/175.5                       # Frau : Mann
G=169.9/169.3/HOEHE                     # Abstand der Hüftgelenke bei gleicher Körpergröße
h=np.load(S+"hueften.npz"); M=h["Mann"]; F=h["Frau"]
mb=np.linalg.norm(M[0]-M[1]); fb=np.linalg.norm(F[0]-F[1]); skala=mb*G/fb
mm=M.mean(0); fm=F.mean(0)
# Ziel: weibliches Becken, einheitlich verkleinert; Mitte der Hüftgelenke in Höhe und Tiefe wie beim Mann
def ziel(v): return (v-fm)*skala+np.array([0,mm[1],mm[2]])
B=["os-coxae-r","os-coxae-l","os-sacrum","os-coccygis"]
print("Maßstab weibliches Becken",round(skala,3),"Hüftabstand mm",round(mb*G*1000,1),"statt",round(mb*1000,1))
def aussen(v,f,n):
    m=trimesh.Trimesh(v,f,process=False); p,i=trimesh.sample.sample_surface(m,n*3,seed=1); nn=m.face_normals[i]
    innen=m.ray.intersects_any(p+nn*4e-4,nn) if False else np.zeros(len(p),bool); return p[~innen][:n*3],nn[~innen][:n*3]
def registriere(a,b,spiegel):
    """Verschiebung der Punkte a (Mann) auf die Fläche b (Frau): erst affin, dann immer feiner geglättete nächste Punkte."""
    va,fa=a; m=trimesh.Trimesh(va,fa,process=False); P,i=trimesh.sample.sample_surface(m,5000,seed=2); NP=m.face_normals[i]
    vb=ziel(b[0]); mb_=trimesh.Trimesh(vb,b[1],process=False); Q,j=trimesh.sample.sample_surface(mb_,60000,seed=3); NQ=mb_.face_normals[j]
    if spiegel: Q=np.vstack([Q,Q*[-1,1,1]]); NQ=np.vstack([NQ,NQ*[-1,1,1]])
    lo,hi=P.min(0),P.max(0); L,H=np.percentile(Q,.2,axis=0),np.percentile(Q,99.8,axis=0)
    X=(P-(lo+hi)/2)*(H-L)/(hi-lo)+(L+H)/2
    g=.02; T=cKDTree(np.c_[Q,NQ*g])
    for _ in range(25):                                   # affin
        n=NP; d,k=T.query(np.c_[X,n*g]); ok=d<np.percentile(d,85); A=np.c_[P,np.ones(len(P))]; X=A@np.linalg.lstsq(A[ok],Q[k[ok]],rcond=None)[0]
    U=X-P; baum=cKDTree(P)
    for s in np.geomspace(.045,.009,26):
        d,k=T.query(np.c_[P+U,NP*g]); D=Q[k]-P; gew=(d<max(.012,1.2*s)).astype(float)+1e-3; nb=baum.query(P,k=min(400,int(60+40*(s/.009))))
        w=np.exp(-(nb[0]/s)**2)*gew[nb[1]]; w/=w.sum(1,keepdims=True); U=(w[...,None]*D[nb[1]]).sum(1)
    d=cKDTree(Q).query(P+U)[0]; return P,U,d
teile=[]
for n,sp in(("os-coxae-r",False),("os-sacrum",True),("os-coccygis",True)):
    f=FR["weiblich-"+n]
    if n=="os-coxae-r": l=FR["weiblich-os-coxae-l"]; f=(np.vstack([f[0],l[0]*[-1,1,1]+0*fm]),np.vstack([f[1],l[1][:,::-1]+len(f[0])])) if False else f
    P,U,d=registriere(KN[n],f,sp); print(n,"Abstand danach mm, Mittel",round(d.mean()*1000,2),"95 %",round(np.percentile(d,95)*1000,2),"Verschiebung max",round(np.abs(U).max()*1000,1)); teile.append((n,P,U))
np.savez(S+"w/becken.npz",**{n+"_P":P for n,P,U in teile},**{n+"_U":U for n,P,U in teile},skala=skala)
