const crypto = require("crypto");
const { MongoClient, ObjectId } = require("mongodb");

const client = new MongoClient("mongodb://localhost:6000");
const db = client.db("projeto_boards");

const utilizadores = db.collection("utilizador");
const boards = db.collection("boards");
const items = db.collection("items");

// Utilizadores
async function criarUtilizador(nome, email, password) {
  if (!nome || !email || !password) {
    throw new Error("Nome, email e password são obrigatórios");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const resultado = await utilizadores.insertOne({
    nome: nome,
    email: email.trim().toLowerCase(),
    password: salt + ":" + gerarHash(password, salt),
  });

  return resultado.insertedId;
}

async function procurarUtilizador(email) {
  return await utilizadores.findOne({ email: email.trim().toLowerCase() });
}

async function verificarLogin(email, password) {
  const utilizador = await procurarUtilizador(email);
  if (!utilizador) return null;

  const [salt, hash] = utilizador.password.split(":");
  if (gerarHash(password, salt) !== hash) return null;

  return {
    _id: utilizador._id,
    nome: utilizador.nome,
    email: utilizador.email,
    tema: utilizador.tema,
    corTema: utilizador.corTema,
  };
}

// o tema da aplicação fica guardado na conta (quem nunca escolheu fica com o escuro)
async function getTema(utilizadorId) {
  const utilizador = await utilizadores.findOne({ _id: new ObjectId(utilizadorId) });
  return { tema: utilizador.tema || "dark", corTema: utilizador.corTema || "" };
}

async function guardarTema(utilizadorId, tema, corTema) {
  await utilizadores.updateOne({ _id: new ObjectId(utilizadorId) }, { $set: { tema: tema, corTema: corTema } });
}

// transforma a password num código que não dá para reverter, para nunca guardar a original
// o salt é um texto aleatório, diferente em cada conta
function gerarHash(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

// Boards
async function criarBoard(utilizadorId, dados) {
  const dono = await utilizadores.findOne({ _id: new ObjectId(utilizadorId) });
  if (!dono) throw new Error("O utilizador não existe");

  const resultado = await boards.insertOne({
    utilizadorId: dono._id,
    nome: dados.nome,
    descricao: dados.descricao || "",
    fundo: dados.fundo || "",
    fonte: dados.fonte || "",
  });

  return resultado.insertedId;
}

async function getBoards(utilizadorId) {
  return await boards.find({ utilizadorId: new ObjectId(utilizadorId) }).toArray();
}

// só devolve a board se pertencer a esse utilizador
async function getBoard(boardId, utilizadorId) {
  return await boards.findOne({ _id: new ObjectId(boardId), utilizadorId: new ObjectId(utilizadorId) });
}

async function apagarBoard(boardId) {
  // os items não podem ficar sem board
  await items.deleteMany({ boardId: new ObjectId(boardId) });
  await boards.deleteOne({ _id: new ObjectId(boardId) });
}

// Items
async function criarItem(boardId, dados) {
  const board = await boards.findOne({ _id: new ObjectId(boardId) });
  if (!board) throw new Error("A board não existe");

  // o item novo fica no fim da board
  const ultimo = await items.findOne({ boardId: board._id }, { sort: { ordem: -1 } });
  const resultado = await items.insertOne({
    boardId: board._id,
    tipo: dados.tipo,
    titulo: dados.titulo,
    conteudo: dados.conteudo || "",
    link: dados.link || "",
    imagem: dados.imagem || "",
    cor: dados.cor || "",
    tamanho: dados.tamanho || "normal",
    ordem: ultimo ? ultimo.ordem + 1 : 1,
    tags: dados.tags || [],
  });

  return resultado.insertedId;
}

// a tag e a procura são opcionais e podem ser usadas em conjunto
async function getItems(boardId, tag, procura) {
  let lista = await items.find({ boardId: new ObjectId(boardId) }).sort({ ordem: 1 }).toArray();

  if (tag) lista = lista.filter((item) => item.tags.includes(tag));

  if (procura) {
    lista = lista.filter((item) => {
      const texto = item.titulo + " " + item.conteudo + " " + item.tags.join(" ");
      return texto.toLowerCase().includes(procura.toLowerCase());
    });
  }

  return lista;
}

async function getItem(itemId) {
  return await items.findOne({ _id: new ObjectId(itemId) });
}

async function atualizarItem(itemId, dados) {
  const editaveis = ["tipo", "titulo", "conteudo", "link", "imagem", "cor", "tamanho", "ordem", "tags"];
  const campos = {};

  for (const campo of editaveis) {
    if (dados[campo] !== undefined) campos[campo] = dados[campo];
  }

  await items.updateOne({ _id: new ObjectId(itemId) }, { $set: campos });
}

async function apagarItem(itemId) {
  await items.deleteOne({ _id: new ObjectId(itemId) });
}

module.exports = {
  client, db, utilizadores, boards, items,
  criarUtilizador, procurarUtilizador, verificarLogin, getTema, guardarTema,
  criarBoard, getBoards, getBoard, apagarBoard,
  criarItem, getItems, getItem, atualizarItem, apagarItem,
};
