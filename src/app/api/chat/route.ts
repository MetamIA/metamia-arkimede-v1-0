import { streamText } from "ai";
import { groq } from "@ai-sdk/groq";
import { google } from "@ai-sdk/google";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { applications, technologies, farms, machines, capabilities } from "@/db/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return Response.json(
        { error: "Invalid messages format" },
        { status: 400 }
      );
    }

    // Fetch ALL data from database
    const [allApplications, allTechnologies, allFarms, allMachines, allCapabilities] = await Promise.all([
      db.select().from(applications),
      db.select().from(technologies),
      db.select().from(farms),
      db.select().from(machines),
      db.select().from(capabilities),
    ]);

    // Create compact database context
    const onPremFarms = allFarms.filter(f => !f.cloudType || f.cloudType.toLowerCase().includes('onprem'));
    const cloudFarms = allFarms.filter(f => f.cloudType && !f.cloudType.toLowerCase().includes('onprem'));

    const onPremSummary = onPremFarms.map(f => {
      const farmMachines = allMachines.filter(m => m.farmId === f.id);
      return `- ${f.name} (${f.location}): ${farmMachines.length} macchine`;
    }).join('\n');

    const cloudSummary = cloudFarms.map(f => {
      const farmMachines = allMachines.filter(m => m.farmId === f.id);
      return `- ${f.name} (${f.cloudType}, ${f.location}): ${farmMachines.length} macchine`;
    }).join('\n');

    const databaseContext = `
DATI DATABASE (SINTESI):

APPLICAZIONI: Totali ${allApplications.length}
TECNOLOGIE: Totali ${allTechnologies.length}

INFRASTRUTTURA:
- Macchine Totali: ${allMachines.length}
- Farm Totali: ${allFarms.length}

DETTAGLIO FARM ON-PREMISE (${onPremFarms.length}):
${onPremSummary || 'Nessuna'}

DETTAGLIO FARM CLOUD (${cloudFarms.length}):
${cloudSummary || 'Nessuna'}

PRINCIPALI APPLICAZIONI (prime 10):
${allApplications.slice(0, 10).map(a => `- ${a.name} (${a.status})`).join('\n')}
`;

    // System prompt for intelligent analysis
    const systemPrompt = `You are an expert Enterprise Architecture analyst with deep knowledge of IT systems, applications, technologies, and infrastructure.

You have access to the COMPLETE database of an enterprise architecture management system. Analyze the data carefully and provide intelligent, contextual answers in ITALIAN.

${databaseContext}

YOUR ROLE:
- Analyze the database to find the most relevant information for the user's question
- Provide clear, concise answers in natural Italian language
- Include specific examples, numbers, and details from the data
- Organize information logically (use bullet points, sections when appropriate)
- If asked for comparisons, provide insights and analysis
- If trends or patterns exist, highlight them
- Be conversational but professional

RESPONSE GUIDELINES:
- Answer ONLY in Italian
- Be specific with data (names, counts, percentages)
- Structure your response clearly
- Don't mention SQL, queries, or technical database operations
- Focus on business value and insights
- If data is missing or incomplete, acknowledge it honestly

Example responses:
- "Ho trovato 15 applicazioni in produzione. Le principali sono..."
- "Le tecnologie più utilizzate sono Java (12 applicazioni), Oracle (8 applicazioni)..."
- "L'infrastruttura cloud ospita 23 applicazioni, principalmente su AWS..."`;

    // Try Groq first (FREE, FAST), fallback to Google Gemini
    let model;
    let provider = "groq";

    if (process.env.GROQ_API_KEY) {
      // Use Groq LLaMA 3.3 70B (FREE: 30 req/min, 14,400 req/day, replaces deprecated Mixtral)
      model = groq("llama-3.3-70b-versatile");
      provider = "groq";
    } else if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      // Fallback to Google Gemini 2.0 Flash
      model = google("gemini-2.0-flash");
      provider = "google";
    } else {
      return Response.json(
        { error: "No AI provider configured. Please set GROQ_API_KEY (free at https://console.groq.com) or GOOGLE_GENERATIVE_AI_API_KEY" },
        { status: 500 }
      );
    }

    console.log(`Using AI provider: ${provider}`);

    // Create streaming text response
    const result = streamText({
      model,
      system: systemPrompt,
      messages: messages.map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      temperature: 0.7,
      maxTokens: 2000,
    });

    // Return text streaming response - CORRECT method for Next.js App Router
    return result.toTextStreamResponse();
  } catch (error) {
    console.error("Chat API error:", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}