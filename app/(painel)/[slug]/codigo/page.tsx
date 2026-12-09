import { Gate } from '@/components/painel/Gate';
import { CodeForm } from '@/components/painel/forms';
import { requireStage } from '@/lib/painel/session';
import { sair, verificarCodigo } from '../actions';

export default async function Codigo({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const s = await requireStage(k, 'challenge');
  return (
    <Gate title="Código do app" sub={`Abra o Google Authenticator e digite o código do POPTime (${s.email}).`}>
      <CodeForm action={verificarCodigo.bind(null, k)} />
      <form action={sair.bind(null, k)}><button type="submit" className="btn soft" style={{ width: '100%' }}>Usar outra conta</button></form>
    </Gate>
  );
}
