//sidebar
const botoesBoard = document.querySelectorAll("#board-list button");

botoesBoard.forEach((botao) => {
  botao.addEventListener("click", () => {
    botoesBoard.forEach((b) => b.classList.remove("active"));
    botao.classList.add("active");
  });
});