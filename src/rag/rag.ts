import Zim from '../../modules/zim';
import { chat, getEngineState, isBatteryMode, type ChatMsg } from '../llm/engine';
import { archiveById, shortTitle } from '../zim/library';
import type { ArchiveInfo, SearchHit } from '../../modules/zim';

/**
 * Embedding'siz RAG:
 *  soru → modelden TR + EN kısa arama sorgusu → ZIM tam metin arama (TR arşivlerde TR, EN arşivlerde EN)
 *  → ilk makalelerin düz metni → paragraflar → anahtar kelime örtüşmesiyle puan → bütçeye sığan en iyi
 *  paragraflar → "sadece kaynaklara dayan" istemi → Türkçe cevap + [n] atıfları + kaynak kartları.
 */

export type Source = { n: number; title: string; archiveId: string; path: string; archive: string };
export type RagStage = 'query' | 'search' | 'read' | 'answer';

const QUERY_PROMPT =
  'Görevin: kullanıcının sorusu için ansiklopedide arama yapılacak kısa sorgular üretmek. ' +
  'SADECE şu biçimde tek satır JSON yaz, başka hiçbir şey yazma: ' +
  '{"tr":"2-4 kelimelik Türkçe sorgu","en":"2-4 word English query"}. ' +
  'Sorgu, konunun ana terimi olsun (ör. soru "yanık nasıl tedavi edilir" ise {"tr":"yanık tedavisi","en":"burn treatment"}).';

const ANSWER_PROMPT =
  'Sen bir acil durum ve günlük yaşam asistanısın. SADECE aşağıdaki kaynaklara dayanarak, TÜRKÇE, kısa ve ' +
  'uygulanabilir cevap ver. Kaynak İngilizce olsa bile cevap Türkçe olacak. Her bilginin sonuna kaynağın ' +
  'numarasını [1] gibi yaz. Kaynaklarda cevap yoksa yalnızca "Kaynaklarda bulamadım." de, tahmin yürütme. ' +
  'Tıbbi konularda doz ve teşhis konusunda dikkatli ol; ciddi durumda 112’yi aramayı hatırlat.';

const STOP = new Set(
  (
    'nasıl ne neden nedir mi mı mu mü ve veya ile için bir bu şu o da de ki en çok gibi kadar olan olarak ' +
    'yapılır yapmalıyım yapmak etmek eder edilir hangi nerede zaman sonra önce the a an of to in and or for ' +
    'is are how what why with on by from do does can should'
  ).split(' '),
);

/** Türkçe-duyarlı küçük harf + kök yaklaşığı (ilk 5 harf) ile anahtar kelimeler. */
function terms(s: string): string[] {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.slice(0, 5));
}

function parseQueries(raw: string, question: string): { tr: string; en: string } {
  const m = raw.match(/\{[\s\S]*?\}/);
  if (m) {
    try {
      const j = JSON.parse(m[0]);
      if (typeof j.tr === 'string' || typeof j.en === 'string') {
        return { tr: String(j.tr || question).slice(0, 60), en: String(j.en || '').slice(0, 60) };
      }
    } catch {}
  }
  return { tr: question.slice(0, 60), en: '' };
}

const isTurkish = (a: ArchiveInfo | undefined) => !!a && a.language.toLowerCase().startsWith('tur');

type Para = { text: string; score: number; src: number };

/** Farklı arşivlerden gelen sonuçları sırayla karıştırır (biri diğerini bastırmasın). */
function interleave(hits: SearchHit[]): SearchHit[] {
  const by = new Map<string, SearchHit[]>();
  hits.forEach((h) => by.set(h.archiveId, [...(by.get(h.archiveId) ?? []), h]));
  const lists = [...by.values()];
  const out: SearchHit[] = [];
  for (let i = 0; out.length < hits.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

export async function answerWithSources(
  question: string,
  onText: (t: string) => void,
  onStage: (s: RagStage) => void,
  history: ChatMsg[] = [],
): Promise<{ text: string; sources: Source[] }> {
  const archives = Zim.listArchives().filter((a) => a.hasFulltext);
  if (!archives.length) throw new Error('Açık arşiv yok. Ara sekmesinden arşivleri aç.');

  // 1) Sorgular
  onStage('query');
  let q = { tr: question, en: '' };
  try {
    const raw = await chat([{ role: 'user', content: question }], () => {}, {
      system: QUERY_PROMPT,
      maxTokens: 48,
      temperature: 0.1,
    });
    q = parseQueries(raw, question);
  } catch {}
  console.log('[Siginak/RAG] sorgular', JSON.stringify(q));

  // 2) Arama: TR arşivlerinde TR, diğerlerinde EN (yoksa TR)
  onStage('search');
  const hits: SearchHit[] = [];
  const trIds = archives.filter(isTurkish).map((a) => a.id);
  const otherIds = archives.filter((a) => !isTurkish(a)).map((a) => a.id);
  const t0 = Date.now();
  const tasks: Promise<SearchHit[]>[] = [];
  if (trIds.length) tasks.push(Zim.search(q.tr, 3, trIds));
  if (otherIds.length) tasks.push(Zim.search(q.en || q.tr, 3, otherIds));
  for (const r of await Promise.all(tasks.map((p) => p.catch(() => [] as SearchHit[])))) hits.push(...r);
  console.log('[Siginak/RAG] arama', hits.length, 'sonuc', Date.now() - t0, 'ms');
  if (!hits.length) {
    const msg = 'Kaynaklarda bulamadım. (Arşivlerde bu konuyla ilgili makale çıkmadı.)';
    onText(msg);
    return { text: msg, sources: [] };
  }

  // 3) Makaleleri oku, paragrafla, puanla
  onStage('read');
  const keys = new Set([...terms(question), ...terms(q.tr), ...terms(q.en)]);
  // CPU'da istem işleme yavaş: bütçe küçük
  // Pil modunda bağlam 2048 token: kaynak metni daha da kısalır
  const budget = isBatteryMode() ? 2200 : getEngineState().backend === 'CPU' ? 3000 : 5200;
  const top = interleave(hits).slice(0, 4);
  const sources: Source[] = [];
  const paras: Para[] = [];
  for (const h of top) {
    try {
      const art = await Zim.getArticleText(h.archiveId, h.path, 24000);
      const n = sources.length + 1;
      sources.push({
        n,
        title: art.title,
        archiveId: h.archiveId,
        path: art.path,
        archive: shortTitle(archiveById(h.archiveId)),
      });
      const blocks = art.text
        .split(/\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 60 && !/^## (Kaynak|Dış bağlantı|References|See also|External)/i.test(s));
      blocks.forEach((b, i) => {
        const bt = terms(b);
        let score = 0;
        for (const w of bt) if (keys.has(w)) score++;
        score += i < 2 ? 1.5 : 0; // giriş paragrafları genelde tanım içerir
        score = score / Math.sqrt(Math.max(8, bt.length) / 8);
        if (score > 0) paras.push({ text: b, score, src: n });
      });
    } catch {}
  }

  // 4) Bütçeye sığan en iyi paragraflar (her kaynaktan en az biri)
  paras.sort((a, b) => b.score - a.score);
  const chosen: Para[] = [];
  let used = 0;
  for (const s of sources) {
    const p = paras.find((x) => x.src === s.n);
    if (p && used + p.text.length < budget) {
      chosen.push(p);
      used += p.text.length;
    }
  }
  for (const p of paras) {
    if (chosen.includes(p) || used + p.text.length > budget) continue;
    chosen.push(p);
    used += p.text.length;
  }
  const usedSrc = sources.filter((s) => chosen.some((c) => c.src === s.n));
  const block = usedSrc
    .map(
      (s) =>
        `[${s.n}] ${s.title} (${s.archive})\n` +
        chosen
          .filter((c) => c.src === s.n)
          .map((c) => c.text)
          .join('\n'),
    )
    .join('\n\n');
  console.log('[Siginak/RAG] baglam', used, 'karakter,', usedSrc.length, 'kaynak');

  // 5) Cevap
  onStage('answer');
  const last = history.slice(-2).filter((m) => !m.image);
  const text = await chat(
    [...last, { role: 'user', content: `Kaynaklar:\n${block}\n\nSoru: ${question}` }],
    onText,
    { system: ANSWER_PROMPT, maxTokens: 700, temperature: 0.3 },
  );
  // Yalnızca cevapta atıf yapılan kaynakları göster (atıf yoksa kullanılanların hepsi)
  const cited = usedSrc.filter((s) => text.includes(`[${s.n}]`));
  return { text, sources: cited.length ? cited : usedSrc };
}
