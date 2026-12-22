const V='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
const [{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+n+'.js')));
const app=initializeApp({apiKey:"AIzaSyCQkqk-ZKTr78yhOqskDS7VabxxI_Uh8Po",authDomain:"dajaj-379a2.firebaseapp.com",projectId:"dajaj-379a2",appId:"1:813168612255:web:b6397437ebc3159ebce3aa"},'medrep');
const auth=A.getAuth(app),fs=F.getFirestore(app);
const btn=document.createElement('button');
btn.style.cssText='position:fixed;bottom:90px;left:10px;z-index:9999;padding:8px 12px;border-radius:20px;border:0;background:#0F52BA;color:#fff;font-size:13px';
document.body.appendChild(btn);
const say=t=>btn.textContent=t;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const openDB=()=>{const r=indexedDB.open('MedRepDB');r.onupgradeneeded=()=>r.transaction.abort();return req(r)};
let started=false;
async function start(uid){
  if(started)return;started=true;say('⏳ مزامنة');
  const db=await openDB(),stores=[...db.objectStoreNames],KEY='sync_'+uid;
  const base=JSON.parse(localStorage.getItem(KEY)||'{}');
  const save=()=>localStorage.setItem(KEY,JSON.stringify(base));
  const ref=(s,id)=>F.doc(fs,'medrep',uid,s,String(id));
  const ready=new Set();let changed=false,queue=Promise.resolve();
  const run=f=>queue=queue.then(f).catch(e=>say('⚠️ '+(e.code||e.message)));
  for(const s of stores)F.onSnapshot(F.collection(fs,'medrep',uid,s),snap=>run(async()=>{
    if(snap.metadata.fromCache&&!ready.has(s))return;
    for(const c of snap.docChanges()){
      const id=c.doc.id,k=s+'/'+id,d=c.doc.data();
      if(d.deleted){await req(db.transaction(s,'readwrite').objectStore(s).delete(id));if(k in base){delete base[k];changed=true}}
      else if(base[k]!==d.json){await req(db.transaction(s,'readwrite').objectStore(s).put(JSON.parse(d.json)));base[k]=d.json;changed=true}
    }
    ready.add(s);save();
  }),e=>say('⚠️ '+e.code));
  const push=()=>run(async()=>{
    if(ready.size<stores.length)return;
    const seen=new Set(),up=[];
    for(const s of stores)for(const x of await req(db.transaction(s).objectStore(s).getAll())){
      const k=s+'/'+x.id,json=JSON.stringify(x);seen.add(k);
      if(base[k]!==json)up.push([s,x.id,k,json]);
    }
    const gone=Object.keys(base).filter(k=>!seen.has(k));
    if(gone.length>10){localStorage.removeItem(KEY);location.reload();return}
    for(const [s,id,k,json] of up){F.setDoc(ref(s,id),{json}).catch(e=>say('⚠️ '+e.code));base[k]=json}
    for(const k of gone){const [s,id]=k.split('/');F.setDoc(ref(s,id),{deleted:true}).catch(e=>say('⚠️ '+e.code));delete base[k]}
    save();
    say(changed?'🔄 اضغط للتحديث':navigator.onLine?'☁️ متزامن':'⏸ بدون إنترنت');
  });
  setInterval(push,4000);
}
btn.onclick=()=>{if(!auth.currentUser)A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(e=>say('⚠️ '+e.code));else location.reload()};
A.onAuthStateChanged(auth,u=>u?start(u.uid):say('☁️ دخول للمزامنة'));
