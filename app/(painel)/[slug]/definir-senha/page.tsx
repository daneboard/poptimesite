import { Gate } from '@/components/painel/Gate';
import { PasswordForm } from '@/components/painel/forms';
import { definirSenha } from '../actions';

/** Destino do link do convite (e-mail padrão do Supabase: sessão no #fragmento; template próprio: ?token_hash=…). */
export default async function DefinirSenha({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { slug: k } = await params;
  const { token_hash = '' } = await searchParams;
  return (
    <Gate title="Crie sua senha" sub="Bem-vindo ao painel do POPTime. Depois da senha, você cadastra o Google Authenticator.">
      <PasswordForm action={definirSenha.bind(null, k)} token={token_hash} />
    </Gate>
  );
}
