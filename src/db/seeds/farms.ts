import { db } from '@/db';
import { farms } from '@/db/schema';

async function main() {
    const sampleFarms = [
        {
            name: 'OnPrem Physical Farm Rome',
            type: 'physical_farm',
            location: 'Rome-DC1',
            cloudType: 'OnPrem',
            description: 'Production physical servers farm for critical workloads',
            technologies: 'Dell PowerEdge;VMware ESXi;vSAN;NetApp Storage',
            createdAt: new Date('2022-03-15').toISOString(),
            updatedAt: new Date('2023-06-20').toISOString(),
        },
        {
            name: 'OnPrem Physical Farm Milan',
            type: 'physical_farm',
            location: 'Milan-DC2',
            cloudType: 'OnPrem',
            description: 'Production physical servers farm for critical workloads',
            technologies: 'Dell PowerEdge;VMware ESXi;vSAN;NetApp Storage',
            createdAt: new Date('2022-05-10').toISOString(),
            updatedAt: new Date('2023-08-15').toISOString(),
        },
        {
            name: 'OnPrem VMware vSphere Cluster',
            type: 'virtual_farm',
            location: 'Florence-DC1',
            cloudType: 'OnPrem',
            description: 'VMware virtualization cluster for application hosting',
            technologies: 'VMware vSphere;vCenter;NSX;vSAN',
            createdAt: new Date('2022-07-22').toISOString(),
            updatedAt: new Date('2023-11-10').toISOString(),
        },
        {
            name: 'OnPrem Kubernetes Cluster',
            type: 'container_farm',
            location: 'Rome-DC1',
            cloudType: 'OnPrem',
            description: 'Kubernetes cluster for microservices and containerized applications',
            technologies: 'Kubernetes;Docker;Containerd;Prometheus;Grafana',
            createdAt: new Date('2023-01-08').toISOString(),
            updatedAt: new Date('2024-01-15').toISOString(),
        },
        {
            name: 'AWS Private VPC eu-west-1',
            type: 'aws_private',
            location: 'eu-west-1',
            cloudType: 'AWS',
            description: 'Amazon Web Services infrastructure for cloud-native applications',
            technologies: 'EC2;EBS;VPC;ELB;RDS;S3;CloudWatch',
            createdAt: new Date('2022-09-12').toISOString(),
            updatedAt: new Date('2023-12-05').toISOString(),
        },
        {
            name: 'AWS Public Cloud us-east-1',
            type: 'aws_public',
            location: 'us-east-1',
            cloudType: 'AWS',
            description: 'Amazon Web Services infrastructure for cloud-native applications',
            technologies: 'EC2;EBS;VPC;ELB;RDS;S3;CloudWatch',
            createdAt: new Date('2022-11-18').toISOString(),
            updatedAt: new Date('2024-02-10').toISOString(),
        },
        {
            name: 'Azure Public West Europe',
            type: 'azure_public',
            location: 'westeurope',
            cloudType: 'Azure',
            description: 'Microsoft Azure infrastructure for enterprise workloads',
            technologies: 'Azure VM;Azure VNet;Azure Load Balancer;Azure SQL;Azure Storage',
            createdAt: new Date('2023-02-14').toISOString(),
            updatedAt: new Date('2024-01-25').toISOString(),
        },
        {
            name: 'Azure Private Network Italy North',
            type: 'azure_private',
            location: 'italynorth',
            cloudType: 'Azure',
            description: 'Microsoft Azure infrastructure for enterprise workloads',
            technologies: 'Azure VM;Azure VNet;Azure Load Balancer;Azure SQL;Azure Storage',
            createdAt: new Date('2023-04-20').toISOString(),
            updatedAt: new Date('2023-10-30').toISOString(),
        },
        {
            name: 'GCP Private VPC europe-west1',
            type: 'google_private',
            location: 'europe-west1',
            cloudType: 'Google',
            description: 'Google Cloud Platform for data processing and analytics',
            technologies: 'GCE;VPC;Cloud Load Balancing;Cloud SQL;GCS',
            createdAt: new Date('2022-12-05').toISOString(),
            updatedAt: new Date('2023-09-18').toISOString(),
        },
        {
            name: 'GCP Public Cloud europe-west4',
            type: 'google_public',
            location: 'europe-west4',
            cloudType: 'Google',
            description: 'Google Cloud Platform for data processing and analytics',
            technologies: 'GCE;VPC;Cloud Load Balancing;Cloud SQL;GCS',
            createdAt: new Date('2023-03-10').toISOString(),
            updatedAt: new Date('2024-03-01').toISOString(),
        },
        {
            name: 'Hybrid Multi-Cloud Infrastructure',
            type: 'hybrid',
            location: 'Multi-Region',
            cloudType: 'Hybrid',
            description: 'Multi-cloud hybrid infrastructure spanning on-premises and public clouds',
            technologies: 'VMware vSphere;Kubernetes;EC2;Azure VM;GCE;VPC;Docker;S3;Azure Storage;GCS',
            createdAt: new Date('2023-05-25').toISOString(),
            updatedAt: new Date('2024-02-20').toISOString(),
        },
    ];

    await db.insert(farms).values(sampleFarms);
    
    console.log('✅ Farms seeder completed successfully');
}

main().catch((error) => {
    console.error('❌ Seeder failed:', error);
});