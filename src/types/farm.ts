export interface Farm {
  id: number;
  name: string;
  type: string | null;
  location: string | null;
  cloudType: string | null;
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
  type: string | null;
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

export interface FarmWithMachines extends Farm {
  machines: Machine[];
}
