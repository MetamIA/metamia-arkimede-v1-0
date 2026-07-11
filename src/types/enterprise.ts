export interface Application {
  id: number;
  alias: string;
  name: string;
  description: string | null;
  technologies: string | null;
  primaryTechnologies: string | null;
  applicationOwner: string | null;
  area: string | null;
  licensingModel: string | null;
  cotsCustom: string | null;
  status: string | null;
  target: string | null;
  cloud: string | null;
  processL1: string | null;
  processL2: string | null;
  processL3: string | null;
  notes: string | null;
  mainApplication: string | null;
  layerL0: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Technology {
  id: number;
  name: string;
  category: string | null;
  vendor: string | null;
  version: string | null;
  iconName: string | null;
  layerL0: string | null;
  processL1: string | null;
  processL2: string | null;
  processL3: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Infrastructure {
  id: number;
  name: string;
  Type: string | null;
  location: string | null;
  specifications: string | null;
  applications: string | null;
  status: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Farm {
  id: number;
  name: string;
  Type: string | null;
  location: string | null;
  Hosting: string | null;
  provider: string | null;
  description: string | null;
  technologies: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Machine {
  id: number;
  farmId: number;
  name: string;
  hostname: string | null;
  Type: string | null;
  os: string | null;
  cpu: string | null;
  ramGb: string | null;
  storageGb: string | null;
  ipAddress: string | null;
  provider: string | null;
  status: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ViewType = 'applications' | 'technologies' | 'infrastructure';