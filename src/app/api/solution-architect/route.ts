import { streamText } from "ai";
import { groq } from "@ai-sdk/groq";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Metamodello infrastrutturale con campi Excel
const INFRASTRUCTURE_METAMODEL_FIELDS = [
  "ComponentID",
  "ComponentType",
  "Name",
  "Description",
  "Layer",
  "Environment",
  "IPAddress",
  "Hostname",
  "OS",
  "CPU",
  "RAM_GB",
  "Storage_GB",
  "Location",
  "Provider",
  "NetworkZone",
  "VLAN",
  "Target",
  "Port"
];

const COMPONENT_TYPES = [
  "Server",
  "VM",
  "DB",
  "Container",
  "Client",
  "LB",
  "Firewall"
];

const LAYERS = ["FE", "BE", "DATA"];

type InfrastructureComponent = {
  ComponentID: string;
  ComponentType: string;
  Name: string;
  Description: string;
  Layer: string;
  Environment: string;
  IPAddress: string;
  Hostname: string;
  OS: string;
  CPU: string;
  RAM_GB: string;
  Storage_GB: string;
  Location: string;
  Provider: string;
  NetworkZone: string;
  VLAN: string;
  Target: string;
  Port: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  components?: InfrastructureComponent[];
};

export async function POST(req: NextRequest) {
  try {
    const { prompt, conversationHistory, currentComponents } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return Response.json(
        { error: "Invalid prompt format" },
        { status: 400 }
      );
    }

    // Check for Groq API key (FREE alternative to OpenAI)
    if (!process.env.GROQ_API_KEY) {
      return Response.json(
        { error: "GROQ_API_KEY not configured. Get free API key at: https://console.groq.com" },
        { status: 500 }
      );
    }

    // Costruisci il contesto dalla cronologia
    let contextFromHistory = "";
    if (conversationHistory && Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      contextFromHistory = "\n\nCRONOLOGIA CONVERSAZIONE:\n";
      conversationHistory.forEach((msg: Message) => {
        contextFromHistory += `${msg.role === "user" ? "UTENTE" : "ASSISTANT"}: ${msg.content}\n`;
      });
    }

    // Componenti attuali
    let currentComponentsContext = "";
    if (currentComponents && Array.isArray(currentComponents) && currentComponents.length > 0) {
      currentComponentsContext = "\n\nCOMPONENTI GIÀ DEFINITI:\n" + JSON.stringify(currentComponents, null, 2);
    }

    const analysisPrompt = `Sei un esperto Solution Architect specializzato in infrastrutture IT.

METAMODELLO INFRASTRUTTURALE - Campi obbligatori per ogni componente:
${INFRASTRUCTURE_METAMODEL_FIELDS.join(", ")}

ComponentType ammessi: ${COMPONENT_TYPES.join(", ")}
Layer ammessi: ${LAYERS.join(", ")}

${contextFromHistory}
${currentComponentsContext}

NUOVA RICHIESTA UTENTE:
${prompt}

ISTRUZIONI CRITICHE:
1. Devi SEMPRE generare componenti nell'array "components"
2. Analizza il prompt e crea i componenti con valori ragionevoli di default
3. Per campi non specificati, usa valori plausibili (es: IP 10.0.1.x, Environment "Prod", Provider "On-Prem")
4. Layer: FE per frontend/web server, BE per backend/application server, DATA per database
5. ComponentID: usa formato INF-001, INF-002, ecc.
6. Target: specifica connessioni tra componenti (es: FE punta a BE, BE punta a DATA)
7. Port: specifica porte comuni (80, 443 per web, 3306 per MySQL, 5432 per PostgreSQL, ecc.)

ESEMPIO DI OUTPUT VALIDO:
{
  "complete": true,
  "description": "Ho creato 2 server frontend e 1 database come richiesto",
  "components": [
    {
      "ComponentID": "INF-001",
      "ComponentType": "Server",
      "Name": "web-server-01",
      "Description": "Server web frontend 1",
      "Layer": "FE",
      "Environment": "Prod",
      "IPAddress": "10.0.1.10",
      "Hostname": "web-01.local",
      "OS": "Ubuntu 22.04",
      "CPU": "4 vCPU",
      "RAM_GB": "8",
      "Storage_GB": "100",
      "Location": "OnPrem",
      "Provider": "On-Prem",
      "NetworkZone": "DMZ",
      "VLAN": "100",
      "Target": "INF-003",
      "Port": "3306"
    },
    {
      "ComponentID": "INF-002",
      "ComponentType": "Server",
      "Name": "web-server-02",
      "Description": "Server web frontend 2",
      "Layer": "FE",
      "Environment": "Prod",
      "IPAddress": "10.0.1.11",
      "Hostname": "web-02.local",
      "OS": "Ubuntu 22.04",
      "CPU": "4 vCPU",
      "RAM_GB": "8",
      "Storage_GB": "100",
      "Location": "OnPrem",
      "Provider": "On-Prem",
      "NetworkZone": "DMZ",
      "VLAN": "100",
      "Target": "INF-003",
      "Port": "3306"
    },
    {
      "ComponentID": "INF-003",
      "ComponentType": "DB",
      "Name": "mysql-db-01",
      "Description": "Database MySQL principale",
      "Layer": "DATA",
      "Environment": "Prod",
      "IPAddress": "10.0.2.10",
      "Hostname": "mysql-01.local",
      "OS": "Ubuntu 22.04",
      "CPU": "8 vCPU",
      "RAM_GB": "16",
      "Storage_GB": "500",
      "Location": "OnPrem",
      "Provider": "On-Prem",
      "NetworkZone": "Private",
      "VLAN": "200",
      "Target": "-",
      "Port": "3306"
    }
  ]
}

IMPORTANTE: Genera SEMPRE componenti. Non restituire components vuoto a meno che il prompt non abbia senso.

Rispondi SOLO con il JSON valido, nient'altro.`;

    // Use Groq with LLaMA 3.3 70B (FREE, FAST, replaces deprecated Mixtral)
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
      // Clean response - remove markdown code blocks if present
      let cleanResponse = fullResponse.trim();
      
      // Remove ```json and ``` markers
      cleanResponse = cleanResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      
      // Try to extract JSON object
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error("No JSON found in response:", fullResponse);
        
        // Fallback: generate basic structure
        return Response.json({
          complete: false,
          description: "Analisi in corso. Per favore, fornisci più dettagli sull'infrastruttura che vuoi creare.",
          components: currentComponents || [],
          missingFields: [],
          questions: ["Quali sono i requisiti specifici per questa infrastruttura?"]
        });
      }
      
      analysisData = JSON.parse(jsonMatch[0]);
      
      // Validate structure
      if (!analysisData.components) {
        analysisData.components = [];
      }
      if (!analysisData.description) {
        analysisData.description = "Analisi completata";
      }
      
    } catch (parseError) {
      console.error("Failed to parse Groq response:", fullResponse);
      console.error("Parse error:", parseError);
      
      // Fallback response
      return Response.json({
        complete: false,
        description: "Si è verificato un errore nell'analisi. Riprova con una descrizione più dettagliata.",
        components: currentComponents || [],
        missingFields: [],
        questions: []
      });
    }

    return Response.json({
      complete: analysisData.complete || false,
      description: analysisData.description,
      components: analysisData.components || [],
      missingFields: analysisData.missingFields || [],
      questions: analysisData.questions || [],
    });

  } catch (error) {
    console.error("Solution Architect API error:", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}