//server generico

import http from "node:http";

const PORT = 3000; 

const server = http.createServer((req, res) => {
  console.log(`Pedido recebido: ${req.method} ${req.url}`);

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ mensagem: "Ola do servidor Boards!" }));
});

server.listen(PORT, () => {
  console.log(`Servidor a correr em http://localhost:${PORT}`);
});