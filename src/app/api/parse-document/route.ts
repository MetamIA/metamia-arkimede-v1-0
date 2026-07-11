import { NextRequest, NextResponse } from "next/server";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { db } from "@/db";
import { applications, technologies, infrastructure } from "@/db/schema";

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});

interface ParsedChange {
  type: "application" | "technology" | "infrastructure";
  action: "create" | "update";
  id?: number;
  alias?: string;
  data: Record<string, any>;
  confidence: number;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Check file size (max 5MB - permette documenti più grandi)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ 
        error: "File troppo grande", 
        message: "Il file non deve superare 5MB." 
      }, { status: 400 });
    }

    // Read file content
    const content = await file.text();

    // Warning per documenti molto grandi (non bloccante)
    const contentLength = content.length;
    let sizeWarning = null;
    
    if (contentLength > 500000) {
      // Oltre 500k caratteri - vicino al limite teorico
      sizeWarning = {
        level: "critical",
        message: `Documento molto grande (${Math.round(contentLength / 1000)}k caratteri). L'elaborazione potrebbe richiedere diversi minuti e la risposta potrebbe essere incompleta o superare la capacità elaborativa.`,
        estimatedTokens: Math.round(contentLength * 0.75), // Stima approssimativa
      };
    } else if (contentLength > 200000) {
      // Oltre 200k caratteri - warning medio
      sizeWarning = {
        level: "warning",
        message: `Documento grande (${Math.round(contentLength / 1000)}k caratteri). L'elaborazione richiederà più tempo del normale.`,
        estimatedTokens: Math.round(contentLength * 0.75),
      };
    } else if (contentLength > 100000) {
      // Oltre 100k caratteri - info
      sizeWarning = {
        level: "info",
        message: `Documento di dimensioni considerevoli (${Math.round(contentLength / 1000)}k caratteri).`,
        estimatedTokens: Math.round(contentLength * 0.75),
      };
    }

    // Get current database state for context - nessun limite rigido
    const existingApps = await db.select().from(applications).limit(500);
    const existingTechs = await db.select().from(technologies).limit(500);
    const existingInfra = await db.select().from(infrastructure).limit(500);

    // Context essenziale per il matching
    const dbContext = {
      applications: existingApps.map(a => ({ id: a.id, alias: a.alias, name: a.name })),
      technologies: existingTechs.map(t => ({ id: t.id, name: t.name })),
      infrastructure: existingInfra.map(i => ({ id: i.id, name: i.name }))
    };

    // Use Google Gemini 2.0 Flash to parse document
    const { text: responseText } = await generateText({
      model: google("gemini-2.0-flash-exp"),
      maxTokens: 8192,
      prompt: `You are an expert at parsing enterprise architecture documents and extracting structured information.

DATABASE CONTEXT (existing records to match against):
${JSON.stringify(dbContext, null, 2)}

DOCUMENT CONTENT:
${content}

Your task is to:
1. Parse this document and extract all information about applications, technologies, and infrastructure
2. For each entity found, determine if it should CREATE a new record or UPDATE an existing one (match by alias/name)
3. Extract all relevant fields from the document

Expected fields for APPLICATIONS:
- alias (short code)
- name (full name)
- description
- technologies (comma-separated list)
- applicationOwner
- area
- licensingModel
- cotsCustom (COTS or Custom)
- status (Active, Dismissed, Target)
- target (Yes/No)
- cloud (AWS, Azure, GCP, On-Premise, Hybrid, or empty)
- processL1, processL2, processL3 (business process hierarchy)
- notes

Expected fields for TECHNOLOGIES:
- name
- category
- version
- vendor

Expected fields for INFRASTRUCTURE:
- name
- type
- location
- specifications

IMPORTANT: 
- Match entities to existing database records when possible (by alias or name)
- For updates, only include fields that are mentioned in the document
- Assign a confidence score (0-1) for each extracted entity
- BE VERY CAREFUL: Only extract data if you're confident it's relevant to enterprise architecture
- If the document contains irrelevant content, return an empty array

Return ONLY a valid JSON array with this structure:
[
  {
    "type": "application|technology|infrastructure",
    "action": "create|update",
    "id": <existing_id_if_update>,
    "alias": "<alias_if_available>",
    "data": { <extracted_fields> },
    "confidence": <0-1>
  }
]`,
    });

    // Parse Gemini's response
    let changes: ParsedChange[] = [];
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      changes = JSON.parse(jsonMatch[0]);
    }

    // 🔒 VALIDAZIONE DOCUMENTI: Calcola confidence media e scarta se < 0.4
    if (changes.length > 0) {
      const avgConfidence = changes.reduce((sum, c) => sum + c.confidence, 0) / changes.length;
      
      if (avgConfidence < 0.4) {
        return NextResponse.json({
          success: false,
          error: "Documento non pertinente",
          message: `Il documento non sembra contenere informazioni rilevanti per l'architettura aziendale (confidence media: ${Math.round(avgConfidence * 100)}%). Carica un documento con dati su applicazioni, tecnologie o infrastrutture.`,
          avgConfidence: Math.round(avgConfidence * 100) / 100,
          sizeWarning
        }, { status: 400 });
      }
    }

    // 📊 FILTRO AUTOMATICO: Filtra modifiche con confidence < 0.4
    const filteredChanges = changes.filter(c => c.confidence >= 0.4);
    const lowConfidenceCount = changes.length - filteredChanges.length;

    return NextResponse.json({
      success: true,
      changes: filteredChanges,
      summary: {
        total: filteredChanges.length,
        applications: filteredChanges.filter(c => c.type === "application").length,
        technologies: filteredChanges.filter(c => c.type === "technology").length,
        infrastructure: filteredChanges.filter(c => c.type === "infrastructure").length,
        creates: filteredChanges.filter(c => c.action === "create").length,
        updates: filteredChanges.filter(c => c.action === "update").length,
      },
      filtered: {
        lowConfidence: lowConfidenceCount,
        totalParsed: changes.length
      },
      sizeWarning, // Include warning se presente
      documentStats: {
        characters: contentLength,
        estimatedTokens: Math.round(contentLength * 0.75)
      }
    });
  } catch (error) {
    console.error("Document parsing error:", error);
    
    // Gestisci errori specifici di quota
    const errorMessage = error instanceof Error ? error.message : "Failed to parse document";
    
    if (errorMessage.includes("quota") || errorMessage.includes("limit") || errorMessage.includes("429")) {
      return NextResponse.json(
        { 
          error: "Quota API superata", 
          message: "Il documento è troppo grande o hai raggiunto il limite di richieste. Riprova con un documento più piccolo o attendi qualche minuto."
        },
        { status: 429 }
      );
    }
    
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}