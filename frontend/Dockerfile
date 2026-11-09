FROM node:22-bookworm-slim
WORKDIR /app
ARG BACKEND_API_ORIGIN=http://backend:3001
ENV BACKEND_API_ORIGIN=$BACKEND_API_ORIGIN
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "run", "start"]
