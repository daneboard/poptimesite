# POPTime: runbook de operação

O que fazer no dia a dia e quando algo dá errado. Nada aqui tem senha ou chave: os segredos
ficam no Worker (`wrangler secret`), no GitHub (Settings → Secrets) e no `.env.local` de quem desenvolve.

## Mapa

| Peça | Onde | Para quê |
|---|---|---|
| Site + painel | Cloudflare Worker `poptime` (`poptime.ayrtondanielcontato.workers.dev`) | Next.js via OpenNext |
| Banco + login | Supabase `poptimesite-sp` (São Paulo) | conteúdos, votos, equipe (senha + TOTP) |
| Mídia | R2 `poptime-media`, servida em `/m/…` | fotos, GIF, vídeo, áudio |
| Cache do site | R2 `poptime-cache` + D1 `poptime-tags` | páginas e dados em cache, invalidados por tag |
| Backups | R2 `poptime-backups` (`db/AAAA-MM-DD.json.gz`, 30 dias) | cópia noturna do banco |
| Deploy | GitHub Actions `.github/workflows/deploy.yml` | todo merge na `main` publica |
| Medição | GA4 `G-FB93CKMW73` | só depois de "Aceitar tudo" |

Segredos do Worker (só os nomes): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`,
`ADMIN_PATH`, `CRON_SECRET`, `DEVICE_HMAC_SECRET`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`.
No GitHub: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

## Tarefas agendadas (cron do Worker)

| Quando | O quê |
|---|---|
| a cada minuto | publica os agendados que venceram e atualiza o feed |
| a cada 10 min | alertas de pico de votos; recalcula "Populares agora" e atualiza o site se o top 5 mudou |
| 04:17 UTC | mantém o Supabase acordado e faz o backup do banco no R2 |

Ver se rodaram: Cloudflare → Workers → `poptime` → Observability (filtre por `cron`), ou
`npx wrangler tail poptime` ao vivo. O backup escreve `backup db/AAAA-MM-DD.json.gz <bytes> {contagens}` no log.

## Deploy e volta atrás

- **Publicar:** merge na `main`. O Actions roda typecheck, testes e `npm run deploy` (~3 min).
- **Voltar uma versão:** Cloudflare → Workers → `poptime` → Deployments → versão anterior → *Rollback*
  (ou `npx wrangler rollback`). O banco não volta junto: migrações novas continuam aplicadas.
- **Migração de banco:** arquivo novo em `supabase/migrations/` e aplicar no Supabase (SQL Editor ou
  `apply_migration`) **antes** do merge que depende dela.

## Problemas comuns

**Site fora do ar ou erro 500**
1. Cloudflare → Workers → `poptime` → Observability: veja o erro.
2. Se começou depois de um deploy, faça rollback (acima).
3. Supabase com problema (status.supabase.com) ou pausado: o projeto free pausa sem uso; o cron
   diário evita isso. Para despausar: painel do Supabase → *Restore project*.

**Post publicado não aparece / alteração não chega ao site**
- Republique pelo Studio (revalida o feed e a página do post).
- Agendado atrasado: o cron de minuto publica; veja no log se `publish_due` deu erro.

**Ataque ou fraude em votação**
- Painel → Comunidade: os alertas de pico aparecem sozinhos; "Anular votos" apaga a janela suspeita.
- Já existe limite por IP (20 votos/min). Encerrar a votação: Painel → Enquetes e votos.

**Ninguém consegue entrar no painel**
- Endereço errado dá 404 igual ao do site: confira a URL secreta.
- Muitas tentativas: limite de 5 por minuto por IP; espere um minuto.
- Turnstile recusando: confira `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET` no Worker.
- Alguém perdeu o celular do autenticador: Supabase → Authentication → Users → a pessoa →
  apague o fator MFA; no próximo login ela cadastra de novo.

**Fotos/vídeos não carregam**
- `/m/…` 404 em tudo: binding `MEDIA` do Worker (wrangler.jsonc) ou bucket `poptime-media`.

**Chave vazou**
1. Gere outra no lugar de origem (Supabase → Project Settings → API Keys; Turnstile no painel da Cloudflare).
2. `npx wrangler secret put NOME` com o valor novo (e no `.env.local` de quem usa).
3. `CRON_SECRET`/`DEVICE_HMAC_SECRET`: gere com `openssl rand -hex 32` e troque. Trocar
   `DEVICE_HMAC_SECRET` faz todo leitor poder votar de novo uma vez.

## Restaurar o banco

Backups diários de 30 dias em `poptime-backups/db/`. Ficam de fora os votos brutos (as contagens
ficam em `poll_counts`) e as senhas (quem voltar entra por convite ou "esqueci a senha").

```bash
npx wrangler r2 object get poptime-backups/db/2026-12-10.json.gz --remote --file backup.json.gz
npm run backup:restore -- backup.json.gz > restore.sql          # projeto já existente
npm run backup:restore -- backup.json.gz --auth > restore.sql   # projeto novo: recria as contas da equipe
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f restore.sql
```

- O banco de destino precisa de todas as migrações de `supabase/migrations/` aplicadas antes.
- A carga substitui o conteúdo das tabelas do backup, tudo numa transação: se algo falhar, nada muda.
  `--merge` só acrescenta o que falta.
- `DATABASE_URL`: Supabase → Connect → connection string (com a senha do banco).
- Depois: republique um post qualquer no Studio para limpar o cache do site.
- Testado em 09/12/2026: backup real restaurado num Postgres 16 limpo com as migrações, com as
  mesmas contagens do banco de produção.

## Quando o domínio .com.br chegar

1. Adicionar a zona na Cloudflare e apontar o domínio para o Worker (Custom Domain).
2. `NEXT_PUBLIC_SITE_URL` (deploy.yml e wrangler.jsonc) para o domínio novo.
3. Religar a purga de CDN por tag em `open-next.config.ts` (comentário no arquivo).
4. **Search Console** (manual): verificar a propriedade por DNS e enviar `https://<domínio>/sitemap.xml`.
5. Opcional: Zaraz no lugar do gtag (as chamadas `track()` não mudam), Cloudflare Access no painel,
   `media.<domínio>` para o R2 (e incluir na CSP em `next.config.ts`).
