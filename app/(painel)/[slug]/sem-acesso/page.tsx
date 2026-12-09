import { Gate } from '@/components/painel/Gate';
import { requireStage } from '@/lib/painel/session';
import { sair } from '../actions';

export default async function SemAcesso({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const s = await requireStage(k, 'no-role');
  return (
    <Gate title="Sem acesso" sub={`A conta ${s.email} entrou, mas ainda não faz parte da equipe. Peça a um admin para liberar.`}>
      <form action={sair.bind(null, k)}><button type="submit" className="btn ink" style={{ width: '100%' }}>Sair</button></form>
    </Gate>
  );
}
