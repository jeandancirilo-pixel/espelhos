// Materiais dos projetos a partir dos Linktrees das incorporadoras (ex.: linktr.ee/nex_one, linktr.ee/vitavendas_parcerias).
// Cada item do Linktree é um projeto e abre uma pasta pública do Google Drive (ou outro Linktree com as pastas).
// O robô lista as pastas pelo modo "embeddedfolderview" do Drive (público, sem login) e monta os materiais:
// fotos, plantas, book, tabela, vídeos e tour, no mesmo formato que os materiais da Órulo.

const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36", "Accept-Language": "pt-BR" };
const ESPERA = ms => new Promise(r => setTimeout(r, ms));
// Linktree às vezes recusa a leitura simples vinda de servidores: aí a página abre num navegador de verdade
let abrirNoNavegador = null;
export const usarNavegador = fn => { abrirNoNavegador = fn; };
async function baixarLinktree(url, f) {
  try { return await baixar(url, f); } catch (e) {
    if (!abrirNoNavegador) throw e;
    const html = await abrirNoNavegador(url);
    if (!html || !/__NEXT_DATA__/.test(html)) throw new Error("Linktree não abriu nem no navegador: " + url);
    return html;
  }
}
async function baixar(url, f) {
  for (let i = 0; i < 3; i++) {
    try { const r = await f(url, { headers: UA }); if (r.ok) return await r.text(); if (r.status === 404) break; } catch { }
    await ESPERA(1200 * (i + 1));
  }
  throw new Error("não abriu " + url);
}
const ent = s => String(s).replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export function linksDoLinktree(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  try {
    const pp = JSON.parse(m[1]).props.pageProps;
    return (pp.links || []).filter(l => l.url && l.type !== "GROUP").map(l => ({ t: String(l.title || "").trim(), u: l.url }));
  } catch { return []; }
}

export const pastaId = u => (String(u).match(/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders|embeddedfolderview\?id=)\/?([\w-]{20,})/) || [])[1] || (String(u).match(/[?&]id=([\w-]{20,})/) || [])[1] || null;
export const arquivoId = u => (String(u).match(/\/file\/d\/([\w-]{20,})/) || [])[1] || (String(u).match(/[?&]id=([\w-]{20,})/) || [])[1] || null;

export function itensDaPasta(html) {
  const out = [];
  const re = /class="flip-entry"[^>]*id="entry-([\w-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
  for (const m of html.matchAll(re)) {
    const href = ent(m[2]), t = ent(m[3]).trim();
    out.push({ id: m[1], t, pasta: /\/folders\//.test(href) });
  }
  return out;
}

const CLASSE = [
  ["planta", /planta|implanta/i], ["tabela", /tabela|pre[cç]o|espelho/i], ["book", /book|memorial|apresenta|folder|e-?book|descritivo/i],
  ["video", /v[ií]deo|filme|time ?lapse|reels?/i], ["tour", /tour|360/i], ["foto", /imag|foto|perspect|render|decorad|vistas?|galeria|fachada/i],
];
const classe = t => (CLASSE.find(([, re]) => re.test(t)) || [null])[0];
const ehImagem = t => /\.(jpe?g|png|webp)$/i.test(t);
const ehPdf = t => /\.pdf$/i.test(t);
const ehVideo = t => /\.(mp4|mov|m4v)$/i.test(t);
const semExt = t => t.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
const imgUrl = id => `https://lh3.googleusercontent.com/d/${id}=w1600`;
const verUrl = id => `https://drive.google.com/file/d/${id}/view`;
const pastaUrl = id => `https://drive.google.com/drive/folders/${id}`;

// percorre a pasta (até 3 níveis) e separa os arquivos por tipo; a classe vem do nome da pasta ou do arquivo
export async function materiaisDaPasta(id, f, lim = { req: 0 }, nivel = 0, herdada = null, out = null) {
  out = out || { plantas: [], fotos: [], videos: [], tour: null, arquivos: [], pasta: pastaUrl(id) };
  if (nivel > 2 || lim.req > 60) return out;
  lim.req++;
  let itens;
  try { itens = itensDaPasta(await baixar(`https://drive.google.com/embeddedfolderview?id=${id}`, f)); } catch { return out; }
  for (const it of itens) {
    const c = classe(it.t) || herdada;
    if (it.pasta) {
      if (c === "video") { out.videos.push({ t: semExt(it.t), u: pastaUrl(it.id) }); continue; }
      if (c === "tour") { out.tour = out.tour || pastaUrl(it.id); continue; }
      await ESPERA(150);
      await materiaisDaPasta(it.id, f, lim, nivel + 1, c, out);
      continue;
    }
    if (ehImagem(it.t)) {
      if (c === "planta") { if (out.plantas.length < 30) out.plantas.push({ t: semExt(it.t), u: imgUrl(it.id) }); }
      else if (out.fotos.length < 30) out.fotos.push(imgUrl(it.id));
    } else if (ehPdf(it.t)) {
      const tipo = classe(it.t) === "tabela" || c === "tabela" ? "tabela" : classe(it.t) === "book" || c === "book" ? "book" : c === "planta" ? "planta" : "material";
      if (out.arquivos.length < 12) out.arquivos.push({ t: semExt(it.t), u: verUrl(it.id), d: verUrl(it.id), tipo });
    } else if (ehVideo(it.t)) {
      if (out.videos.length < 6) out.videos.push({ t: semExt(it.t), u: verUrl(it.id) });
    }
  }
  return out;
}

// as fontes de um projeto: pastas do Drive direto, ou um Linktree do projeto com as pastas
async function materiaisDoItem(item, f) {
  const lim = { req: 0 };
  const id = pastaId(item.u);
  if (id) return materiaisDaPasta(id, f, lim);
  if (/linktr\.ee\//i.test(item.u)) {
    const sub = linksDoLinktree(await baixarLinktree(item.u, f));
    const out = { plantas: [], fotos: [], videos: [], tour: null, arquivos: [], pasta: item.u };
    for (const l of sub) {
      const c = classe(l.t), pid = pastaId(l.u), fid = arquivoId(l.u);
      if (c === "video" && !pid) { out.videos.push({ t: l.t, u: l.u }); continue; }
      if (c === "tour") { out.tour = out.tour || l.u; continue; }
      if (pid) { await ESPERA(150); await materiaisDaPasta(pid, f, lim, 1, c, out); continue; }
      if (fid || /\.pdf(\?|$)/i.test(l.u)) out.arquivos.push({ t: l.t, u: l.u, d: l.u, tipo: c === "tabela" ? "tabela" : c === "book" ? "book" : "material" });
    }
    return out;
  }
  return null;
}

// nomes para casar o item do Linktree com o projeto do espelho
export const chave = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/\b(residencial|condominio|the|by|loja|lojas|offices)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const marca = s => (chave(s).match(/^(nex one|my one|nex|very|modern|essential|edge|atmos|nurban|moby|urby|open)/) || [""])[0];
export function parecido(a, b) {
  const x = new Set(chave(a).split(" ").filter(w => w.length > 1)), y = new Set(chave(b).split(" ").filter(w => w.length > 1));
  if (!x.size || !y.size) return 0;
  let c = 0; for (const w of x) if (y.has(w)) c++;
  return c / Math.min(x.size, y.size) * (c / Math.max(x.size, y.size)) ** 0.25;
}
export function casar(nome, projetos) {
  let melhor = null, nota = 0;
  const mn = marca(nome);
  for (const p of projetos) {
    let n = parecido(nome, p[1]);
    if (mn && marca(p[1]) === mn) n += 0.15; else if (mn && marca(p[1])) n -= 0.3;
    if (n > nota) { nota = n; melhor = p; }
  }
  return nota >= 0.75 ? melhor : null;
}

const PULAR = /cadastr|ficha|whats|wa\.me|institucional|parcerias|tabel[aã]o|tabelas vigentes|^a vita|lojas? vita|instagram|site|corporate/i;

// lê os Linktrees e devolve { porProjeto: {pid: mat}, soltos: [{ n, inc, mat }] }
export async function lerLinktrees(fontes, projetos, f = fetch) {
  const porProjeto = {}, soltos = [], erros = [], log = [];
  for (const { incorporadora, url } of fontes) {
    let itens = [];
    try { itens = linksDoLinktree(await baixarLinktree(url, f)); } catch (e) { erros.push(`${incorporadora} (Linktree): ${e.message}`); log.push(`${incorporadora}: Linktree não abriu (${e.message})`); continue; }
    log.push(`${incorporadora}: ${itens.length} itens no Linktree`);
    for (const it of itens) {
      if (PULAR.test(it.t) || !(pastaId(it.u) || /linktr\.ee\//i.test(it.u))) { log.push(`  pulado: ${it.t}`); continue; }
      try {
        const mat = await materiaisDoItem(it, f);
        if (!mat || (!mat.fotos.length && !mat.plantas.length && !mat.arquivos.length && !mat.videos.length)) { log.push(`  vazio: ${it.t}`); continue; }
        const p = casar(it.t, projetos);
        log.push(`  ${p ? "ok" : "sem espelho"}: ${it.t}${p ? " → " + p[1] : ""} (${mat.fotos.length} fotos, ${mat.plantas.length} plantas, ${mat.arquivos.length} arquivos)`);
        if (p) porProjeto[p[0]] = mat; else soltos.push({ n: it.t.replace(/\s*\|\s*/g, " | ").trim(), inc: incorporadora, mat });
      } catch (e) { erros.push(`${incorporadora} ${it.t}: ${e.message}`); log.push(`  erro: ${it.t}: ${e.message}`); }
      await ESPERA(200);
    }
  }
  return { porProjeto, soltos, erros, log };
}

// junta os materiais da Órulo (se houver) com os do Linktree
export function juntar(a, b) {
  if (!a) return b; if (!b) return a;
  return {
    plantas: (a.plantas || []).length ? a.plantas : b.plantas, fotos: [...(a.fotos || []), ...(b.fotos || [])].slice(0, 30),
    videos: [...(a.videos || []), ...(b.videos || [])].slice(0, 8), tour: a.tour || b.tour,
    arquivos: [...(a.arquivos || []), ...(b.arquivos || [])].slice(0, 16), pasta: b.pasta || a.pasta,
  };
}
