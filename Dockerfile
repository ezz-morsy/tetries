FROM emscripten/emsdk:4.0.23 AS build
WORKDIR /app
COPY include/ include/
COPY src/game.cpp src/game.cpp
COPY web/ web/
RUN mkdir dist \
    && cp web/index.html web/style.css web/main.js web/rooms.js dist/ \
    && em++ -std=c++17 -Wall -Wextra -O2 -Iinclude \
       src/game.cpp web/wasm_bindings.cpp \
       -s MODULARIZE=1 -s EXPORT_NAME=createTetrisModule -s ENVIRONMENT=web \
       -o dist/tetris.js

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=build /app/dist/ dist/
COPY server.mjs ./
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
