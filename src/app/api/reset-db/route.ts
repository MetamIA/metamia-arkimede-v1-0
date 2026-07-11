import { db } from "@/db";
import { 
  capabilities, 
  applications, 
  technologies, 
  farms, 
  machines,
  settings 
} from "@/db/schema";
import { settingsData } from "@/db/seeds/settings";

export const dynamic = "force-dynamic";

const now = () => new Date().toISOString();

export async function POST() {
  try {
    await db.delete(machines);
    await db.delete(farms);
    await db.delete(technologies);
    await db.delete(applications);
    await db.delete(capabilities);
    await db.delete(settings);

    const capabilitiesData = [
      { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Digital Wallets" },
      { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Bank Transfers" },
      { l0: "Core Business", l1: "Payments", l2: "Wallets & Methods", l3: "Alternative Payments" },
      { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Catalog Management" },
      { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Pricing & Promotions" },
      { l0: "Core Business", l1: "Commerce", l2: "Product Management", l3: "Product Configuration" },
      { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Card Tokenization" },
      { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Authorization & Settlement" },
      { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Fraud Detection" },
      { l0: "Core Business", l1: "Payments", l2: "Payment Processing", l3: "Dispute Management" },
      { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Checkout & Payment" },
      { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Order Capture" },
      { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Order Orchestration" },
      { l0: "Core Business", l1: "Commerce", l2: "Order Management", l3: "Invoicing" },
      { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Budgeting" },
      { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Forecasting" },
      { l0: "Core Business", l1: "Finance", l2: "Financial Planning", l3: "Financial Consolidation" },
      { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "General Ledger" },
      { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Accounts Payable" },
      { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Accounts Receivable" },
      { l0: "Core Business", l1: "Finance", l2: "ERP", l3: "Fixed Assets" },
      { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Recruiting" },
      { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Performance Management" },
      { l0: "Cross Purpose", l1: "HR", l2: "Talent Management", l3: "Learning & Development" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Dashboards" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Standard Reports" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Reporting", l3: "Self-Service BI" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Agile Delivery" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Program Management" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Project Management", l3: "Resource Planning" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Requirements Management" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Product Lifecycle Management" },
      { l0: "Cross Purpose", l1: "R&D", l2: "Product Development", l3: "Roadmap Planning" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "Enterprise Search" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "Knowledge Graphs" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Knowledge Management", l3: "AI Assistants" },
      { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Onboarding & Payroll" },
      { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Time & Attendance" },
      { l0: "Cross Purpose", l1: "HR", l2: "Employee Services", l3: "Benefits Management" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Collaboration" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Content Management" },
      { l0: "Cross Purpose", l1: "Knowledge", l2: "Documentation", l3: "Versioning" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "Advanced Analytics" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "Predictive Analytics" },
      { l0: "Cross Purpose", l1: "Analytics", l2: "Data Analysis", l3: "AI & ML Models" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "Personalization" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "A/B Testing" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "Customer Experience", l3: "Journey Orchestration" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Advertising & Analytics" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Campaign Management" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Lead Management" },
      { l0: "Cross Purpose", l1: "Marketing", l2: "CRM", l3: "Customer Segmentation" },
      { l0: "Infra & Operations", l1: "Delivery", l2: "Web Serving", l3: "Reverse Proxy" },
      { l0: "Infra & Operations", l1: "Delivery", l2: "Web Serving", l3: "Load Balancing" },
      { l0: "Infra & Operations", l1: "Observability", l2: "Tracing", l3: "Distributed Tracing" },
      { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Analytics" },
      { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Object Storage" },
      { l0: "Infra & Operations", l1: "Data", l2: "Storage", l3: "Block Storage" },
      { l0: "Infra & Operations", l1: "Data", l2: "RDBMS", l3: "Transactional DB" },
      { l0: "Infra & Operations", l1: "Data", l2: "RDBMS", l3: "Non-Relational DB" },
      { l0: "Infra & Operations", l1: "Data", l2: "RDBMS", l3: "Graph DB" },
      { l0: "Infra & Operations", l1: "Observability", l2: "Monitoring", l3: "Alerting & Dashboards" },
      { l0: "Infra & Operations", l1: "Observability", l2: "Monitoring", l3: "Metrics Collection" },
      { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Event Streaming" },
      { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Message Queues" },
      { l0: "Infra & Operations", l1: "Integration", l2: "Messaging", l3: "Service Bus" },
      { l0: "Infra & Operations", l1: "Observability", l2: "Logging", l3: "Log Aggregation" },
      { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Incident Management" },
      { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Problem Management" },
      { l0: "Infra & Operations", l1: "IT", l2: "ITSM", l3: "Change Management" },
      { l0: "Infra & Operations", l1: "IT", l2: "Operations", l3: "Operating System" },
      { l0: "Infra & Operations", l1: "IT", l2: "Operations", l3: "Container Platform" },
      { l0: "Infra & Operations", l1: "Communication", l2: "Email", l3: "Messaging" },
      { l0: "Infra & Operations", l1: "Communication", l2: "Email", l3: "Transactional Email" },
      { l0: "Infra & Operations", l1: "Continuity", l2: "Disaster Recovery", l3: "Failover Management" },
      { l0: "Infra & Operations", l1: "Continuity", l2: "Disaster Recovery", l3: "Business Continuity Planning" },
      { l0: "Infra & Operations", l1: "Development", l2: "Dev Platforms", l3: "Developer Tools" },
      { l0: "Infra & Operations", l1: "Development", l2: "Dev Platforms", l3: "Artifact Repositories" },
      { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Warehousing" },
      { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Lakes" },
      { l0: "Infra & Operations", l1: "Data", l2: "Data Management", l3: "Data Governance" },
      { l0: "Infra & Operations", l1: "Delivery", l2: "Content Delivery", l3: "CDN" },
      { l0: "Infra & Operations", l1: "Delivery", l2: "Content Delivery", l3: "Edge Computing" },
      { l0: "Infra & Operations", l1: "Communication", l2: "Collaboration", l3: "Chat & Presence" },
      { l0: "Infra & Operations", l1: "Communication", l2: "Collaboration", l3: "Video Conferencing" },
      { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Build & Deploy" },
      { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Test Automation" },
      { l0: "Infra & Operations", l1: "Development", l2: "CI/CD", l3: "Release Management" },
      { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Session Management" },
      { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Content Caching" },
      { l0: "Infra & Operations", l1: "Performance", l2: "Caching", l3: "Distributed Cache" },
      { l0: "Infra & Operations", l1: "Continuity", l2: "Backup", l3: "Recovery" },
      { l0: "Infra & Operations", l1: "Continuity", l2: "Backup", l3: "Data Replication" },
      { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Gateway" },
      { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Security" },
      { l0: "Infra & Operations", l1: "Integration", l2: "API Management", l3: "API Analytics" },
      { l0: "IT Security", l1: "Security Operations", l2: "Threat Protection", l3: "Endpoint Security" },
      { l0: "IT Security", l1: "Security Operations", l2: "Threat Protection", l3: "Network Security" },
      { l0: "IT Security", l1: "Security Operations", l2: "Threat Protection", l3: "Cloud Security" },
    ];

    const applicationsData = [
      { alias: 'salesforce-crm', name: 'Salesforce CRM', description: 'CRM cloud per vendite e marketing', technologies: 'Salesforce Platform;Heroku', primaryTechnologies: 'Salesforce Platform', applicationOwner: 'Marco Rossi', area: 'Sales & Marketing', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'Marketing', processL2: 'CRM', processL3: 'Advertising & Analytics' },
      { alias: 'sap-s4hana', name: 'SAP S/4HANA', description: 'ERP core aziendale', technologies: 'SAP S/4HANA;Oracle DB', primaryTechnologies: 'SAP S/4HANA', applicationOwner: 'Luca Bianchi', area: 'Finance & Logistics', licensingModel: 'Perpetual + Maintenance', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Finance', processL2: 'ERP', processL3: 'General Ledger' },
      { alias: 'servicenow', name: 'ServiceNow', description: 'ITSM e gestione incidenti', technologies: 'ServiceNow Platform', primaryTechnologies: 'ServiceNow Platform', applicationOwner: 'Giulia Verdi', area: 'IT Operations', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'IT', processL2: 'ITSM', processL3: 'Incident Management' },
      { alias: 'jira-software', name: 'Jira Software', description: 'Gestione progetti e backlog', technologies: 'Atlassian Jira;PostgreSQL', primaryTechnologies: 'Atlassian Jira', applicationOwner: 'Federico Neri', area: 'Product Development', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'R&D', processL2: 'Project Management', processL3: 'Agile Delivery' },
      { alias: 'confluence', name: 'Confluence', description: 'Wiki aziendale e documentazione', technologies: 'Atlassian Confluence;PostgreSQL', primaryTechnologies: 'Atlassian Confluence', applicationOwner: 'Anna Fontana', area: 'Knowledge Management', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'Knowledge', processL2: 'Documentation', processL3: 'Collaboration' },
      { alias: 'gitlab-ci', name: 'GitLab CI', description: 'Repository Git e CI/CD', technologies: 'GitLab;Jenkins;Docker', primaryTechnologies: 'GitLab;Jenkins;Docker', applicationOwner: 'Marco Sala', area: 'DevOps', licensingModel: 'Subscription / Open Source', cotsCustom: 'Custom/COTS', status: 'Production', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Development', processL2: 'CI/CD', processL3: 'Build & Deploy' },
      { alias: 'custom-hr-portal', name: 'Custom HR Portal', description: 'Portale HR interno (custom)', technologies: 'Node.js;MySQL;Nginx', primaryTechnologies: 'Node.js', applicationOwner: 'Elisa Moretti', area: 'HR', licensingModel: 'Internal', cotsCustom: 'Custom', status: 'Development', target: 'Target', cloud: 'OnPrem', processL1: 'HR', processL2: 'Employee Services', processL3: 'Onboarding & Payroll' },
      { alias: 'sap-successfactors', name: 'SAP SuccessFactors', description: 'Gestione talenti e HR cloud', technologies: 'SuccessFactors', primaryTechnologies: 'SuccessFactors', applicationOwner: 'Elisa Moretti', area: 'HR', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'HR', processL2: 'Talent Management', processL3: 'Performance Management' },
      { alias: 'exchange-online', name: 'Microsoft Exchange Online', description: 'Email aziendale cloud', technologies: 'Exchange Online;Azure AD', primaryTechnologies: 'Exchange Online', applicationOwner: 'IT Email Team', area: 'Communication', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'Communication', processL2: 'Email', processL3: 'Messaging' },
      { alias: 'active-directory', name: 'Active Directory', description: 'Directory services e autenticazione', technologies: 'Windows AD;LDAP', primaryTechnologies: 'Windows AD', applicationOwner: 'IT Security', area: 'Security & Identity', licensingModel: 'Microsoft License', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Security & Identity', processL2: 'Identity & Access', processL3: 'Authentication' },
      { alias: 'oracle-database', name: 'Oracle Database', description: 'DB centrale per applicazioni legacy', technologies: 'Oracle DB', primaryTechnologies: 'Oracle DB', applicationOwner: 'DBA Team', area: 'Data Management', licensingModel: 'Perpetual + Support', cotsCustom: 'COTS', status: 'Production', target: 'No-Target', cloud: 'OnPrem', processL1: 'Data', processL2: 'RDBMS', processL3: 'Transactional DB' },
      { alias: 'myanalytics-dashboard', name: 'MyAnalytics Dashboard', description: 'Dashboard analitiche (custom)', technologies: 'Python;PostgreSQL;Tableau', primaryTechnologies: 'Python;Tableau', applicationOwner: 'Data Science', area: 'Analytics', licensingModel: 'Internal / Subscription', cotsCustom: 'Custom', status: 'Testing', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Analytics', processL2: 'Reporting', processL3: 'Dashboards' },
      { alias: 'messaging', name: 'Messaging', description: 'Event streaming platform', technologies: 'Apache Kafka;Zookeeper', primaryTechnologies: 'Apache Kafka;Zookeeper', applicationOwner: 'Platform Team', area: 'Integration', licensingModel: 'Open Source / Support', cotsCustom: 'Custom', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Integration', processL2: 'Messaging', processL3: 'Event Streaming' },
      { alias: 'redis-cache', name: 'Redis Cache', description: 'Caching layer per applicazioni web', technologies: 'Redis', primaryTechnologies: 'Redis', applicationOwner: 'Platform Team', area: 'Performance', licensingModel: 'Open Source', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Performance', processL2: 'Caching', processL3: 'Session Management' },
      { alias: 'webfarm', name: 'Webfarm', description: 'Reverse proxy e web server', technologies: 'Nginx;Linux', primaryTechnologies: 'Nginx', applicationOwner: 'Web Team', area: 'Infrastructure', licensingModel: 'Open Source', cotsCustom: 'Custom', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Delivery', processL2: 'Web Serving', processL3: 'Reverse Proxy' },
      { alias: 'ecommerce-platform', name: 'E-Commerce Platform', description: 'Piattaforma e-commerce (COTS + custom)', technologies: 'Magento;MySQL;Redis', primaryTechnologies: 'Magento', applicationOwner: 'E-Commerce Team', area: 'Commerce', licensingModel: 'Subscription + Custom', cotsCustom: 'Custom/COTS', status: 'Production', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Commerce', processL2: 'Order Management', processL3: 'Checkout & Payment' },
      { alias: 'data-lake', name: 'Data Lake', description: 'Data lake per analytics', technologies: 'Hadoop;Spark;HDFS', primaryTechnologies: 'Hadoop;Spark;HDFS', applicationOwner: 'Big Data Team', area: 'Data & Analytics', licensingModel: 'Open Source', cotsCustom: 'Custom', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Data', processL2: 'Storage', processL3: 'Analytics' },
      { alias: 'monitoring-logging', name: 'Monitoring & Logging', description: 'Stack di monitoraggio e log centralizzati', technologies: 'ELK Stack;Prometheus;Grafana', primaryTechnologies: 'ELK Stack;Prometheus;Grafana', applicationOwner: 'SRE Team', area: 'Observability', licensingModel: 'Open Source / Subscription', cotsCustom: 'Custom', status: 'Production', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Observability', processL2: 'Monitoring', processL3: 'Alerting & Dashboards' },
      { alias: 'payment-gateway', name: 'Payment Gateway', description: 'Gateway pagamenti esterno', technologies: 'Stripe;Tokenization', primaryTechnologies: 'Stripe', applicationOwner: 'Finance IT', area: 'Payments', licensingModel: 'Transaction Fees', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-SaaS', processL1: 'Payments', processL2: 'Payment Processing', processL3: 'Card Tokenization' },
      { alias: 'backup-recovery', name: 'Backup & Recovery', description: 'Soluzione backup e DR orchestration', technologies: 'Veeam;Backup Exec', primaryTechnologies: 'Veeam', applicationOwner: 'IT Ops', area: 'Continuity', licensingModel: 'Perpetual + Support', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'OnPrem', processL1: 'Continuity', processL2: 'Backup', processL3: 'Recovery' },
      { alias: 'siem-platform', name: 'SIEM Platform', description: 'Security Information and Event Management', technologies: 'Splunk;SOAR', primaryTechnologies: 'Splunk', applicationOwner: 'Security Team', area: 'Security', licensingModel: 'Subscription', cotsCustom: 'COTS', status: 'Production', target: 'Target', cloud: 'Cloud-IaaS/PaaS', processL1: 'Security Operations', processL2: 'Threat Management', processL3: 'SIEM' },
    ];

    const farmsData = [
      { name: 'OnPrem Physical Farm Rome', Type: 'physical_farm', location: 'Rome-DC1', Hosting: 'OnPrem', provider: 'Dell', description: 'Production physical servers farm for critical workloads' },
      { name: 'OnPrem Physical Farm Milan', Type: 'physical_farm', location: 'Milan-DC2', Hosting: 'OnPrem', provider: 'Dell', description: 'DR physical servers farm' },
      { name: 'OnPrem VMware vSphere Cluster', Type: 'virtual_farm', location: 'Florence-DC1', Hosting: 'OnPrem', provider: 'VMware', description: 'VMware virtualization cluster for application hosting' },
      { name: 'OnPrem Kubernetes Cluster', Type: 'container_farm', location: 'Rome-DC1', Hosting: 'OnPrem', provider: 'Kubernetes', description: 'Kubernetes cluster for microservices' },
      { name: 'AWS Private VPC eu-west-1', Type: 'aws_private', location: 'eu-west-1', Hosting: 'AWS', provider: 'AWS', description: 'AWS infrastructure for cloud-native applications' },
      { name: 'AWS EKS Cluster us-east-1', Type: 'aws_public', location: 'us-east-1', Hosting: 'AWS', provider: 'AWS', description: 'AWS Elastic Kubernetes Service cluster' },
      { name: 'Azure AKS West Europe', Type: 'azure_public', location: 'westeurope', Hosting: 'Azure', provider: 'Azure', description: 'Azure Kubernetes Service for enterprise workloads' },
      { name: 'GCP GKE europe-west1', Type: 'google_private', location: 'europe-west1', Hosting: 'Google', provider: 'GCP', description: 'Google Kubernetes Engine for data processing' },
      { name: 'Hybrid Multi-Cloud Platform', Type: 'hybrid', location: 'Multi-Region', Hosting: 'Hybrid', provider: 'Various', description: 'Multi-cloud hybrid infrastructure spanning on-premises and public clouds' },
    ];

    await db.insert(settings).values(settingsData.map(s => ({ ...s, createdAt: now(), updatedAt: now() })));
    await db.insert(capabilities).values(capabilitiesData.map(c => ({ ...c, createdAt: now(), updatedAt: now() })));
    await db.insert(applications).values(applicationsData.map(a => ({ ...a, createdAt: now(), updatedAt: now() })));
    
    const insertedFarms: { id: number; name: string }[] = [];
    for (const farmData of farmsData) {
      const result = await db.insert(farms).values({ ...farmData, createdAt: now(), updatedAt: now() }).returning({ id: farms.id, name: farms.name });
      insertedFarms.push(result[0]);
    }

    const machinesData = [
      { farmName: 'OnPrem Physical Farm Rome', name: 'ROME-SRV-001', hostname: 'rome-srv-001.corp.local', Type: 'Physical', os: 'RHEL 8', ipAddress: '10.0.1.10', provider: 'Dell', status: 'Running' },
      { farmName: 'OnPrem Physical Farm Rome', name: 'ROME-SRV-002', hostname: 'rome-srv-002.corp.local', Type: 'Physical', os: 'RHEL 8', ipAddress: '10.0.1.11', provider: 'Dell', status: 'Running' },
      { farmName: 'OnPrem Physical Farm Milan', name: 'MILAN-SRV-001', hostname: 'milan-srv-001.corp.local', Type: 'Physical', os: 'RHEL 8', ipAddress: '10.0.2.10', provider: 'Dell', status: 'Running' },
      { farmName: 'OnPrem VMware vSphere Cluster', name: 'VM-APP-001', hostname: 'vm-app-001.corp.local', Type: 'Virtual', os: 'Windows Server 2022', ipAddress: '10.0.3.10', provider: 'VMware', status: 'Running' },
      { farmName: 'OnPrem VMware vSphere Cluster', name: 'VM-APP-002', hostname: 'vm-app-002.corp.local', Type: 'Virtual', os: 'Ubuntu 22.04', ipAddress: '10.0.3.11', provider: 'VMware', status: 'Running' },
      { farmName: 'OnPrem Kubernetes Cluster', name: 'K8S-WORKER-001', hostname: 'k8s-worker-001.corp.local', Type: 'Container', os: 'Ubuntu 22.04', ipAddress: '10.0.4.10', provider: 'Kubernetes', status: 'Running' },
      { farmName: 'OnPrem Kubernetes Cluster', name: 'K8S-WORKER-002', hostname: 'k8s-worker-002.corp.local', Type: 'Container', os: 'Ubuntu 22.04', ipAddress: '10.0.4.11', provider: 'Kubernetes', status: 'Running' },
      { farmName: 'AWS Private VPC eu-west-1', name: 'AWS-EC2-PROD-001', hostname: 'ec2-prod-001.eu-west-1.aws', Type: 'Virtual', os: 'Amazon Linux 2', ipAddress: '172.31.1.10', provider: 'AWS', status: 'Running' },
      { farmName: 'AWS EKS Cluster us-east-1', name: 'EKS-NODE-001', hostname: 'eks-node-001.us-east-1.aws', Type: 'Container', os: 'Amazon Linux 2', ipAddress: '172.31.2.10', provider: 'AWS', status: 'Running' },
      { farmName: 'Azure AKS West Europe', name: 'AKS-NODE-001', hostname: 'aks-node-001.westeurope.azure', Type: 'Container', os: 'Ubuntu 20.04', ipAddress: '10.240.0.10', provider: 'Azure', status: 'Running' },
      { farmName: 'GCP GKE europe-west1', name: 'GKE-NODE-001', hostname: 'gke-node-001.europe-west1.gcp', Type: 'Container', os: 'Container-Optimized OS', ipAddress: '10.128.0.10', provider: 'GCP', status: 'Running' },
      { farmName: 'Hybrid Multi-Cloud Platform', name: 'ANTHOS-NODE-001', hostname: 'anthos-node-001.hybrid', Type: 'Container', os: 'Ubuntu 22.04', ipAddress: '10.200.0.10', provider: 'Anthos', status: 'Running' },
    ];

    const machinesToInsert = machinesData.map(m => {
      const farm = insertedFarms.find(f => f.name === m.farmName);
      return {
        farmId: farm?.id || 1,
        name: m.name,
        hostname: m.hostname,
        Type: m.Type,
        os: m.os,
        ipAddress: m.ipAddress,
        provider: m.provider,
        status: m.status,
        createdAt: now(),
        updatedAt: now(),
      };
    });

    await db.insert(machines).values(machinesToInsert);

    const technologiesData = [
      { name: 'Salesforce Platform', category: 'CRM', vendor: 'Salesforce', version: 'Winter 24', iconName: 'salesforce', layerL0: 'Application', processL1: 'Marketing', processL2: 'CRM', processL3: 'Advertising & Analytics' },
      { name: 'SAP S/4HANA', category: 'ERP', vendor: 'SAP', version: '2023', iconName: 'sap', layerL0: 'Application', processL1: 'Finance', processL2: 'ERP', processL3: 'General Ledger' },
      { name: 'ServiceNow Platform', category: 'ITSM', vendor: 'ServiceNow', version: 'Vancouver', iconName: 'servicenow', layerL0: 'Application', processL1: 'IT', processL2: 'ITSM', processL3: 'Incident Management' },
      { name: 'Atlassian Jira', category: 'Project Management', vendor: 'Atlassian', version: '9.12', iconName: 'jira', layerL0: 'Application', processL1: 'R&D', processL2: 'Project Management', processL3: 'Agile Delivery' },
      { name: 'Atlassian Confluence', category: 'Collaboration', vendor: 'Atlassian', version: '8.5', iconName: 'confluence', layerL0: 'Application', processL1: 'Knowledge', processL2: 'Documentation', processL3: 'Collaboration' },
      { name: 'GitLab', category: 'DevOps', vendor: 'GitLab', version: '16.7', iconName: 'gitlab', layerL0: 'Platform', processL1: 'Development', processL2: 'CI/CD', processL3: 'Build & Deploy' },
      { name: 'Jenkins', category: 'CI/CD', vendor: 'Jenkins', version: '2.426', iconName: 'jenkins', layerL0: 'Platform', processL1: 'Development', processL2: 'CI/CD', processL3: 'Build & Deploy' },
      { name: 'Docker', category: 'Containerization', vendor: 'Docker', version: '24.0', iconName: 'docker', layerL0: 'Platform', processL1: 'Development', processL2: 'CI/CD', processL3: 'Build & Deploy' },
      { name: 'Node.js', category: 'Runtime', vendor: 'Node.js Foundation', version: '20.11', iconName: 'nodejs', layerL0: 'Platform', processL1: 'HR', processL2: 'Employee Services', processL3: 'Onboarding & Payroll' },
      { name: 'SuccessFactors', category: 'HCM', vendor: 'SAP', version: '2H 2023', iconName: 'successfactors', layerL0: 'Application', processL1: 'HR', processL2: 'Talent Management', processL3: 'Performance Management' },
      { name: 'Exchange Online', category: 'Email', vendor: 'Microsoft', version: 'Current', iconName: 'exchange', layerL0: 'Application', processL1: 'Communication', processL2: 'Email', processL3: 'Messaging' },
      { name: 'Windows AD', category: 'Identity', vendor: 'Microsoft', version: '2022', iconName: 'activedirectory', layerL0: 'Infrastructure', processL1: 'Security & Identity', processL2: 'Identity & Access', processL3: 'Authentication' },
      { name: 'Oracle DB', category: 'Database', vendor: 'Oracle', version: '19c', iconName: 'oracle', layerL0: 'Data', processL1: 'Data', processL2: 'RDBMS', processL3: 'Transactional DB' },
      { name: 'Python', category: 'Programming Language', vendor: 'Python Software Foundation', version: '3.12', iconName: 'python', layerL0: 'Platform', processL1: 'Analytics', processL2: 'Reporting', processL3: 'Dashboards' },
      { name: 'Tableau', category: 'Analytics', vendor: 'Salesforce', version: '2023.3', iconName: 'tableau', layerL0: 'Application', processL1: 'Analytics', processL2: 'Reporting', processL3: 'Dashboards' },
      { name: 'Apache Kafka', category: 'Messaging', vendor: 'Apache', version: '3.6', iconName: 'kafka', layerL0: 'Platform', processL1: 'Integration', processL2: 'Messaging', processL3: 'Event Streaming' },
      { name: 'Zookeeper', category: 'Coordination', vendor: 'Apache', version: '3.8', iconName: 'zookeeper', layerL0: 'Platform', processL1: 'Integration', processL2: 'Messaging', processL3: 'Event Streaming' },
      { name: 'Redis', category: 'Cache', vendor: 'Redis', version: '7.2', iconName: 'redis', layerL0: 'Data', processL1: 'Performance', processL2: 'Caching', processL3: 'Session Management' },
      { name: 'Nginx', category: 'Web Server', vendor: 'Nginx', version: '1.25', iconName: 'nginx', layerL0: 'Infrastructure', processL1: 'Delivery', processL2: 'Web Serving', processL3: 'Reverse Proxy' },
      { name: 'Magento', category: 'E-commerce', vendor: 'Adobe', version: '2.4.6', iconName: 'magento', layerL0: 'Application', processL1: 'Commerce', processL2: 'Order Management', processL3: 'Checkout & Payment' },
      { name: 'Hadoop', category: 'Big Data', vendor: 'Apache', version: '3.3', iconName: 'hadoop', layerL0: 'Platform', processL1: 'Data', processL2: 'Storage', processL3: 'Analytics' },
      { name: 'Spark', category: 'Processing', vendor: 'Apache', version: '3.5', iconName: 'spark', layerL0: 'Platform', processL1: 'Data', processL2: 'Storage', processL3: 'Analytics' },
      { name: 'HDFS', category: 'Storage', vendor: 'Apache', version: '3.3', iconName: 'hdfs', layerL0: 'Data', processL1: 'Data', processL2: 'Storage', processL3: 'Analytics' },
      { name: 'ELK Stack', category: 'Monitoring', vendor: 'Elastic', version: '8.11', iconName: 'elastic', layerL0: 'Platform', processL1: 'Observability', processL2: 'Monitoring', processL3: 'Alerting & Dashboards' },
      { name: 'Prometheus', category: 'Monitoring', vendor: 'CNCF', version: '2.48', iconName: 'prometheus', layerL0: 'Platform', processL1: 'Observability', processL2: 'Monitoring', processL3: 'Alerting & Dashboards' },
      { name: 'Grafana', category: 'Visualization', vendor: 'Grafana Labs', version: '10.2', iconName: 'grafana', layerL0: 'Application', processL1: 'Observability', processL2: 'Monitoring', processL3: 'Alerting & Dashboards' },
      { name: 'Stripe', category: 'Payment', vendor: 'Stripe', version: 'API 2023-10-16', iconName: 'stripe', layerL0: 'Application', processL1: 'Payments', processL2: 'Payment Processing', processL3: 'Card Tokenization' },
      { name: 'Veeam', category: 'Backup', vendor: 'Veeam', version: '12', iconName: 'veeam', layerL0: 'Infrastructure', processL1: 'Continuity', processL2: 'Backup', processL3: 'Recovery' },
      { name: 'Splunk', category: 'SIEM', vendor: 'Splunk', version: '9.2', iconName: 'splunk', layerL0: 'Application', processL1: 'Security Operations', processL2: 'Threat Management', processL3: 'SIEM' },
      { name: 'PostgreSQL', category: 'Database', vendor: 'PostgreSQL', version: '16.1', iconName: 'postgresql', layerL0: 'Data' },
      { name: 'MySQL', category: 'Database', vendor: 'Oracle', version: '8.0', iconName: 'mysql', layerL0: 'Data' },
      { name: 'Heroku', category: 'PaaS', vendor: 'Salesforce', version: 'Current', iconName: 'heroku', layerL0: 'Platform' },
      { name: 'Azure AD', category: 'Identity', vendor: 'Microsoft', version: 'Current', iconName: 'azuread', layerL0: 'Infrastructure' },
      { name: 'Linux', category: 'Operating System', vendor: 'Various', version: 'Kernel 6.6', iconName: 'linux', layerL0: 'Infrastructure' },
    ];

    await db.insert(technologies).values(technologiesData.map(t => ({ ...t, createdAt: now(), updatedAt: now() })));

    return Response.json({ 
      success: true, 
      counts: {
        settings: settingsData.length,
        capabilities: capabilitiesData.length,
        applications: applicationsData.length,
        technologies: technologiesData.length,
        farms: farmsData.length,
        machines: machinesData.length
      }
    });

  } catch (error) {
    console.error("Reset DB error:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
