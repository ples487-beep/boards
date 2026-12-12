// server/serve.js — o nosso servidor HTTP mínimo
// Regra do projeto: só podemos usar o módulo nativo "http", sem frameworks.

import http from "node:http";

const PORT = 3000; // porta onde o servidor vai "ouvir"

const server = http.createServer((req, res) => {
  // Cada pedido (request) que chega recebe uma resposta (response).
  console.log(`Pedido recebido: ${req.method} ${req.url}`);

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ mensagem: "Ola do servidor Boards!" }));
});

server.listen(PORT, () => {
  console.log(`Servidor a correr em http://localhost:${PORT}`);
});