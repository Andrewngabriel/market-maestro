const API_BASE = "https://api.telegram.org";

interface SendMessageOptions {
  parseMode?: "HTML" | "Markdown" | "MarkdownV2";
  disableNotification?: boolean;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  opts: SendMessageOptions = {},
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  const url = `${API_BASE}/bot${token}/sendMessage`;
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
  };
  if (opts.parseMode) body.parse_mode = opts.parseMode;
  if (opts.disableNotification) body.disable_notification = true;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "(no body)");
    throw new Error(
      `Telegram sendMessage failed: ${res.status} ${res.statusText} — ${errorBody}`,
    );
  }
}

/** Splits a long message into ≤4096-char chunks and sends each sequentially. */
export async function sendTelegramMessageSplit(
  chatId: string,
  text: string,
  opts: SendMessageOptions = {},
): Promise<void> {
  const MAX = 4000;
  if (text.length <= MAX) {
    return sendTelegramMessage(chatId, text, opts);
  }
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    let cut = remaining.lastIndexOf("\n", MAX);
    if (cut < MAX / 2) cut = MAX;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  for (const chunk of chunks) {
    await sendTelegramMessage(chatId, chunk, opts);
  }
}
