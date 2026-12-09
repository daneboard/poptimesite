# POPTime

Feed vertical de cultura pop. Next.js 16 (App Router) rodando em Cloudflare Workers via OpenNext,
Supabase (Postgres + Auth com TOTP) e mídias no R2.

- **Plano completo:** [`PLANO-IMPLEMENTACAO.md`](PLANO-IMPLEMENTACAO.md)
- **Design system (leia antes de qualquer tela):** [`DESIGN.md`](DESIGN.md)
- **Operação, incidentes e restauração de backup:** [`docs/RUNBOOK.md`](docs/RUNBOOK.md)
- **Fonte da verdade do visual:** `poptime-handoff/design/app-mobile.dc.html`

## Rodar

```bash
npm install
cp .dev.vars.example .dev.vars   # sem SUPABASE_* o app usa os dados de exemplo do protótipo
npm run dev
```

## Verificações

| Comando | O que faz |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm test` | testes unitários (cor, enquete, busca, cadência de anúncios) |
| `npm run visual` | compara o app com o protótipo, estado a estado (precisa do app rodando em `APP_URL`) |
| `PGURL=postgres://… npm run test:db` | aplica as migrações num banco descartável e testa votos, anúncios, alertas e RLS |
| `npm run preview` | build do Worker e preview local no runtime da Cloudflare |
| `npm run backup:restore -- arquivo.json.gz` | gera o SQL de restauração de um backup noturno (ver runbook) |

## Deploy

`npm run deploy` (precisa de `CLOUDFLARE_API_TOKEN`). Segredos do Worker via `wrangler secret put`
(lista em `wrangler.jsonc`). O primeiro admin é criado com `npm run admin:bootstrap`, com o e-mail em
`ADMIN_BOOTSTRAP_EMAIL` (nunca no repositório).
