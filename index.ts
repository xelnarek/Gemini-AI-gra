import { generateText } from 'ai';

async function main() {
  const { text } = await generateText({
    model: 'google/gemini-2.5-flash-lite',
    prompt:
      'Invent an original new holiday and describe its traditions, including its purpose, date, and how people celebrate it.',
  });

  console.log(text);
}

main().catch(() => {
  console.error(
    'AI Gateway example failed. Check AI_GATEWAY_API_KEY in .env.local and try again.',
  );
  process.exitCode = 1;
});
