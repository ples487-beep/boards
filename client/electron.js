const { app, BrowserWindow } = require("electron");
const path = require("path");

// textos do próprio Electron em inglês (por exemplo, o botão "Choose File")
app.commandLine.appendSwitch("lang", "en-US");

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1000,
    height: 700,
  });
  janela.loadFile(path.join(__dirname, "main.html"));
}

app.whenReady().then(criarJanela);