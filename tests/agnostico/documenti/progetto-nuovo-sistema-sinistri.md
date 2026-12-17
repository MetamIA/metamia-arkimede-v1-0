# Progetto «Sinistri Next» — documento di architettura (bozza 0.3)

Compagnia: Assicurazioni Adriatiche S.p.A. — Direzione IT, 2 dicembre 2026

## Obiettivo
Sostituire entro il 2028 l'applicazione mainframe **GESIN** (gestione sinistri auto, COBOL/CICS su z/OS, in esercizio dal 1998) con una piattaforma moderna.

## Applicazioni coinvolte
- **GESIN** — gestione sinistri auto, COBOL su mainframe IBM z15, owner: Direzione Sinistri. Da dismettere.
- **Sinistri Next** — nuova piattaforma sinistri, prodotto COTS Guidewire ClaimCenter in SaaS su AWS (eu-south-1, Milano), owner: Direzione Sinistri.
- **PortaleClienti** — portale web e app per la denuncia online, custom in React e Java Spring Boot su Kubernetes (OpenShift on-premise), owner: Direzione Digital.
- **DocHub** — archivio documentale, OpenText Documentum on-premise su Oracle 19c, owner: IT Operations.
- **AntiFrode** — motore antifrode, custom in Python con modelli scikit-learn, su Azure (West Europe), owner: Direzione Sinistri.

## Integrazioni
- PortaleClienti → Sinistri Next: API REST tramite API gateway Kong.
- Sinistri Next → DocHub: SOAP (legacy), da migrare a REST.
- Sinistri Next → AntiFrode: eventi Kafka (Confluent Cloud).
- GESIN ↔ Sinistri Next: migrazione dati batch notturna (IBM DataStage) per 18 mesi di convivenza.

## Infrastruttura
- Data center di Bologna: mainframe IBM z15, cluster OpenShift 4.14 (12 nodi), Oracle Exadata.
- Cloud: AWS (SaaS Guidewire), Azure (AntiFrode).

## Vincoli
- Dati sanitari dei danneggiati: GDPR art. 9, dati in UE.
- IVASS: continuità operativa, RTO 4 ore per la gestione sinistri.
