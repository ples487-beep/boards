import { app, BrowserWindow } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";

const clientDirectory = path.dirname(fileURLToPath(import.meta.url));


function criarJanela() {
  const janela = new BrowserWindow({
    width: 1000,
    height: 700,
  });
  janela.loadFile(path.join(clientDirectory, "login.html"));
}

app.whenReady().then(criarJanela);