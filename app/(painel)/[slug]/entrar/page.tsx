import { redirect } from 'next/navigation';
import { Gate } from '@/components/painel/Gate';
import { LoginForm } from '@/components/painel/forms';
import { painelStage, stageHref } from '@/lib/painel/session';
import { entrar } from '../actions';

export default async function Entrar({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const s = await painelStage(k);
  if (s.stage !== 'anon') redirect(stageHref(k, s));
  const siteKey = process.env.TURNSTILE_SITE_KEY || '';
  const closed = !siteKey && process.env.NODE_ENV === 'production';
  return (
    <Gate title="Entrar" sub="Acesso da equipe do POPTime.">
      {closed ? (
        <p className="err" style={{ margin: 0 }}>Login fechado: falta configurar o Turnstile.</p>
      ) : (
        <LoginForm action={entrar.bind(null, k)} siteKey={siteKey} />
      )}
    </Gate>
  );
}
