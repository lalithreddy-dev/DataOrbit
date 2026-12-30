FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY src src
COPY public public
COPY index.html tsconfig.json vite.config.js ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY api api
COPY public public
COPY --from=frontend /app/dist dist
USER 1000
ENV PORT=8021
CMD ["sh","-c","exec python -m uvicorn api.main:app --host 0.0.0.0 --port $PORT --no-access-log"]
