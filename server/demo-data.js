// cria as coleções e insere os dados de exemplo (pode ser executado várias vezes)

import { client, db, utilizadores, boards, items, criarUtilizador, criarBoard, criarItem } from "./database.js";

const utilizadorSchema = {
  bsonType: "object",
  required: ["nome", "email", "password"],
  properties: {
    nome: { bsonType: "string" },
    email: { bsonType: "string" },
    password: { bsonType: "string" },
  },
};

const boardsSchema = {
  bsonType: "object",
  required: ["utilizadorId", "nome", "fundo", "fonte"],
  properties: {
    utilizadorId: { bsonType: "objectId" },
    nome: { bsonType: "string" },
    descricao: { bsonType: "string" },
    fundo: { bsonType: "string" },
    fonte: { bsonType: "string" },
  },
};

const itemsSchema = {
  bsonType: "object",
  required: ["boardId", "tipo", "titulo", "conteudo", "link", "cor", "tamanho", "ordem", "tags"],
  properties: {
    boardId: { bsonType: "objectId" },
    tipo: { bsonType: "string", enum: ["nota", "imagem", "link", "musica", "artigo"] },
    titulo: { bsonType: "string" },
    conteudo: { bsonType: "string" },
    link: { bsonType: "string" },
    imagem: { bsonType: "string" },
    cor: { bsonType: "string" },
    tamanho: { bsonType: "string" },
    ordem: { bsonType: "int" },
    tags: { bsonType: "array", items: { bsonType: "string" } },
  },
};

// utilizador fictício, só para testes
const demoUtilizador = { nome: "Ana Teste", email: "ana@exemplo.com", password: "teste123" };

const demoBoards = [
  {
    nome: "Moodboard", fundo: "#1E2A32", fonte: "Inter",
    items: [
      { tipo: "nota", titulo: "Lembrete", conteudo: "Escolher as imagens para a apresentação.", cor: "#FFDD4A", tags: ["importante", "uni"] },
      { tipo: "artigo", titulo: "Girassol", conteudo: "Artigo sobre a planta e a sua simbologia.", link: "https://pt.wikipedia.org/wiki/Girassol", tags: ["referência", "web"] },
      { tipo: "nota", titulo: "Paleta de cores", conteudo: "Azul claro, amarelo e salmão em fundo escuro.", cor: "#9BFBFB", tags: ["projeto", "uni"] },
      { tipo: "musica", titulo: "Blessings of the Forest", conteudo: "Takashi Kokubo · Album", link: "https://open.spotify.com", tags: ["música", "favoritos"] },
      { tipo: "imagem", titulo: "Nuvens", conteudo: "Referência para o fundo da página inicial.", link: "https://picsum.photos/id/10/800/400", tamanho: "largo", tags: ["projeto", "referência"] },
      { tipo: "link", titulo: "Pinterest", conteudo: "Site para procurar inspiração.", link: "https://www.pinterest.com", tags: ["referência", "web"] },
    ],
  },
  {
    nome: "Watchlist", fundo: "#141414", fonte: "Inter",
    items: [
      { tipo: "nota", titulo: "Ver nas férias", conteudo: "Começar pelo Samurai Champloo.", cor: "#FFB3A0", tags: ["importante"] },
      { tipo: "link", titulo: "Samurai Champloo", conteudo: "Série de anime com 26 episódios.", link: "https://myanimelist.net/anime/205", tags: ["favoritos", "web"] },
      { tipo: "musica", titulo: "Departure", conteudo: "Nujabes · Banda sonora de Samurai Champloo", link: "https://open.spotify.com", tags: ["música", "favoritos"] },
    ],
  },
];

async function criarColecao(nome, schema) {
  const existentes = await db.listCollections({ name: nome }).toArray();

  // se a coleção já existir, só atualiza a validação e mantém os dados
  if (existentes.length > 0) {
    await db.command({ collMod: nome, validator: { $jsonSchema: schema } });
  } else {
    await db.createCollection(nome, { validator: { $jsonSchema: schema } });
  }
}

async function criarColecoes() {
  await criarColecao("utilizador", utilizadorSchema);
  await criarColecao("boards", boardsSchema);
  await criarColecao("items", itemsSchema);

  await utilizadores.createIndex({ email: 1 }, { unique: true });
  await boards.createIndex({ utilizadorId: 1 });
  await items.createIndex({ boardId: 1, ordem: 1 });
}

// só insere o que ainda não existe
async function inserirDados() {
  const { nome, email, password } = demoUtilizador;
  const utilizador = await utilizadores.findOne({ email: email });
  const utilizadorId = utilizador ? utilizador._id : await criarUtilizador(nome, email, password);

  for (const demoBoard of demoBoards) {
    const board = await boards.findOne({ utilizadorId: utilizadorId, nome: demoBoard.nome });
    const boardId = board ? board._id : await criarBoard(utilizadorId, demoBoard);

    for (const demoItem of demoBoard.items) {
      const item = await items.findOne({ boardId: boardId, titulo: demoItem.titulo });
      if (!item) await criarItem(boardId, demoItem);
    }
  }
}

async function main() {
  try {
    await client.connect();
    await criarColecoes();
    await inserirDados();

    console.log("Base de dados pronta");
    console.log("Utilizadores:", await utilizadores.countDocuments());
    console.log("Boards:", await boards.countDocuments());
    console.log("Items:", await items.countDocuments());
  } finally {
    await client.close();
  }
}

main();
