import { db } from '@/db';
import { infrastructure } from '@/db/schema';

async function main() {
    const sampleInfrastructure = [
        {
            name: 'PROD-APP-SRV-01',
            type: 'Server',
            location: 'OnPrem',
            specifications: 'Dell PowerEdge R740, 128GB RAM, 2x Intel Xeon Gold 6248R, 4TB SSD RAID10',
            applications: 'SAP S/4HANA;Oracle Database;Active Directory',
            status: 'Active',
            notes: 'Primary production server - datacenter Rome',
            createdAt: new Date('2023-01-15').toISOString(),
            updatedAt: new Date('2024-01-15').toISOString(),
        },
        {
            name: 'PROD-APP-SRV-02',
            type: 'Server',
            location: 'OnPrem',
            specifications: 'Dell PowerEdge R740, 128GB RAM, 2x Intel Xeon Gold 6248R, 4TB SSD RAID10',
            applications: 'SAP S/4HANA;Oracle Database',
            status: 'Active',
            notes: 'Secondary production server - datacenter Rome',
            createdAt: new Date('2023-01-15').toISOString(),
            updatedAt: new Date('2024-01-15').toISOString(),
        },
        {
            name: 'AWS-EKS-CLUSTER-PROD',
            type: 'Container',
            location: 'AWS',
            specifications: 'EKS 1.28, 20 nodes t3.xlarge, 80 vCPU total, 320GB RAM total',
            applications: 'GitLab CI;Redis Cache;MyAnalytics Dashboard;E-Commerce Platform;Monitoring & Logging',
            status: 'Active',
            notes: 'Production Kubernetes cluster - eu-west-1',
            createdAt: new Date('2023-06-10').toISOString(),
            updatedAt: new Date('2024-01-20').toISOString(),
        },
        {
            name: 'AZURE-VM-WEB-01',
            type: 'VM',
            location: 'Azure',
            specifications: 'Standard_D8s_v4, 8 vCPU, 32GB RAM, 256GB Premium SSD',
            applications: 'Webfarm',
            status: 'Active',
            notes: 'Web application VM - West Europe region',
            createdAt: new Date('2023-03-22').toISOString(),
            updatedAt: new Date('2024-01-18').toISOString(),
        },
        {
            name: 'STORAGE-NAS-01',
            type: 'Storage',
            location: 'OnPrem',
            specifications: 'NetApp FAS8300, 200TB usable capacity, NFS/SMB protocols',
            applications: 'Data Lake;Backup & Recovery',
            status: 'Active',
            notes: 'Primary storage array - datacenter Milan',
            createdAt: new Date('2022-11-05').toISOString(),
            updatedAt: new Date('2024-01-10').toISOString(),
        },
        {
            name: 'KAFKA-CLUSTER-PROD',
            type: 'VM',
            location: 'OnPrem',
            specifications: '3 nodes: 16 vCPU each, 64GB RAM each, 2TB SSD each',
            applications: 'Messaging',
            status: 'Active',
            notes: 'Kafka production cluster - 3 brokers with replication factor 3',
            createdAt: new Date('2023-04-18').toISOString(),
            updatedAt: new Date('2024-01-22').toISOString(),
        },
        {
            name: 'GCP-COMPUTE-ENGINE-DEV',
            type: 'VM',
            location: 'GCP',
            specifications: 'n2-standard-8, 8 vCPU, 32GB RAM, 500GB SSD',
            applications: 'Custom HR Portal',
            status: 'Active',
            notes: 'Development environment - europe-west1',
            createdAt: new Date('2023-07-12').toISOString(),
            updatedAt: new Date('2024-01-16').toISOString(),
        },
        {
            name: 'NETWORK-LB-PROD-01',
            type: 'Network',
            location: 'OnPrem',
            specifications: 'F5 BIG-IP i5800, 40Gbps throughput, SSL offloading',
            applications: 'Webfarm;E-Commerce Platform',
            status: 'Active',
            notes: 'Primary load balancer - datacenter Rome',
            createdAt: new Date('2023-02-08').toISOString(),
            updatedAt: new Date('2024-01-14').toISOString(),
        },
        {
            name: 'BACKUP-STORAGE-01',
            type: 'Storage',
            location: 'OnPrem',
            specifications: 'Dell EMC Data Domain DD6900, 500TB capacity, deduplication enabled',
            applications: 'Backup & Recovery',
            status: 'Active',
            notes: 'Backup target storage - datacenter Milan',
            createdAt: new Date('2022-12-20').toISOString(),
            updatedAt: new Date('2024-01-12').toISOString(),
        },
        {
            name: 'DEV-APP-SRV-01',
            type: 'Server',
            location: 'OnPrem',
            specifications: 'HP ProLiant DL380 Gen10, 64GB RAM, 2x Intel Xeon Silver 4214, 2TB SSD RAID1',
            applications: 'Custom HR Portal;MyAnalytics Dashboard',
            status: 'Maintenance',
            notes: 'Development and testing server - scheduled maintenance Q1 2024',
            createdAt: new Date('2023-05-30').toISOString(),
            updatedAt: new Date('2024-01-25').toISOString(),
        }
    ];

    await db.insert(infrastructure).values(sampleInfrastructure);
    
    console.log('✅ Infrastructure seeder completed successfully');
}

main().catch((error) => {
    console.error('❌ Seeder failed:', error);
});