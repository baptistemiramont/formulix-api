FROM node:19

WORKDIR /api

COPY . .

RUN npm install
