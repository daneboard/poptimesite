'use client';
import type { QuizCard } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';
import { setQuiz, useStore, type QuizState } from '@/lib/client/store';
import { useFeed } from '@/components/app/context';
import { track } from '@/lib/client/analytics';
import { toneStyle } from './tone';

const START: QuizState = { qi: 0, qSel: null, qScore: 0, qDone: false };

/** POP Quiz: 5 perguntas, resposta na hora, placar e compartilhamento. */
export function QuizCardView({ it }: { it: QuizCard }) {
  const key = it.id + ':quiz';
  const s = useStore((st) => st.quiz[key]) || START;
  const { share } = useFeed();
  const total = it.questions.length;
  const q = it.questions[Math.min(s.qi, total - 1)];
  const set = (p: Partial<QuizState>) => setQuiz(key, { ...s, ...p });

  return (
    <article className="card" style={toneStyle(it.tone)}>
      {!s.qDone ? (
        <>
          <MediaBox media={q.media} className="fade" style={{ height: 170 }} />
          <div style={{ flex: 1, padding: '4px 18px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="kick" style={{ opacity: 0.7 }}>{it.kicker} · {s.qi + 1}/{total}</span>
            <h2 className="H" style={{ fontSize: 30 }}>{q.q}</h2>
            <div style={{ flex: 1 }} />
            {q.o.map((o, i) => {
              let bg = 'var(--soft)', fg = 'var(--fg)', tag = '';
              if (s.qSel !== null) {
                if (i === q.c) { bg = 'var(--fg)'; fg = 'var(--tone)'; tag = 'certa ✓'; }
                else if (i === s.qSel) { bg = 'rgba(127,127,127,.35)'; tag = 'sua resposta'; }
              }
              return (
                <button
                  key={i} type="button" className="opt"
                  onClick={() => { if (s.qSel !== null) return; set({ qSel: i, qScore: s.qScore + (i === q.c ? 1 : 0) }); }}
                  style={{ background: bg, color: fg, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span>{o}</span><span style={{ fontSize: 12, fontWeight: 700 }}>{tag}</span>
                </button>
              );
            })}
            {s.qSel !== null && (
              <button
                type="button" className="btn pop" style={{ background: 'var(--fg)', color: 'var(--tone)' }}
                onClick={() => {
                  if (s.qi >= total - 1) { set({ qDone: true }); track('quiz_complete', { score: s.qScore }); }
                  else set({ qi: s.qi + 1, qSel: null });
                }}
              >{s.qi >= total - 1 ? 'Ver resultado' : 'Próxima pergunta'}</button>
            )}
          </div>
        </>
      ) : (
        <>
          <MediaBox media={it.resultMedia} className="fade" style={{ height: 240 }} />
          <div style={{ flex: 1, padding: '4px 18px 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="kick" style={{ opacity: 0.7 }}>Seu resultado de hoje</span>
            <div className="H pop" style={{ fontSize: 130 }}>{s.qScore}/{total}</div>
            <div className="H6" style={{ fontSize: 28 }}>{it.verdicts[Math.min(s.qScore, it.verdicts.length - 1)]}</div>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => share('/' + it.slug, `Fiz ${s.qScore}/${total} no POP Quiz do POPTime. Duvido você!`)} className="btn" style={{ flex: 1, background: 'var(--fg)', color: 'var(--tone)' }}>Compartilhar</button>
              <button type="button" onClick={() => setQuiz(key, START)} className="btn" style={{ flex: 1, background: 'var(--soft)' }}>De novo</button>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
