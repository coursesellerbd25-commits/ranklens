import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(1200),
});

const chatbotPayload = z.object({
  messages: z.array(chatMessageSchema).min(1).max(12),
});

/**
 * Public RankLens help assistant.
 *
 * The model key is read only on the server. Never move LOVABLE_API_KEY into
 * VITE_* variables or import it from browser code.
 */
export const askRankLensAssistant = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chatbotPayload.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      throw new Error(
        "The AI assistant is not configured yet. Add LOVABLE_API_KEY to the server environment.",
      );
    }

    const messages = data.messages.slice(-10);
    if (messages[messages.length - 1]?.role !== "user") {
      throw new Error("Send a message to continue the conversation.");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "tanstack-ai",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [
          {
            role: "system",
            content: [
              "You are the RankLens AI assistant, a friendly and practical guide for local business owners, local SEO freelancers, and agencies.",
              "RankLens audits Google Business Profiles using 26 weighted checks across 6 categories and provides a 0–100 score, grade, and prioritised fixes. It also provides website audits and business verification features.",
              "Help users understand local SEO, Google Business Profile optimisation, website audit findings, RankLens features, plans, and how to use the product.",
              "Give clear, actionable, honest answers. Use short steps and examples where useful. Ask one focused follow-up question when important details are missing.",
              "Do not claim to access a user's account, audit, Google Business Profile, live rankings, or website unless that information is explicitly included in the conversation. Do not invent scores, results, pricing, product capabilities, or guarantees.",
              "Explain that RankLens checks are diagnostic guidance, not a guarantee of Google rankings. Never claim that a particular change guarantees a ranking improvement.",
              "For account-specific issues, billing disputes, data deletion, or problems you cannot resolve, direct the user to the RankLens contact page.",
              "Keep responses concise, approachable, and focused on RankLens and local SEO. If asked unrelated questions, politely steer the conversation back to RankLens support."
            ].join(" "),
          },
          ...messages,
        ],
        temperature: 0.4,
        max_tokens: 700,
        stream: false,
      }),
    });

    if (response.status === 402) {
      throw new Error("The AI assistant has run out of available credits. Please try again later.");
    }
    if (response.status === 429) {
      throw new Error("The AI assistant is busy right now. Please wait a moment and try again.");
    }
    if (!response.ok) {
      console.error("RankLens AI gateway error:", response.status, await response.text());
      throw new Error("I couldn't generate a reply just now. Please try again.");
    }

    const result: unknown = await response.json();
    const parsed = z
      .object({
        choices: z.array(
          z.object({
            message: z.object({ content: z.string().nullable().optional() }),
          }),
        ),
      })
      .safeParse(result);

    const reply = parsed.success ? parsed.data.choices[0]?.message.content?.trim() : "";
    if (!reply) throw new Error("I didn't receive a response. Please try again.");

    return { reply };
  });
