FROM node:latest
WORKDIR /app
COPY . .
ENV DATABASE_PASSWORD=supersecret123
RUN npm install --production
EXPOSE 3000
CMD ["node", "server.mjs"]
