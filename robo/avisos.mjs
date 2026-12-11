// Avisos no celular pelo ntfy.sh (gratuito, sem cadastro).
// Cada projeto tem o seu canal; o resumo das 8h tem um canal só. Os nomes dos canais
// saem de um segredo (NTFY_SEGREDO, ou os próprios SERIAIS) e só vão dentro do arquivo cifrado:
// quem não tem serial não sabe em que canal ouvir.
import { createHash } from "node:crypto";

const ST = { vendida: "vendida", reservada: "reservada", disponivel: "liberada", processo_final: "em processo" };
const pl = (n, s, p) => n + " " + (n === 1 ? s : p);
const brlc = v => v == null ? "" : v >= 1e6 ? "R$ " + (v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi" : "R$ " + Math.round(v / 1e3) + " mil";

export function canais(segredo, pids) {
  const h = s => createHash("sha256").update("ntfy-espelhos:" + segredo + ":" + s).digest("hex").slice(0, 20);
  const p = {};
  for (const pid of pids) p[pid] = "espj-" + h(pid);
  return { resumo: "espj-" + h("resumo-8h"), p };
}

// Uma mensagem por projeto que mexeu nesta rodada: "2 vendidas, 1 liberada · 312, 405"
export function mensagensDaRodada(novos, projetos, topicos) {
  const por = {};
  for (const x of novos) { if (x[3] === "novo" || !ST[x[3]]) continue; (por[x[0]] = por[x[0]] || []).push(x); }
  const out = [];
  for (const pid of Object.keys(por)) {
    const p = projetos.find(q => q[0] === pid); const t = topicos.p[pid];
    if (!p || !t) continue;
    const ms = por[pid], cont = {};
    for (const x of ms) cont[x[3]] = (cont[x[3]] || 0) + 1;
    const partes = Object.keys(cont).map(s => cont[s] + " " + ST[s] + (cont[s] > 1 && s !== "processo_final" ? "s" : ""));
    const unid = ms.slice(0, 6).map(x => x[1] + (x[5] ? " (" + brlc(x[5]) + ")" : "")).join(", ") + (ms.length > 6 ? "…" : "");
    out.push({ topic: t, title: p[1] + ": " + partes.join(", "), message: "Unidades " + unid + "\n" + p[4] + " · livres agora: " + p[8], tags: cont.vendida ? ["moneybag"] : cont.disponivel ? ["house"] : ["bookmark"] });
  }
  return out;
}

// O resumo de ontem, para o canal das 8h
export function resumoDeOntem(movs, projetos, topico, agoraMs = Date.now()) {
  const fuso = -3 * 3600e3;
  const hojeSP = Math.floor((agoraMs + fuso) / 864e5) * 864e5 - fuso;
  const ini = (hojeSP - 864e5) / 1000, fim = hojeSP / 1000;
  const ontem = movs.filter(x => x[4] >= ini && x[4] < fim);
  const c = s => ontem.filter(x => x[3] === s);
  const vd = c("vendida"), vg = vd.reduce((a, x) => a + (x[5] || 0), 0);
  const nome = pid => (projetos.find(p => p[0] === pid) || [])[1] || pid;
  const top = {}; vd.forEach(x => top[x[0]] = (top[x[0]] || 0) + 1);
  const rk = Object.keys(top).sort((a, b) => top[b] - top[a]).slice(0, 5).map((pid, i) => `${i + 1}. ${nome(pid)}: ${top[pid]}`);
  const livres = projetos.reduce((a, p) => a + (p[8] || 0), 0);
  const data = new Date(ini * 1000 - fuso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return {
    topic: topico, title: "Espelhos de ontem: " + pl(vd.length, "venda", "vendas") + (vg ? " · " + brlc(vg) : ""), tags: ["bar_chart"],
    message: `${data}\n${pl(vd.length, "venda", "vendas")}, ${pl(c("reservada").length, "reserva", "reservas")}, ${pl(c("disponivel").length, "liberada", "liberadas")}\n` + (rk.length ? "Quem mais vendeu:\n" + rk.join("\n") + "\n" : "") + `${livres.toLocaleString("pt-BR")} unidades livres em ${projetos.filter(p => p[8] > 0).length} projetos`,
  };
}

export const ehHoraDoResumo = (agoraMs = Date.now()) =>
  parseInt(new Date(agoraMs).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }), 10) === 8;

export async function publicar(msgs, f = fetch) {
  let ok = 0;
  for (const m of msgs) {
    try { const r = await f("https://ntfy.sh/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) }); if (r.ok) ok++; } catch { }
  }
  return ok;
}
