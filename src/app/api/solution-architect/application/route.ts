import { streamText } from "ai";
import { groq } from "@ai-sdk/groq";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { applications } from "@/db/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const INTERACTION_TYPES = [
  "Request",
  "Synchronous API Call",
  "Asynchronous Event",
  "Notification",
  "Batch Process",
  "File Transfer",
  "Message Queue"
];

const DIRECTIONS = ["Inbound", "Outbound", "Bidirectional"];

const READ_WRITE_OPTIONS = ["Read", "Write", "Read/Write"];

type ContextInteraction = {
  id: number;
  source: string;
  target: string;
  interaction: string;
  direction: string;
  read_write: string;
  description: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  interactions?: ContextInteraction[];
};

export async function POST(req: NextRequest) {
  try {
    const { prompt, conversationHistory, currentInteractions } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return Response.json(
        { error: "Invalid prompt format" },
        { status: 400 }
      );
    }

    if (!process.env.GROQ_API_KEY) {
      return Response.json(
        { error: "GROQ_API_KEY not configured. Get free API key at: https://console.groq.com" },
        { status: 500 }
      );
    }

    // Fetch available applications from database
    const dbApplications = await db.select().from(applications);
    const appNames = dbApplications.map(app => app.name);
    const availableApps = ["Client", ...appNames];

    let contextFromHistory = "";
    if (conversationHistory && Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      contextFromHistory = "\n\nCRONOLOGIA CONVERSAZIONE:\n";
      conversationHistory.forEach((msg: Message) => {
        contextFromHistory += `${msg.role === "user" ? "UTENTE" : "ASSISTANT"}: ${msg.content}\n`;
      });
    }

    let currentInteractionsContext = "";
    if (currentInteractions && Array.isArray(currentInteractions) && currentInteractions.length > 0) {
      currentInteractionsContext = "\n\nINTERAZIONI GIÀ DEFINITE:\n" + JSON.stringify(currentInteractions, null, 2);
    }

    const analysisPrompt = `Sei un esperto Solution Architect specializzato in architetture applicative e Context Diagram.

METAMODELLO CONTEXT DIAGRAM - Campi per ogni interazione:
- id: numero progressivo
- source: applicazione sorgente (DEVE essere una delle applicazioni disponibili)
- target: applicazione destinazione (DEVE essere una delle applicazioni disponibili)
- interaction: tipo di interazione
- direction: direzione del flusso
- read_write: tipo di operazione
- description: descrizione dell'interazione

APPLICAZIONI DISPONIBILI (usa SOLO questi nomi esatti):
${availableApps.join(", ")}

Tipi di interaction ammessi: ${INTERACTION_TYPES.join(", ")}
Direction ammessi: ${DIRECTIONS.join(", ")}
Read_write ammessi: ${READ_WRITE_OPTIONS.join(", ")}

${contextFromHistory}
${currentInteractionsContext}

NUOVA RICHIESTA UTENTE:
${prompt}

ISTRUZIONI CRITICHE:
1. Devi SEMPRE generare interazioni nell'array "interactions"
2. Source e Target DEVONO essere applicazioni dalla lista disponibile sopra o "Client"
3. "Client" rappresenta l'utente finale che interagisce con le applicazioni
4. Analizza il prompt e crea le interazioni con valori ragionevoli
5. Le descrizioni devono essere chiare e in italiano
6. id deve essere un numero progressivo partendo da 1

ESEMPIO DI OUTPUT VALIDO:
{
  "complete": true,
  "description": "Ho creato le interazioni richieste tra le applicazioni",
  "interactions": [
    {
      "id": 1,
      "source": "Client",
      "target": "ServiceNow ITSM",
      "interaction": "Request",
      "direction": "Inbound",
      "read_write": "Write",
      "description": "L'utente apre una richiesta di incidente tramite il portale ITSM"
    },
    {
      "id": 2,
      "source": "ServiceNow ITSM",
      "target": "Active Directory",
      "interaction": "Synchronous API Call",
      "direction": "Outbound",
      "read_write": "Read",
      "description": "ServiceNow interroga Active Directory per validare l'identità"
    }
  ]
}

IMPORTANTE: Genera SEMPRE interazioni. Non restituire interactions vuoto a meno che il prompt non abbia senso.

Rispondi SOLO con il JSON valido, nient'altro.`;

    const model = groq("llama-3.3-70b-versatile");

    const result = await streamText({
      model,
      prompt: analysisPrompt,
      temperature: 0.3,
      maxTokens: 3000,
    });

    let fullResponse = "";
    for await (const chunk of result.textStream) {
      fullResponse += chunk;
    }

    let analysisData;
    try {
      let cleanResponse = fullResponse.trim();
      cleanResponse = cleanResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error("No JSON found in response:", fullResponse);
        
        return Response.json({
          complete: false,
          description: "Analisi in corso. Per favore, fornisci più dettagli sulle interazioni che vuoi creare.",
          interactions: currentInteractions || [],
          availableApps,
        });
      }
      
      analysisData = JSON.parse(jsonMatch[0]);
      
      if (!analysisData.interactions) {
        analysisData.interactions = [];
      }
      if (!analysisData.description) {
        analysisData.description = "Analisi completata";
      }
      
    } catch (parseError) {
      console.error("Failed to parse Groq response:", fullResponse);
      console.error("Parse error:", parseError);
      
      return Response.json({
        complete: false,
        description: "Si è verificato un errore nell'analisi. Riprova con una descrizione più dettagliata.",
        interactions: currentInteractions || [],
        availableApps,
      });
    }

    return Response.json({
      complete: analysisData.complete || false,
      description: analysisData.description,
      interactions: analysisData.interactions || [],
      availableApps,
    });

  } catch (error) {
    console.error("Solution Architect Application API error:", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const dbApplications = await db.select().from(applications);
    const appNames = dbApplications.map(app => app.name);
    const availableApps = ["Client", ...appNames];
    
    return Response.json({
      availableApps,
      interactionTypes: INTERACTION_TYPES,
      directions: DIRECTIONS,
      readWriteOptions: READ_WRITE_OPTIONS,
    });
  } catch (error) {
    console.error("Error fetching application context data:", error);
    return Response.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}
