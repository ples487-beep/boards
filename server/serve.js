const http = require("http");
const crypto = require("crypto");
const {
  client,
  criarUtilizador, procurarUtilizador, verificarLogin, getTema, guardarTema,
  criarBoard, getBoards, getBoard, apagarBoard,
  criarItem, getItems, getItem, atualizarItem, apagarItem,
} = require("./database.js");

const PORT = 3000;

// quem tem login feito: { token, utilizadorId } (perde-se ao reiniciar o servidor)
const sessoes = [];

const server = http.createServer(async (req, res) => {
  console.log(`Pedido recebido: ${req.method} ${req.url}`);

  // permite que a janela do electron faça pedidos ao servidor
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  if (req.method === "OPTIONS") return res.writeHead(204).end();

  try {
    enviar(res, 200, await responder(req));
  } catch (erro) {
    tratarErro(res, erro);
  }
});

async function responder(req) {
  const url = new URL(req.url, "http://localhost");

  // "/boards/123/items" fica ["", "boards", "123", "items"]
  const partes = url.pathname.split("/");
  const id = partes[2];

  // por exemplo: "GET /boards/:id/items"
  let rota = req.method + " /" + partes[1];
  if (id) rota += "/:id";
  if (partes[3]) rota += "/" + partes[3];

  // rotas públicas
  if (rota === "GET /") {
    return { mensagem: "Hello from the Boards server!" };
  }

  if (rota === "POST /registo") {
    const { nome, email, password } = await lerDados(req);
    if (!nome || !email || !password) throw criarErro(400, "Name, email and password are required");
    if (await procurarUtilizador(String(email))) throw criarErro(409, "An account with this email already exists");

    await criarUtilizador(String(nome), String(email), String(password));
    return await iniciarSessao(email, password);
  }

  if (rota === "POST /login") {
    const { email, password } = await lerDados(req);
    return await iniciarSessao(email, password);
  }

  // a partir daqui é preciso ter login feito
  const sessao = sessoes.find((sessao) => sessao.token === req.headers.authorization);
  if (!sessao) throw criarErro(401, "You need to log in");
  const utilizadorId = sessao.utilizadorId;

  if (rota === "GET /tema") {
    return await getTema(utilizadorId);
  }

  if (rota === "PUT /tema") {
    const { tema, corTema } = await lerDados(req);
    if (!["light", "dark", "custom"].includes(tema)) throw criarErro(400, "The theme is not valid");
    // uma cor é "#" e seis algarismos hexadecimais, por exemplo "#31506b"
    if (!/^#[0-9a-f]{6}$/i.test(corTema)) throw criarErro(400, "The color is not valid");

    await guardarTema(utilizadorId, tema, corTema);
    return { tema: tema, corTema: corTema };
  }

  if (rota === "GET /boards") {
    return await getBoards(utilizadorId);
  }

  if (rota === "POST /boards") {
    const boardId = await criarBoard(utilizadorId, await lerDados(req));
    return await getBoard(boardId, utilizadorId);
  }

  if (rota === "DELETE /boards/:id") {
    await verificarBoard(id, utilizadorId);
    await apagarBoard(id);
    return { mensagem: "Board deleted" };
  }

  if (rota === "GET /boards/:id/items") {
    await verificarBoard(id, utilizadorId);
    return await getItems(id, url.searchParams.get("tag"), url.searchParams.get("procura"));
  }

  if (rota === "POST /boards/:id/items") {
    await verificarBoard(id, utilizadorId);
    const itemId = await criarItem(id, await lerDados(req));
    return await getItem(itemId);
  }

  if (rota === "PUT /items/:id") {
    await verificarItem(id, utilizadorId);
    await atualizarItem(id, await lerDados(req));
    return await getItem(id);
  }

  if (rota === "DELETE /items/:id") {
    await verificarItem(id, utilizadorId);
    await apagarItem(id);
    return { mensagem: "Item deleted" };
  }

  throw criarErro(404, "Route not found");
}

async function iniciarSessao(email, password) {
  const utilizador = await verificarLogin(String(email), String(password));
  if (!utilizador) throw criarErro(401, "Wrong email or password");

  const token = crypto.randomBytes(32).toString("hex");
  sessoes.push({ token: token, utilizadorId: utilizador._id });

  return { token: token, utilizador: utilizador };
}

// cada utilizador só pode mexer nas suas boards e nos items delas
async function verificarBoard(boardId, utilizadorId) {
  const board = await getBoard(boardId, utilizadorId);
  if (!board) throw criarErro(404, "Board not found");
}

async function verificarItem(itemId, utilizadorId) {
  const item = await getItem(itemId);
  if (!item || !await getBoard(item.boardId, utilizadorId)) throw criarErro(404, "Item not found");
}

async function lerDados(req) {
  let texto = "";
  req.setEncoding("utf8");
  for await (const parte of req) texto += parte;

  const dados = JSON.parse(texto);
  if (!dados || typeof dados !== "object") throw criarErro(400, "The data sent is not valid");

  return dados;
}

function enviar(res, estado, dados) {
  res.writeHead(estado, { "Content-Type": "application/json" });
  res.end(JSON.stringify(dados));
}

function criarErro(estado, mensagem) {
  const erro = new Error(mensagem);
  erro.estado = estado;
  return erro;
}

function tratarErro(res, erro) {
  if (erro.estado) return enviar(res, erro.estado, { erro: erro.message });

  // 121 = recusado pela validação do MongoDB, SyntaxError = JSON mal escrito, BSONError = id inválido
  if (erro.code === 121 || erro.name === "SyntaxError" || erro.name === "BSONError") {
    return enviar(res, 400, { erro: "The data sent is not valid" });
  }

  console.error(erro);
  enviar(res, 500, { erro: "Server error" });
}

async function main() {
  await client.connect();
  server.listen(PORT, () => {
    console.log(`Servidor a correr em http://localhost:${PORT}`);
  });
}

main();
