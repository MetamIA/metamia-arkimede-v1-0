# 🤖 Configurazione Provider AI Gratuiti

## ✅ Implementazione Completata

I moduli **Enterprise Architect** e **Solution Architect** ora utilizzano **Groq** come provider AI gratuito principale.

---

## 📋 Provider AI Configurati

### 🌟 **Groq** (RACCOMANDATO - Principale)
- **Modello**: Mixtral-8x7b-32768
- **Velocità**: 10x più veloce di OpenAI
- **Limiti FREE**: 
  - 30 richieste/minuto
  - 14,400 richieste/giorno
- **Costo**: $0 (completamente gratuito)
- **Utilizzo**: 
  - Solution Architect (generazione infrastrutture)
  - Enterprise Architect Chatbot (analisi database)

### 🔄 **Google Gemini** (Fallback)
- **Modello**: Gemini 2.0 Flash
- **Utilizzo**: Fallback automatico se Groq non è configurato
- **Configurazione**: chiave `GOOGLE_GENERATIVE_AI_API_KEY` in `.env.local`

---

## 🔑 Come Ottenere la Chiave API Graq (GRATUITA)

### Passo 1: Registrazione
1. Vai su: **https://console.groq.com**
2. Clicca su "Sign Up" (registrazione gratuita)
3. Usa email o account Google
4. **NO carta di credito richiesta** ✅

### Passo 2: Verifica Email
1. Controlla la tua email
2. Clicca sul link di verifica
3. Completa la registrazione

### Passo 3: Crea API Key
1. Dopo il login, vai alla console: https://console.groq.com
2. Nel menu laterale sinistro, clicca su "**API Keys**"
3. Clicca su "**Create New Secret Key**" (o "Create API Key")
4. Dai un nome alla chiave (es: "Enterprise Architect")
5. **COPIA SUBITO LA CHIAVE** (non sarà più visibile dopo)

### Passo 4: Aggiungi al File .env.local
1. Apri il file `.env.local` nella root del progetto
2. Trova la riga: `GROQ_API_KEY=`
3. Incolla la tua chiave dopo l'uguale:
   ```
   GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
4. Salva il file

### Passo 5: Riavvia il Server
```bash
# Il server si riavvierà automaticamente
# Oppure riavvia manualmente se necessario
```

---

## 📊 Confronto Provider AI Gratuiti

| Provider | Gratuito | Velocità | Limite Free | JSON Strutturato | Registrazione |
|----------|----------|----------|-------------|------------------|---------------|
| **Groq** | ✅ | ⚡⚡⚡⚡⚡ | 30 req/min | ✅ Nativo | Email (no CC) |
| **Ollama** | ✅ | ⚡⚡⚡ | ∞ Locale | ✅ Nativo | No (locale) |
| **Hugging Face** | ⚠️ | ⚡⚡ | $0.10/mese | ⚠️ Limitato | Email |
| **Together AI** | ⚠️ | ⚡⚡⚡ | $25 crediti | ✅ | Email (CC opzionale) |
| **Google Gemini** | ✅ | ⚡⚡⚡⚡ | 15 req/min | ✅ | Account Google |

---

## 🛠️ Alternative e Opzioni Avanzate

### Opzione 1: Ollama (Locale - Zero Costo)
Se vuoi eseguire l'AI in locale senza dipendere da servizi esterni:

```bash
# Installa Ollama
curl -fsSL https://ollama.ai/install.sh | sh

# Scarica un modello
ollama pull mistral

# Avvia il server (porta 11434)
ollama serve
```

Poi modifica i file API per usare Ollama:
```typescript
import { ollama } from "@ai-sdk/ollama";
const model = ollama("mistral");
```

### Opzione 2: Hugging Face Inference API
Per sperimentare con modelli open source:

1. Registrati su: https://huggingface.co/join
2. Vai a: https://huggingface.co/settings/tokens
3. Crea un "Access Token"
4. Aggiungi a `.env.local`:
   ```
   HUGGINGFACE_API_KEY=hf_xxxxxxxxxx
   ```

### Opzione 3: Together AI
Per modelli LLaMA e Mistral ospitati:

1. Registrati su: https://api.together.xyz
2. Ottieni $25 crediti gratuiti
3. Crea API key
4. Aggiungi a `.env.local`:
   ```
   TOGETHER_API_KEY=xxxxxxxxxxxxx
   ```

---

## 🧪 Test dei Provider

### Test Solution Architect
1. Vai su: `/solution-architect`
2. Inserisci un prompt: "Crea 2 web server e 1 database MySQL"
3. Verifica che generi i componenti

### Test Enterprise Architect Chatbot
1. Vai su: `/chatbot`
2. Fai una domanda: "Quante applicazioni ci sono nel database?"
3. Verifica la risposta

---

## ⚙️ Configurazione Multi-Provider

Il sistema supporta **fallback automatico**:

1. **Priorità 1**: Groq (se `GROQ_API_KEY` è configurata)
2. **Priorità 2**: Google Gemini (se `GOOGLE_GENERATIVE_AI_API_KEY` è configurata)
3. **Errore**: Se nessuna chiave è configurata

Puoi vedere quale provider viene usato nei log del server:
```
Using AI provider: groq
```

---

## 📈 Limiti e Raccomandazioni

### Limiti Free Tier Groq
- **30 richieste/minuto**: Sufficiente per uso normale
- **14,400 richieste/giorno**: ~600 richieste/ora
- **No scadenza**: Il tier gratuito non scade

### Best Practices
1. **Usa Groq** per la maggior parte dei casi (veloce + gratuito)
2. **Ollama locale** per sviluppo offline o privacy
3. **Google Gemini** come fallback (già configurato)

### Se Superi i Limiti
- Groq: Attendi 1 minuto o usa un'altra API key
- Ollama: Nessun limite (locale)
- Gemini: Ha un suo limite separato

---

## 🐛 Troubleshooting

### Errore: "GROQ_API_KEY not configured"
**Soluzione**: 
1. Verifica che la chiave sia nel file `.env.local`
2. Riavvia il server di sviluppo
3. Controlla che la chiave inizi con `gsk_`

### Errore: "Rate limit exceeded"
**Soluzione**: 
1. Attendi 60 secondi
2. Oppure il sistema passerà automaticamente a Google Gemini

### Errore: "No AI provider configured"
**Soluzione**: 
1. Configura almeno una chiave: `GROQ_API_KEY` o `GOOGLE_GENERATIVE_AI_API_KEY`
2. Riavvia il server

---

## 📚 Risorse Utili

- **Groq Console**: https://console.groq.com
- **Groq Docs**: https://console.groq.com/docs/quickstart
- **Ollama**: https://ollama.ai
- **Vercel AI SDK**: https://sdk.vercel.ai/docs

---

## 💡 Modelli Disponibili su Groq

| Modello | Contesto | Velocità | Uso Raccomandato |
|---------|----------|----------|------------------|
| **mixtral-8x7b-32768** | 32k tokens | ⚡⚡⚡⚡⚡ | Infrastrutture, Analisi |
| **llama2-70b-4096** | 4k tokens | ⚡⚡⚡⚡ | Ragionamento complesso |
| **gemma-7b-it** | 8k tokens | ⚡⚡⚡⚡⚡ | Task tecnici |

**Il progetto usa**: `mixtral-8x7b-32768` (migliore per JSON strutturato)

---

## ✅ Checklist Setup

- [ ] Registrato account Groq
- [ ] Creata API key
- [ ] Aggiunta chiave a `.env.local` (riga `GROQ_API_KEY=`)
- [ ] Riavviato server di sviluppo
- [ ] Testato Solution Architect
- [ ] Testato Enterprise Architect Chatbot

---

**🎉 Setup Completato!** I tuoi moduli ora usano AI gratuita e velocissima!
