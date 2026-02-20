# Usa uma imagem estável do Node.js
FROM node:20-slim

# Instala dependências do sistema necessárias para o Prisma e PostgreSQL
RUN apt-get update && apt-get install -y openssl libssl-dev && rm -rf /var/lib/apt/lists/*

# Define o diretório de trabalho
WORKDIR /app

# Copia os arquivos de dependências
COPY package*.json ./
COPY prisma ./prisma/

# Instala as dependências
RUN npm install

# Copia o restante do código
COPY . .

# Gera o cliente do Prisma
RUN npx prisma generate

# Exponha a porta do Express (baseado no seu app.js)
EXPOSE 3001

# Comando para rodar as migrações e iniciar o servidor
CMD npx prisma migrate deploy && npm start