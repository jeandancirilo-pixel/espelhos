// Leitor dos espelhos públicos do SIIB (Innova Brasil), como o da ONE Innovation (NEX ONE, MY ONE, Modern…).
// O link "geral" lista os empreendimentos; a página de cada um traz as unidades prontas no HTML.
// Os links vêm do secret SIIB_LINKS (um por linha, "Nome da incorporadora = link"), porque este repositório é público.

const ST = { DISPONIVEL: "disponivel", CONDICIONAL: "reservada", RESERVADO: "reservada", CONTRATO: "processo_final", CONTRATO_GERADO: "processo_final", VENDIDO: "vendida", INDISPONIVEL: "suspensa" };
const CAT = { NR: "N", NR1: "N", NR2: "N", R2V: "R", HIS: "H", HIS1: "H1", HIS2: "H2", HMP: "P" };
const MARCAS = /^(CONDOM[IÍ]NIO|NEX ONE|MY ONE|MODERN|ESSENTIAL|EDGE|ATMOS|OLIIE|MOBY LIFE|ONE)\s+/i;
const SIGLAS = new Set(["NEX", "ONE", "SP", "JK", "II", "III", "IV", "HIS", "HMP"]);

export const statusSiib = s => ST[String(s || "").toUpperCase()] || String(s || "").toLowerCase();
export const catSiib = t => CAT[String(t || "").toUpperCase()] || null;

export function titulo(s) {
  return String(s || "").toLowerCase().split(/(\s+|-)/).map(w => {
    const u = w.toUpperCase();
    if (SIGLAS.has(u)) return u === "ONE" ? "One" : u;
    if (/^(de|da|do|das|dos|e)$/.test(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join("").replace(/^Nex One/, "NEX One").replace(/^./, c => c.toUpperCase());
}

// o bairro sai do nome: "MY ONE ESTAÇÃO BROOKLIN" -> "Brooklin"; "ESSENTIAL MARIANA - HOME" -> "Mariana"
export function bairroDoNome(nome) {
  let r = String(nome || "").replace(/\s+-\s+.*$/, "");
  for (let i = 0; i < 3; i++) r = r.replace(MARCAS, "");
  r = r.replace(/^ESTA[CÇ][AÃ]O\s+/i, "").replace(/\s+\d+$/, "").trim();
  return titulo(r || nome);
}

const desescapar = t => t.replace(/\\\\"/g, '"').replace(/\\"/g, '"');

export function lerIndice(html, link) {
  const hash = new URL(link).pathname.split("/").filter(Boolean).pop();
  const out = [];
  const re = new RegExp(`href="/espelho/geral/${hash}/([a-z0-9]+)"[^>]*>\\s*<p[^>]*>([^<]+)</p>\\s*<p[^>]*>([^<]*)(?:<!-- -->)?[^<]*(?:<!-- -->)?[^<]*(?:<!-- -->)?([^<]*)</p>`, "g");
  for (const m of html.matchAll(re)) {
    const cidade = m[3].replace(/<!--\s*-->/g, "").trim();
    out.push({ id: m[1], nome: m[2].trim(), cidade: cidade || "São Paulo" });
  }
  return out;
}

export function lerUnidades(html) {
  const t = desescapar(html);
  const us = [];
  for (const m of t.matchAll(/\{"id":"[a-z0-9]+","identificacao":"[^"]*"[^{}]*\}/g)) {
    try { us.push(JSON.parse(m[0])); } catch { }
  }
  const vistos = new Set();
  return us.filter(u => !vistos.has(u.identificacao) && vistos.add(u.identificacao));
}

const tipoTxt = u => /loja/i.test(u.tipo) ? "Loja" : /studio/i.test(u.tipo) ? "Studio" : /cobertura/i.test(u.tipo) ? "Cobertura" : /garden/i.test(u.tipo) ? "Garden" : "Apto";

// a linha do projeto no formato do site (os mesmos campos que o robô da Órulo grava)
export function montarSiib(fonte, incorporadora, e, us, zonaDe) {
  const pid = `siib-${fonte}-${e.id}`;
  const cont = { disponivel: 0, reservada: 0, processo_final: 0, vendida: 0 };
  for (const u of us) { const s = statusSiib(u.status); if (s in cont) cont[s]++; }
  const livres = us.filter(u => statusSiib(u.status) === "disponivel" && u.valor);
  const barata = livres.slice().sort((a, b) => a.valor - b.valor)[0];
  const areas = livres.map(u => u.areaPrivativa).filter(Boolean);
  const cats = [...new Set(us.map(u => catSiib(u.tipologia)).filter(Boolean))].join(",");
  const bairro = bairroDoNome(e.nome), cidade = e.cidade.split("—")[0].trim() || "São Paulo";
  const p = [];
  p[0] = pid; p[1] = titulo(e.nome); p[2] = fonte; p[3] = incorporadora; p[4] = bairro; p[5] = zonaDe(bairro + " " + e.nome, cidade);
  p[6] = "obras"; p[7] = null; p[8] = cont.disponivel; p[9] = cont.reservada; p[10] = cont.processo_final; p[11] = cont.vendida; p[12] = us.length;
  p[13] = barata ? Math.round(barata.valor) : null; p[14] = null; p[15] = livres.some(u => /loja/i.test(u.tipo)) ? "L" : "";
  p[16] = areas.length ? Math.min(...areas) : null; p[17] = areas.length ? Math.max(...areas) : null;
  p[18] = null; p[19] = null; p[20] = "Espelho " + incorporadora + " (SIIB)"; p[21] = null; p[22] = null;
  p[23] = null; p[24] = null; p[25] = null; p[26] = new Date().toISOString(); p[27] = null; p[28] = cidade;
  p[29] = null; p[30] = barata && barata.areaPrivativa ? Math.round(barata.valor / barata.areaPrivativa) : null; p[31] = cats || null; p[32] = null; p[33] = null;
  p[34] = livres.slice().sort((a, b) => a.valor - b.valor).map(u => [u.identificacao, tipoTxt(u), u.areaPrivativa || null, u.andar ?? null, Math.round(u.valor)]);
  return p;
}

export function lerLinks(txt) {
  return String(txt || "").split(/\n+/).map(l => l.trim()).filter(l => l && !l.startsWith("#")).map((l, i) => {
    const m = l.match(/^(.*?)\s*=\s*(https:\/\/\S+)$/);
    const link = m ? m[2] : l, nome = m && m[1] ? m[1] : "Incorporadora " + (i + 1);
    const fonte = nome.normalize("NFD").replace(/[^\w]+/g, "").toLowerCase().slice(0, 20) || "siib" + i;
    return { nome, link, fonte };
  }).filter(x => /^https:\/\/[^/]+\/espelho\/geral\/[a-z0-9]+\/?$/i.test(x.link));
}

const ESPERA = ms => new Promise(r => setTimeout(r, ms));
async function baixar(url, f) {
  for (let i = 0; i < 3; i++) {
    try { const r = await f(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36", "Accept-Language": "pt-BR" } }); if (r.ok) return await r.text(); } catch { }
    await ESPERA(1500 * (i + 1));
  }
  throw new Error("não abriu " + url);
}

// lê todos os empreendimentos de um link; projetos sem nenhuma unidade ficam de fora
export async function lerSiib({ nome, link, fonte }, zonaDe, f = fetch) {
  const base = link.replace(/\/$/, "");
  const lista = lerIndice(await baixar(base, f), base);
  const out = [], erros = [];
  for (const e of lista) {
    try {
      const us = lerUnidades(await baixar(base + "/" + e.id, f));
      if (us.length) out.push({ p: montarSiib(fonte, nome, e, us, zonaDe), us });
    } catch (err) { erros.push(`${nome} ${e.nome}: ${err.message}`); }
    await ESPERA(300);
  }
  return { lista, out, erros };
}
