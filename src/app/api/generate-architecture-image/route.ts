import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { prompt, architectureType } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return Response.json(
        { error: "Invalid prompt format" },
        { status: 400 }
      );
    }

    // Enhance prompt based on architecture type
    const isApplicationArchitecture = architectureType === "applicativa";
    
    const enhancedPrompt = isApplicationArchitecture
      ? `Professional software application architecture diagram. ${prompt}
         Style: Clean technical diagram with labeled rectangular boxes for components and directional arrows showing data flow and integrations.
         Components to include: Application modules (blue boxes), databases (green cylinders), APIs (orange boxes), microservices (purple boxes), message queues (yellow boxes), storage systems (gray boxes).
         Layout: Layered architecture view showing frontend layer, backend layer, data layer, and external integrations.
         Visual elements: Clear component labels, numbered data flow arrows, dotted lines for async communication, solid lines for sync communication.
         Color scheme: Professional with blue (#2563eb), green (#10b981), orange (#f59e0b), purple (#8b5cf6), yellow (#eab308), gray (#6b7280).
         Background: White/light gray. Technical drawing style, isometric 3D perspective, professional business presentation quality.`
      : `Professional infrastructure architecture diagram. ${prompt}
         Style: Clean technical infrastructure diagram with labeled components showing physical/virtual infrastructure and network topology.
         Components to include: Server racks with CPU/RAM/Disk specifications (gray 3D boxes), firewalls (red shields), load balancers (blue circles), VLANs (green network segments), routers (blue cylinders), switches (blue boxes), network connections (lines with arrows), storage systems (orange cylinders).
         Layout: Network topology view showing DMZ, internal network zones, and connections between components.
         Visual elements: Component labels with specs (e.g., "Web Server: 8 CPU, 16GB RAM, 500GB SSD"), IP addresses, port numbers (e.g., "Port 443", "Port 22"), network lines with protocol labels (TCP, HTTPS, SSH).
         Color scheme: Professional with gray (#6b7280) for servers, red (#ef4444) for security, blue (#3b82f6) for network, green (#22c55e) for zones, orange (#f97316) for storage.
         Background: White/light gray with subtle grid. Technical drawing style, isometric 3D infrastructure view, professional datacenter visualization quality.`;

    const negativePrompt = "blurry, low quality, text overlap, messy, cluttered, unprofessional, cartoon, sketchy, hand-drawn, amateur, pixelated, distorted, watermark, photograph";

    // Call the image generation service
    // Note: This is a placeholder - in production, you would integrate with your actual image generation service
    const imageGenerationResponse = await fetch(
      `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/api/internal/generate-image`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: enhancedPrompt,
          negative_prompt: negativePrompt,
          aspect_ratio: "16:9",
        }),
      }
    );

    if (!imageGenerationResponse.ok) {
      throw new Error("Image generation failed");
    }

    const imageUrl = await imageGenerationResponse.text();

    return Response.json({
      imageUrl: imageUrl.trim(),
    });
  } catch (error) {
    console.error("Architecture image generation error:", error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
