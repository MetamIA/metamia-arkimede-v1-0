import { db } from "@/db";
import { capabilities } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const CAPABILITIES_DATA = [
  { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "General Ledger" },
  { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Accounts Payable" },
  { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Accounts Receivable" },
  { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Fixed Assets" },
  { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Budgeting" },
  { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Forecasting" },
  { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Financial Consolidation" },
  { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Checkout & Payment" },
  { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Order Capture" },
  { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Order Orchestration" },
  { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Invoicing" },
  { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Catalog Management" },
  { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Pricing & Promotions" },
  { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Product Configuration" },
  { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Card Tokenization" },
  { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Authorization & Settlement" },
  { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Fraud Detection" },
  { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Dispute Management" },
  { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Digital Wallets" },
  { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Bank Transfers" },
  { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Alternative Payments" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Advertising & Analytics" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Campaign Management" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Lead Management" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Customer Segmentation" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "Personalization" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "A/B Testing" },
  { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "Journey Orchestration" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Agile Delivery" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Program Management" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Resource Planning" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Requirements Management" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Product Lifecycle Management" },
  { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Roadmap Planning" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Collaboration" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Content Management" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Versioning" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "Enterprise Search" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "Knowledge Graphs" },
  { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "AI Assistants" },
  { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Onboarding & Payroll" },
  { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Time & Attendance" },
  { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Benefits Management" },
  { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Recruiting" },
  { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Performance Management" },
  { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Learning & Development" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Dashboards" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Standard Reports" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Self-Service BI" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "Advanced Analytics" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "Predictive Analytics" },
  { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "AI & ML Models" },
  { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Incident Management" },
  { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Problem Management" },
  { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Change Management" },
  { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Service Catalog" },
  { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Build & Deploy" },
  { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Test Automation" },
  { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Release Management" },
  { l0: "Infra & Operations", l1: "Development", l2: "Dev Platforms", l3: "Developer Portals" },
  { l0: "Infra & Operations", l1: "Development", l2: "Dev Platforms", l3: "Artifact Repositories" },
  { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Event Streaming" },
  { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Message Queues" },
  { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Service Bus" },
  { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Gateway" },
  { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Security" },
  { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Analytics" },
  { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Session Management" },
  { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Content Caching" },
  { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Distributed Cache" },
  { l0: "Infra & Operations", l1: "Delivery", l2: "Web Serving", l3: "Reverse Proxy" },
  { l0: "Infra & Operations", l1: "Delivery", l2: "Web Serving", l3: "Load Balancing" },
  { l0: "Infra & Operations", l1: "Delivery", l2: "Content Delivery", l3: "CDN" },
  { l0: "Infra & Operations", l1: "Delivery", l2: "Content Delivery", l3: "Edge Computing" },
  { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Analytics" },
  { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Object Storage" },
  { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Block Storage" },
  { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Warehousing" },
  { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Lakes" },
  { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Governance" },
  { l0: "Infra & Operations", l1: "Observability", l2: "Monitoring", l3: "Alerting & Dashboards" },
  { l0: "Infra & Operations", l1: "Observability", l2: "Monitoring", l3: "Metrics Collection" },
  { l0: "Infra & Operations", l1: "Observability", l2: "Logging", l3: "Log Aggregation" },
  { l0: "Infra & Operations", l1: "Observability", l2: "Tracing", l3: "Distributed Tracing" },
  { l0: "Infra & Operations", l1: "Continuity", l2: "Backup", l3: "Recovery" },
  { l0: "Infra & Operations", l1: "Continuity", l2: "Backup", l3: "Data Replication" },
  { l0: "Infra & Operations", l1: "Continuity", l2: "Disaster Recovery", l3: "Failover Management" },
  { l0: "Infra & Operations", l1: "Continuity", l2: "Disaster Recovery", l3: "Business Continuity Planning" },
  { l0: "Infra & Operations", l1: "Communication", l2: "Email", l3: "Messaging" },
  { l0: "Infra & Operations", l1: "Communication", l2: "Email", l3: "Transactional Email" },
  { l0: "Infra & Operations", l1: "Communication", l2: "Collaboration", l3: "Chat & Presence" },
  { l0: "Infra & Operations", l1: "Communication", l2: "Collaboration", l3: "Video Conferencing" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Identity & Access", l3: "Authentication" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Identity & Access", l3: "Authorization" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Identity & Access", l3: "Single Sign-On" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Identity & Access", l3: "Identity Federation" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Privileged Access", l3: "PAM" },
  { l0: "IT Security", l1: "Security & Identity", l2: "Privileged Access", l3: "Secrets Management" },
  { l0: "IT Security", l1: "Security Operations", l2: "Threat Protection", l3: "Endpoint Security" },
];

export async function GET() {
  try {
    const data = await db.select().from(capabilities).orderBy(capabilities.l0, capabilities.l1, capabilities.l2, capabilities.l3);
    
    if (data.length === 0) {
      const now = new Date().toISOString();
      for (const cap of CAPABILITIES_DATA) {
        await db.insert(capabilities).values({
          ...cap,
          createdAt: now,
          updatedAt: now,
        });
      }
      const newData = await db.select().from(capabilities).orderBy(capabilities.l0, capabilities.l1, capabilities.l2, capabilities.l3);
      return Response.json(newData);
    }
    
    return Response.json(data);
  } catch (error) {
    console.error("Error fetching capabilities:", error);
    return Response.json({ error: "Failed to fetch capabilities" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    
    if (body.reset === true) {
      await db.delete(capabilities);
      const now = new Date().toISOString();
      for (const cap of CAPABILITIES_DATA) {
        await db.insert(capabilities).values({
          ...cap,
          createdAt: now,
          updatedAt: now,
        });
      }
      const data = await db.select().from(capabilities).orderBy(capabilities.l0, capabilities.l1, capabilities.l2, capabilities.l3);
      return Response.json({ success: true, count: data.length, data });
    }
    
    return Response.json({ error: "Invalid request" }, { status: 400 });
  } catch (error) {
    console.error("Error in capabilities POST:", error);
    return Response.json({ error: "Failed to process request" }, { status: 500 });
  }
}
