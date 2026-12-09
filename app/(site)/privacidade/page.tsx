import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacidade',
  description: 'Como o POPTime trata seus dados (LGPD): sem cadastro, votos anônimos, medição só com consentimento.',
  alternates: { canonical: '/privacidade' },
};
export const revalidate = false;

const P = ({ children }: { children: React.ReactNode }) => <p className="p" style={{ fontSize: 15 }}>{children}</p>;
const H = ({ children }: { children: React.ReactNode }) => <h2 className="H" style={{ fontSize: 30, marginTop: 8 }}>{children}</h2>;

/** Política de privacidade no mesmo sistema visual do app (ver DESIGN.md §Páginas sem protótipo). */
export default function Privacidade() {
  return (
    <main className="pt stage" style={{ backgroundColor: '#1d1b20', overflowY: 'auto' }}>
      <div className="glow" aria-hidden="true" style={{ backgroundColor: '#24212A', position: 'fixed' }} />
      <article style={{ position: 'relative', maxWidth: 640, margin: '0 auto', padding: '20px 20px 80px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <header style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Link href="/" aria-label="POPTime, voltar ao início" style={{ display: 'flex' }}>
            <img src="/logo-poptime-branco.png" alt="poptime" width={95} height={26} style={{ height: 26, width: 'auto' }} />
          </Link>
        </header>
        <span className="kick" style={{ opacity: 0.75 }}>LGPD · atualizado em [data]</span>
        <h1 className="H" style={{ fontSize: 50 }}>Sem cadastro, sem rastro</h1>
        <P>O POPTime não pede cadastro para ler, votar ou jogar. Esta página explica, em linguagem direta, quais dados existem e para quê. Controlador: [razão social], CNPJ [número]. Encarregado (DPO): [nome], [e-mail de contato].</P>
        <H>O que fica no seu aparelho</H>
        <P>Seus votos, reações, nota de álbum, progresso do quiz e sua escolha de privacidade ficam guardados só no seu navegador (armazenamento local). Você pode apagar tudo limpando os dados do site.</P>
        <H>Votos anônimos</H>
        <P>Para contar 1 voto por aparelho, criamos um identificador aleatório num cookie essencial (pt_d). No servidor guardamos apenas uma versão cifrada dele, sem ligação com nome, e-mail ou conta. O endereço IP é usado só para frear abusos, cifrado com uma chave que muda todos os dias.</P>
        <H>Medição e anúncios</H>
        <P>Google Analytics e anúncios personalizados só funcionam se você tocar em “Aceitar tudo”. Com “Só essenciais”, nada disso é carregado. A contagem de leituras de cada conteúdo (sem cookies e sem dados pessoais) serve para montar a lista de populares.</P>
        <H>Seus direitos</H>
        <P>Você pode pedir acesso, correção ou eliminação de dados, e revogar o consentimento a qualquer momento, pelo e-mail [contato]. Para revogar agora, limpe os dados do site no navegador: o aviso de privacidade volta a aparecer.</P>
        <Link href="/" className="btn" style={{ background: '#FFFFFF', color: '#121014', alignSelf: 'flex-start', marginTop: 12 }}>Voltar ao POPTime</Link>
      </article>
    </main>
  );
}
