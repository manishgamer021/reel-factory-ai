FROM node:22-slim

# Install free open-source media tools: FFmpeg + eSpeak NG + crisp Lato & Hindi Devanagari fonts + Python TTS venv
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    espeak-ng \
    fonts-dejavu-core \
    fonts-lato \
    fonts-lohit-deva \
    python3 \
    python3-venv \
    ca-certificates \
  && python3 -m venv /opt/tts-venv \
  && /opt/tts-venv/bin/pip install --no-cache-dir gTTS edge-tts \
  && rm -rf /var/lib/apt/lists/*

ENV PATH="/opt/tts-venv/bin:${PATH}"

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

ENV PORT=3001
EXPOSE 3001
CMD ["node", "server/index.mjs"]
