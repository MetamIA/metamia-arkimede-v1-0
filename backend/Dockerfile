# ARKimede · API FastAPI del metamodello, assistenti AI e dati di esempio (Python 3.14, utente non root).
FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
# correzioni di sicurezza del sistema base (Trivy, SEC-08)
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*
COPY requirements.txt ./
# pip serve solo alla build: a runtime si toglie (include una copia di setuptools con CVE note)
RUN pip install --no-cache-dir --upgrade "setuptools>=78.1.1" && pip install --no-cache-dir -r requirements.txt \
 && python -m pip uninstall -y pip
COPY . .
# /chiavi: punto di montaggio del volume delle chiavi dell'IdP, creato con questo proprietario
RUN useradd --system --uid 10001 --home /app arkimede && mkdir -p /chiavi && chown arkimede /chiavi
USER arkimede
EXPOSE 8000
# solo l'API: migrazioni (la 003 carica i dati di esempio) e ruoli li esegue prima il servizio «preparazione»
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
