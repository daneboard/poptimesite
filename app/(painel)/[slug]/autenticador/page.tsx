import { Gate } from '@/components/painel/Gate';
import { EnrollForm } from '@/components/painel/forms';
import { authClient } from '@/lib/painel/supabase';
import { requireStage } from '@/lib/painel/session';
import { confirmarAutenticador, sair } from '../actions';

export default async function Autenticador({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  await requireStage(k, 'enroll');
  const sb = await authClient(k);
  // QR novo a cada visita: descarta cadastros que ficaram pela metade
  const { data: factors } = await sb.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === 'totp' && f.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'POPTime', friendlyName: 'Celular' });
  return (
    <Gate title="Proteja sua conta" sub="O painel exige o Google Authenticator. Leva um minuto e só é feito uma vez.">
      {error || !data ? (
        <p className="err" style={{ margin: 0 }}>Não consegui gerar o QR agora. Recarregue a página.</p>
      ) : (
        <EnrollForm action={confirmarAutenticador.bind(null, k)} factorId={data.id} qr={data.totp.qr_code} secret={data.totp.secret} />
      )}
      <form action={sair.bind(null, k)}><button type="submit" className="btn soft" style={{ width: '100%' }}>Sair</button></form>
    </Gate>
  );
}
