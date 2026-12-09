import { criarStore } from "./store.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const NOMES_CAT = { entrada: "Entrada", pix: "Pix", fatura: "Fatura cartão", conta: "Conta do mês", gasto: "Gasto" };
const brl = (n) => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD no fuso local
const dataBR = (d) => (d ? d.split("-").reverse().slice(0, 2).join("/") : "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function lerValor(txt) {
  if (txt == null) return null;
  let s = String(txt).trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function resumir(lancs) {
  const r = { entradas: 0, recebido: 0, pago: 0, pendente: 0, porCat: {} };
  for (const l of lancs) {
    const v = l.valor || 0;
    if (l.categoria === "entrada") {
      r.entradas += v;
      if (l.pago) r.recebido += v;
    } else {
      if (l.pago) r.pago += v; else r.pendente += v;
      r.porCat[l.categoria] = (r.porCat[l.categoria] || 0) + v;
    }
  }
  r.saldo = r.recebido - r.pago;
  r.previsto = r.entradas - r.pago - r.pendente;
  return r;
}

const estado = { mes: hoje().slice(0, 7), itens: [], filtro: "todos", editando: null, store: null };

function lancsDoMes() {
  return estado.itens
    .filter((i) => i.tipo === "lanc" && (i.data || "").startsWith(estado.mes))
    .sort((a, b) => (a.data || "").localeCompare(b.data || "") || (a.criadoEm || 0) - (b.criadoEm || 0));
}

function mudarTela(nome) {
  $$(".tela").forEach((t) => (t.hidden = t.id !== "tela-" + nome));
  $$("#abas button").forEach((b) => b.classList.toggle("ativo", b.dataset.tela === nome));
  window.scrollTo(0, 0);
}

function render() {
  const [a, m] = estado.mes.split("-").map(Number);
  const nomeMes = new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  $("#mesTitulo").textContent = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
  const lancs = lancsDoMes();
  const r = resumir(lancs);

  $("#rEntradas").textContent = brl(r.entradas);
  $("#rPago").textContent = brl(r.pago);
  $("#rPendente").textContent = brl(r.pendente);
  $("#rSaldo").textContent = brl(r.saldo);
  $("#rSaldo").classList.toggle("negativo", r.saldo < 0);
  $("#rPrevisto").textContent = brl(r.previsto);
  $("#rPrevisto").classList.toggle("negativo", r.previsto < 0);

  const cats = Object.entries(r.porCat).sort((x, y) => y[1] - x[1]);
  $("#porCategoria").innerHTML = cats.length
    ? cats.map(([c, v]) => `<div class="linha-cat"><span>${NOMES_CAT[c] || c}</span><strong>${brl(v)}</strong></div>`).join("")
    : `<p class="vazio">Nenhuma saída lançada neste mês.</p>`;

  const pend = lancs.filter((l) => l.categoria !== "entrada" && !l.pago);
  $("#proximos").innerHTML = pend.length
    ? pend.map((l) => `<div class="linha-venc"><span>${dataBR(l.data)} · ${esc(l.descricao)}</span><strong>${l.valor == null ? "sem valor" : brl(l.valor)}</strong></div>`).join("")
    : `<p class="vazio">Nada pendente. 🎉</p>`;

  const f = estado.filtro;
  const visiveis = lancs.filter((l) => f === "todos" || (f === "pendente" ? !l.pago : l.categoria === f));
  $("#lista").innerHTML = visiveis.length
    ? visiveis.map((l) => `
      <li data-id="${l.id}">
        <div class="info">
          <div class="desc">${esc(l.descricao)}</div>
          <div class="meta">${dataBR(l.data)} · ${NOMES_CAT[l.categoria] || ""}${l.forma ? " · " + esc(l.forma) : ""}${l.obs ? " · " + esc(l.obs) : ""}</div>
        </div>
        <div class="valor ${l.categoria === "entrada" ? "entrada" : ""}">${l.valor == null ? "—" : brl(l.valor)}</div>
        <button class="selo ${l.pago ? "pago" : "pendente"}" data-alternar="${l.id}">${l.pago ? (l.categoria === "entrada" ? "recebido" : "pago") : "pendente"}</button>
      </li>`).join("")
    : `<li><p class="vazio">Nenhum lançamento aqui.</p></li>`;

  const lembretes = estado.itens.filter((i) => i.tipo === "lembrete").sort((a, b) => (a.feito - b.feito) || (a.criadoEm - b.criadoEm));
  $("#listaLembretes").innerHTML = lembretes.length
    ? lembretes.map((l) => `
      <li class="${l.feito ? "feito" : ""}">
        <input type="checkbox" data-lembrete="${l.id}" ${l.feito ? "checked" : ""} aria-label="Concluído">
        <div class="info"><div class="desc">${esc(l.texto)}</div></div>
        <button class="selo pendente" data-apagar="${l.id}" aria-label="Apagar">✕</button>
      </li>`).join("")
    : `<li><p class="vazio">Sem lembretes.</p></li>`;

  const todos = estado.itens.filter((i) => i.tipo === "lanc");
  $("#sugestoes").innerHTML = [...new Set(todos.map((l) => l.descricao))].map((d) => `<option value="${esc(d)}">`).join("");
  $("#formas").innerHTML = [...new Set(todos.map((l) => l.forma).filter(Boolean))].map((d) => `<option value="${esc(d)}">`).join("");
}

function abrirForm(item) {
  const f = $("#formLanc");
  f.reset();
  estado.editando = item ? item.id : null;
  $("#tituloForm").textContent = item ? "Editar lançamento" : "Novo lançamento";
  $("#btnExcluir").hidden = !item;
  const dataPadrao = hoje().startsWith(estado.mes) ? hoje() : estado.mes + "-01";
  f.categoria.value = item?.categoria || "pix";
  f.descricao.value = item?.descricao || "";
  f.valor.value = item?.valor != null ? String(item.valor).replace(".", ",") : "";
  f.data.value = item?.data || dataPadrao;
  f.forma.value = item?.forma || "";
  f.pago.checked = item ? !!item.pago : true;
  f.obs.value = item?.obs || "";
  mudarTela("novo");
}

function ligarEventos() {
  $$("#abas button").forEach((b) => b.addEventListener("click", () => (b.dataset.tela === "novo" ? abrirForm(null) : mudarTela(b.dataset.tela))));
  const mover = (d) => {
    const [a, m] = estado.mes.split("-").map(Number);
    const n = new Date(a, m - 1 + d, 1);
    estado.mes = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
    render();
  };
  $("#mesAnterior").onclick = () => mover(-1);
  $("#mesProximo").onclick = () => mover(1);

  $("#filtros").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    estado.filtro = b.dataset.filtro;
    $$("#filtros button").forEach((x) => x.classList.toggle("ativo", x === b));
    render();
  });

  $("#lista").addEventListener("click", (e) => {
    const alt = e.target.closest("[data-alternar]");
    if (alt) {
      const it = estado.itens.find((i) => i.id === alt.dataset.alternar);
      if (it) estado.store.atualizar(it.id, { pago: !it.pago });
      return;
    }
    const li = e.target.closest("li[data-id]");
    if (li) abrirForm(estado.itens.find((i) => i.id === li.dataset.id));
  });

  $("#formLanc").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const dados = {
      tipo: "lanc",
      categoria: f.categoria.value,
      descricao: f.descricao.value.trim(),
      valor: lerValor(f.valor.value),
      data: f.data.value,
      forma: f.forma.value.trim(),
      pago: f.pago.checked,
      obs: f.obs.value.trim(),
    };
    if (estado.editando) estado.store.atualizar(estado.editando, dados);
    else estado.store.adicionar(dados);
    estado.mes = dados.data.slice(0, 7);
    estado.editando = null;
    mudarTela("lista");
  });
  $("#btnCancelar").onclick = () => mudarTela("lista");
  $("#btnExcluir").onclick = () => {
    if (estado.editando) estado.store.remover(estado.editando);
    estado.editando = null;
    mudarTela("lista");
  };

  $("#formLembrete").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = e.target.texto.value.trim();
    if (t) estado.store.adicionar({ tipo: "lembrete", texto: t, feito: false });
    e.target.reset();
  });
  $("#listaLembretes").addEventListener("click", (e) => {
    const c = e.target.closest("[data-lembrete]");
    if (c) estado.store.atualizar(c.dataset.lembrete, { feito: c.checked });
    const ap = e.target.closest("[data-apagar]");
    if (ap) estado.store.remover(ap.dataset.apagar);
  });

  $("#btnExportar").onclick = () => {
    const blob = new Blob([JSON.stringify(estado.itens, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `financas-carla-${hoje()}.json`;
    a.click();
  };
  $("#btnSair").onclick = () => estado.store.sair();

  const rede = () => ($("#statusRede").hidden = navigator.onLine);
  addEventListener("online", rede); addEventListener("offline", rede); rede();

  $("#formLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#erroLogin").textContent = "";
    try { await estado.store.entrar(e.target.email.value, e.target.senha.value); }
    catch { $("#erroLogin").textContent = "E-mail ou senha incorretos (ou sem internet no primeiro acesso)."; }
  });
}

async function iniciar() {
  ligarEventos();
  estado.store = await criarStore();
  $("#modoDados").textContent = estado.store.modo === "firebase"
    ? "Dados sincronizados com o Firebase (funciona offline)."
    : "Dados salvos só neste aparelho. Configure o Firebase para sincronizar.";
  $("#btnSair").hidden = !estado.store.precisaLogin;
  estado.store.observar((itens) => { estado.itens = itens; render(); });
  await estado.store.iniciar((user) => {
    const logado = !!user;
    $("#telaLogin").hidden = logado;
    $("#app").hidden = !logado;
    $("#abas").hidden = !logado;
    if (logado) { mudarTela("resumo"); render(); }
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

if (typeof document !== "undefined" && document.getElementById("app")) iniciar();
