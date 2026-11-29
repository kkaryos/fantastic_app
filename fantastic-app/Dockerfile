FROM node:22-alpine

ENV NODE_ENV=production \
    HOST=127.0.0.1 \
    PORT=5173

WORKDIR /opt/SCHOOL/fantastic-app
COPY . .

# The project has no runtime npm dependencies. The server serves the checked-in
# source assets and the read-only archive API; paper figures are mounted below.
RUN chown -R node:node /opt/SCHOOL

USER node
EXPOSE 5173
CMD ["node", "scripts/dev.mjs"]
