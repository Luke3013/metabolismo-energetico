import fs from "node:fs/promises";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const outputPath = process.argv[2];
if (!outputPath) throw new Error("Informe o caminho de saída do arquivo XLSX.");

const workbook = Workbook.create();
const config = workbook.worksheets.add("CONFIG");
const participants = workbook.worksheets.add("PARTICIPANTES");
const checkpoints = workbook.worksheets.add("CHECKPOINTS");
const events = workbook.worksheets.add("EVENTOS");
const dashboard = workbook.worksheets.add("DASHBOARD");

const green = "#187B62";
const dark = "#103D35";
const pale = "#DFF3E9";
const headerFormat = { fill: dark, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
const tableHeaderFormat = { fill: green, font: { bold: true, color: "#FFFFFF" }, wrapText: true };

config.showGridLines = false;
config.getRange("A1:B1").values = [["campo", "valor"]];
config.getRange("A2:B7").values = [
  ["trilha_id", "energia_e_transformacoes"],
  ["versao", 1],
  ["total_alunos", 30],
  ["status", "ativa"],
  ["origens_permitidas", "http://localhost:8000,http://127.0.0.1:8000,http://192.168.0.218:8000"],
  ["observacao", "Após publicar no GitHub Pages, acrescente a origem HTTPS definitiva."],
];
config.getRange("A1:B1").format = headerFormat;
config.getRange("A2:A7").format.font = { bold: true, color: dark };
config.getRange("A1:B7").format.borders = { preset: "insideHorizontal", style: "thin", color: "#D9E2DD" };
config.getRange("A1:A7").format.columnWidthPx = 190;
config.getRange("B1:B7").format.columnWidthPx = 540;
config.getRange("B2:B7").format.wrapText = true;
config.freezePanes.freezeRows(1);

participants.getRange("A1:F1").values = [["aluno_id", "trilha_id", "versao", "primeiro_acesso_servidor", "ativo", "criacao_id"]];
participants.getRange("A1:F1").format = tableHeaderFormat;
participants.getRange("D2:D1000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
participants.getRange("A1:F1").format.columnWidthPx = 180;
participants.getRange("D1:D1").format.columnWidthPx = 190;
participants.freezePanes.freezeRows(1);

checkpoints.getRange("A1:G1").values = [["checkpoint_id", "ordem", "pagina", "titulo", "ativo", "concluintes", "percentual"]];
checkpoints.getRange("A2:E8").values = [
  ["reconhecer_transformacoes.leitura", 1, "reconhecer_transformacoes", "Leitura", true],
  ["reconhecer_transformacoes.pergunta.exemplos_cotidiano", 2, "reconhecer_transformacoes", "Exemplos do cotidiano", true],
  ["reconhecer_transformacoes.pergunta.cadeia_transformacao", 3, "reconhecer_transformacoes", "Cadeia de transformação", true],
  ["explicar_conservacao.leitura", 4, "explicar_conservacao", "Leitura", true],
  ["explicar_conservacao.pergunta.freio_bicicleta", 5, "explicar_conservacao", "Freio da bicicleta", true],
  ["finalizacao.envio_plurall", 6, "finalizacao", "Envio na Plurall", true],
  ["finalizacao.discussao_teams", 7, "finalizacao", "Discussão no Teams", true],
];
checkpoints.getRange("F2").formulas = [["=IF(A2=\"\",0,COUNTIF('EVENTOS'!$E$2:$E$5000,A2))"]];
checkpoints.getRange("F2:F8").fillDown();
checkpoints.getRange("G2").formulas = [["=IF(CONFIG!$B$4=0,0,F2/CONFIG!$B$4)"]];
checkpoints.getRange("G2:G8").fillDown();
checkpoints.getRange("G2:G8").format.numberFormat = "0%";
checkpoints.getRange("A1:G1").format = tableHeaderFormat;
checkpoints.getRange("A1:A8").format.columnWidthPx = 390;
checkpoints.getRange("B1:B8").format.columnWidthPx = 80;
checkpoints.getRange("C1:C8").format.columnWidthPx = 220;
checkpoints.getRange("D1:D8").format.columnWidthPx = 210;
checkpoints.getRange("E1:E8").format.columnWidthPx = 80;
checkpoints.getRange("F1:G8").format.columnWidthPx = 120;
checkpoints.freezePanes.freezeRows(1);

events.getRange("A1:H1").values = [["evento_id", "trilha_id", "versao", "aluno_id", "checkpoint_id", "ocorrido_em_cliente", "fuso_cliente_minutos", "recebido_em_servidor"]];
events.getRange("A1:H1").format = tableHeaderFormat;
events.getRange("F2:F5000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
events.getRange("H2:H5000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
events.getRange("A1:H1").format.columnWidthPx = 150;
events.getRange("A1:A5000").format.columnWidthPx = 290;
events.getRange("E1:E5000").format.columnWidthPx = 390;
events.getRange("F1:F5000").format.columnWidthPx = 190;
events.getRange("H1:H5000").format.columnWidthPx = 190;
events.freezePanes.freezeRows(1);

dashboard.showGridLines = false;
dashboard.getRange("A1:F1").merge();
dashboard.getRange("A1").values = [["Acompanhamento da trilha"]];
dashboard.getRange("A1:F1").format = { fill: dark, font: { bold: true, color: "#FFFFFF", size: 16 }, rowHeight: 34 };
dashboard.getRange("A3:B5").values = [["Indicador", "Valor"], ["Total configurado", null], ["Participantes registrados", null]];
dashboard.getRange("B4").formulas = [["='CONFIG'!B4"]];
dashboard.getRange("B5").formulas = [["=COUNTA('PARTICIPANTES'!A2:A1000)"]];
dashboard.getRange("A3:B3").format = headerFormat;
dashboard.getRange("A4:B5").format = { fill: pale, font: { color: dark } };
dashboard.getRange("A7:D7").values = [["Checkpoint", "Ordem", "Concluíram", "% da turma"]];
dashboard.getRange("A8:B14").formulas = Array.from({ length: 7 }, (_, index) => [
  `='CHECKPOINTS'!A${index + 2}`,
  `='CHECKPOINTS'!B${index + 2}`,
]);
dashboard.getRange("C8").formulas = [["='CHECKPOINTS'!F2"]];
dashboard.getRange("C8:C14").fillDown();
dashboard.getRange("D8").formulas = [["='CHECKPOINTS'!G2"]];
dashboard.getRange("D8:D14").fillDown();
dashboard.getRange("A7:D7").format = tableHeaderFormat;
dashboard.getRange("D8:D14").format.numberFormat = "0%";
dashboard.getRange("A1:A14").format.columnWidthPx = 390;
dashboard.getRange("B1:D14").format.columnWidthPx = 125;
dashboard.freezePanes.freezeRows(1);

for (const sheet of [participants, checkpoints, events]) sheet.showGridLines = false;

const inspect = await workbook.inspect({ kind: "table", range: "DASHBOARD!A1:D14", include: "values,formulas", tableMaxRows: 20, tableMaxCols: 8 });
console.log(inspect.ndjson);
const errors = await workbook.inspect({ kind: "match", searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A", options: { useRegex: true, maxResults: 100 }, summary: "formula error scan" });
console.log(errors.ndjson);

const previewRanges = {
  CONFIG: "A1:B7",
  PARTICIPANTES: "A1:F6",
  CHECKPOINTS: "A1:G8",
  EVENTOS: "A1:H6",
  DASHBOARD: "A1:F14",
};
for (const [sheetName, range] of Object.entries(previewRanges)) {
  const preview = await workbook.render({ sheetName, range, scale: 1.2, format: "png" });
  const previewPath = outputPath.replace(/\.xlsx$/i, `_${sheetName.toLowerCase()}_preview.png`);
  await fs.writeFile(previewPath, new Uint8Array(await preview.arrayBuffer()));
}
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);
console.log(`Workbook saved to ${outputPath}`);
