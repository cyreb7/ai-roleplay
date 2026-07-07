A local-first AI roleplaying system built on [Ollama](https://ollama.com). The main story thread stays stateless while background agents (a director, per-character update passes, a character generator, and a chronicler) maintain persistent world state: character presence, emotional state, relationships, knowledge, and an append-only plot chronicle. The whole world is plain JSON that you can inspect, edit, export, and import from the UI.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, make sure [Ollama](https://ollama.com) is running locally on `127.0.0.1:11434` with at least one model pulled.

Then run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
