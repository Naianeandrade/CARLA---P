// Camada de dados: localStorage (sem Firebase) ou Firestore com cache offline.
import { firebaseConfig } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/11.0.2/";

function criarLocal() {
  const CHAVE = "financas-carla:itens";
  let ouvintes = [];
  const ler = () => JSON.parse(localStorage.getItem(CHAVE) || "[]");
  const gravar = (itens) => {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
    ouvintes.forEach((cb) => cb(itens));
  };
  return {
    modo: "local",
    precisaLogin: false,
    async iniciar(aoMudarUsuario) { aoMudarUsuario({ uid: "local" }); },
    observar(cb) { ouvintes.push(cb); cb(ler()); },
    async adicionar(item) {
      const id = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now() + Math.random());
      gravar([...ler(), { ...item, id, criadoEm: Date.now() }]);
    },
    async atualizar(id, dados) { gravar(ler().map((i) => (i.id === id ? { ...i, ...dados } : i))); },
    async remover(id) { gravar(ler().filter((i) => i.id !== id)); },
    async entrar() {}, async sair() {},
  };
}

async function criarFirebase() {
  const { initializeApp } = await import(FB + "firebase-app.js");
  const fs = await import(FB + "firebase-firestore.js");
  const au = await import(FB + "firebase-auth.js");
  const app = initializeApp(firebaseConfig);
  const db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
  const auth = au.getAuth(app);
  let col = null;
  let pararObservar = null;
  let cbItens = null;

  const ligar = () => {
    if (!col || !cbItens) return;
    if (pararObservar) pararObservar();
    pararObservar = fs.onSnapshot(col, (snap) => {
      cbItens(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  };

  return {
    modo: "firebase",
    precisaLogin: true,
    async iniciar(aoMudarUsuario) {
      au.onAuthStateChanged(auth, (user) => {
        col = user ? fs.collection(db, "usuarios", user.uid, "itens") : null;
        if (!user && pararObservar) { pararObservar(); pararObservar = null; }
        ligar();
        aoMudarUsuario(user);
      });
    },
    observar(cb) { cbItens = cb; ligar(); },
    // Sem await: offline a escrita fica na fila e o app não trava.
    async adicionar(item) { fs.addDoc(col, { ...item, criadoEm: Date.now() }); },
    async atualizar(id, dados) { fs.updateDoc(fs.doc(col, id), dados); },
    async remover(id) { fs.deleteDoc(fs.doc(col, id)); },
    async entrar(email, senha) { await au.signInWithEmailAndPassword(auth, email, senha); },
    async sair() { await au.signOut(auth); },
  };
}

export async function criarStore() {
  if (!firebaseConfig) return criarLocal();
  try {
    return await criarFirebase();
  } catch (e) {
    console.error("Firebase indisponível, usando dados locais", e);
    return criarLocal();
  }
}
