<p align="center">
  <img src="public/logo.svg" width="64" height="64" alt="" />
</p>

<h1 align="center">Obelisk</h1>

<p align="center">A personal dashboard built for humans, maintained with AI.</p>

Obelisk is built for one user who would rather not type everything in. I host mine on
[Neon](https://neon.com) and let ChatGPT and Claude fill it in through Neon's MCP server.
Without MCP, any assistant can write the data as JSON, ready to be pasted into the import
page. Entering it by hand works as well. Sign-in uses passkeys only.

## Modules

- **Fitness:** activities, streaks, totals, exercise history and personal records.
- **Finances:** income, expenses and refunds by category and merchant, with monthly
  overviews. Every currency is kept separate.

## Stack

- Next.js
- React
- Tailwind CSS
- shadcn/ui
- Prisma
- PostgreSQL
- Better Auth
- Zod
- Recharts

## Getting started

Requires Node.js 26 or newer and an empty PostgreSQL database. Copy `.env.example` to
`.env.local`, fill it in, then:

```bash
npm ci
npm run db:migrate
npm run admin -- create-user --name "John Doe" --email john.doe@example.com
npm run dev
```

Open the printed setup link to create your passkey.

## License

[MIT](LICENSE)
