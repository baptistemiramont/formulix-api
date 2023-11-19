FROM node:19

WORKDIR /api

# COPY package*.json .
COPY . .

RUN npm install
