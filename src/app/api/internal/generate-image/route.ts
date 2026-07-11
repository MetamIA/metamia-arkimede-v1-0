import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Internal API endpoint for image generation using AI
 * This endpoint should only be called by other API routes on the server side
 */
export async function POST(req: NextRequest) {
  try {
    const { prompt, negative_prompt, aspect_ratio } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return Response.json(
        { error: "Invalid prompt format" },
        { status: 400 }
      );
    }

    // Call Supabase Edge Function for image generation
    const response = await fetch(
      "https://slelguoygbfzlpylpxfs.supabase.co/functions/v1/generate-image",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt,
          negative_prompt: negative_prompt || "blurry, low quality, unprofessional",
          aspect_ratio: aspect_ratio || "16:9",
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Image generation failed:", errorText);
      // Return placeholder on error
      return new Response(
        `https://placehold.co/1600x900/2563eb/white?text=Architecture+Diagram`,
        {
          headers: {
            "Content-Type": "text/plain",
          },
        }
      );
    }

    const imageUrl = await response.text();
    return new Response(imageUrl.trim(), {
      headers: {
        "Content-Type": "text/plain",
      },
    });
  } catch (error) {
    console.error("Internal image generation error:", error);
    // Return placeholder on error
    return new Response(
      `https://placehold.co/1600x900/2563eb/white?text=Architecture+Diagram`,
      {
        headers: {
          "Content-Type": "text/plain",
        },
      }
    );
  }
}