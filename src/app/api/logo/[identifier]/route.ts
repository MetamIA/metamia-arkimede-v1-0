import { NextRequest, NextResponse } from "next/server";

// Mapping for special domains that don't use .com or have specific logos
const DOMAIN_MAP: Record<string, string> = {
  // Languages & Runtimes
  python: "python.org",
  redis: "redis.io",
  nodejs: "nodejs.org",
  "node.js": "nodejs.org",
  node: "nodejs.org",
  javascript: "javascript.com",
  typescript: "typescriptlang.org",
  java: "java.com",
  php: "php.net",
  ruby: "ruby-lang.org",
  
  // Databases
  postgresql: "postgresql.org",
  postgres: "postgresql.org",
  mysql: "mysql.com",
  oracle: "oracle.com",
  mongodb: "mongodb.com",
  
  // Enterprise & SaaS
  microsoft: "microsoft.com",
  salesforce: "salesforce.com",
  servicenow: "servicenow.com",
  jira: "atlassian.com",
  confluence: "atlassian.com",
  atlassian: "atlassian.com",
  sap: "sap.com",
  "sap s/4hana": "sap.com",
  
  // E-commerce
  magento: "magento.com",
  "magento.com": "magento.com",
  magneto: "magento.com", // Typo fix
  adobe: "adobe.com",
  shopify: "shopify.com",
  
  // DevOps & Infra
  gitlab: "gitlab.com",
  github: "github.com",
  jenkins: "jenkins.io",
  docker: "docker.com",
  kubernetes: "kubernetes.io",
  k8s: "kubernetes.io",
  terraform: "terraform.io",
  ansible: "ansible.com",
  nginx: "nginx.org",
  
  // Cloud Providers
  aws: "aws.amazon.com",
  azure: "azure.microsoft.com",
  gcp: "cloud.google.com",
  google: "google.com",
  "google cloud": "cloud.google.com",
  
  // Testing & Mock
  test: "atlassian.com",
  "test application": "atlassian.com",
  "test application update": "atlassian.com",
  "auto calculation test": "microsoft.com",
  "auto calculation": "microsoft.com",
  autocalculation: "microsoft.com",
};

// In-memory cache con TTL di 7 giorni
const logoCache = new Map<string, { data: any; timestamp: number }>();

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ identifier: string }> }
) {
  const { identifier } = await params;

  if (!identifier) {
    return NextResponse.json(
      { error: "Identifier is required" },
      { status: 400 }
    );
  }

  // Check cache first
  const cachedLogo = logoCache.get(identifier);
  if (cachedLogo) {
    return NextResponse.json(cachedLogo.data, {
      headers: {
        "Cache-Control": "public, max-age=604800, immutable",
      },
    });
  }

  try {
    // Normalize identifier for lookup
    const idLower = identifier.toLowerCase().trim();
    const idNoSpaces = idLower.replace(/\s+/g, '');
    
    // Improved matching for technology names
    const getMappedDomain = (id: string) => {
      // Direct matches
      if (DOMAIN_MAP[id]) return DOMAIN_MAP[id];
      
      // Partial matches for common tools
      if (id.includes("salesforce")) return "salesforce.com";
      if (id.includes("mysql")) return "mysql.com";
      if (id.includes("node")) return "nodejs.org";
      if (id.includes("magento") || id.includes("magneto")) return "magento.com";
      if (id.includes("sap")) return "sap.com";
      if (id.includes("oracle")) return "oracle.com";
      if (id.includes("microsoft") || id.includes("office")) return "microsoft.com";
      if (id.includes("google")) return "google.com";
      if (id.includes("aws") || id.includes("amazon")) return "aws.amazon.com";
      if (id.includes("azure")) return "azure.microsoft.com";
      if (id.includes("postgresql") || id.includes("postgres")) return "postgresql.org";
      if (id.includes("redis")) return "redis.io";
      if (id.includes("docker")) return "docker.com";
      if (id.includes("kubernetes") || id.includes("k8s")) return "kubernetes.io";
      
      return null;
    };
    
    // Use domain mapping if available
    let domain: string;
    const mapped = getMappedDomain(idLower) || getMappedDomain(idNoSpaces);
    
    if (mapped) {
      domain = mapped;
    } else if (identifier.includes(".")) {
      domain = identifier;
    } else {
      domain = `${idNoSpaces}.com`;
    }

    // Use higher resolution favicon (256px)
    const logoUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=256`;

    const result = {
      identifier,
      logoUrl,
      name: identifier,
      domain,
      source: "google-favicon",
    };

    // Cache
    logoCache.set(identifier, { data: result, timestamp: Date.now() });

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, max-age=604800, immutable",
      },
    });
  } catch (error) {
    console.error(`Error fetching logo for ${identifier}:`, error);
    return NextResponse.json(
      { error: "Failed to fetch logo" },
      { status: 500 }
    );
  }
}