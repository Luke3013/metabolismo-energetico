import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const [trailDirectoryArgument, outputPathArgument] = process.argv.slice(2);
if (!trailDirectoryArgument || !outputPathArgument) {
  throw new Error("Uso: node build_planilha.mjs <pasta-da-trilha> <arquivo.xlsx>");
}

const trailDirectory = path.resolve(trailDirectoryArgument);
const outputPath = path.resolve(outputPathArgument);
const trail = JSON.parse(await fs.readFile(path.join(trailDirectory, "trilha.json"), "utf8"));

if (!trail.config?.trilhaId || !trail.config?.versao || !trail.config?.totalAlunos) {
  throw new Error("trilha.json não contém uma configuração válida.");
}

const checkpointRows = [];
let checkpointOrder = 1;
for (const objective of trail.objetivos) {
  const readings = objective.leituras ?? (objective.leitura ? [objective.leitura] : []);
  readings.forEach((_, index) => {
    const readingId = index === 0
      ? `${objective.id}.leitura`
      : `${objective.id}.leitura.${index + 1}`;
    const readingLabel = readings.length === 1
      ? `Leitura — ${objective.titulo}`
      : `Leitura ${index + 1} de ${readings.length} — ${objective.titulo}`;
    checkpointRows.push([
      readingId, checkpointOrder++, objective.id, readingLabel, true,
    ]);
  });
  for (const question of objective.perguntas) {
    checkpointRows.push([
      `${objective.id}.pergunta.${question.id}`, checkpointOrder++, objective.id,
      `Pergunta ${question.numero}: ${question.enunciado}`, true,
    ]);
  }
}
for (const action of trail.finalizacao.acoes) {
  checkpointRows.push([
    `finalizacao.${action.id}`, checkpointOrder++, "finalizacao", action.titulo, true,
  ]);
}
if (!checkpointRows.length) throw new Error("A trilha não possui checkpoints.");

const workbook = Workbook.create();
const config = workbook.worksheets.add("CONFIG");
const participants = workbook.worksheets.add("PARTICIPANTES");
const checkpoints = workbook.worksheets.add("CHECKPOINTS");
const events = workbook.worksheets.add("EVENTOS");
const dashboard = workbook.worksheets.add("DASHBOARD");

const green = "#187B62";
const dark = "#103D35";
const pale = "#DFF3E9";
const line = "#D9E2DD";
const headerFormat = { fill: dark, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
const tableHeaderFormat = { fill: green, font: { bold: true, color: "#FFFFFF" }, wrapText: true };

config.showGridLines = false;
config.getRange("A1:B1").values = [["campo", "valor"]];
config.getRange("A2:B8").values = [
  ["trilha_id", trail.config.trilhaId],
  ["versao", trail.config.versao],
  ["total_alunos", trail.config.totalAlunos],
  ["titulo", trail.titulo],
  ["status", "ativa"],
  ["origens_permitidas", "http://localhost:8000,https://luke3013.github.io/metabolismo-energetico/"],
  ["observacao", "Acrescente ou ajuste a origem HTTPS definitiva antes da liberação aos alunos."],
];
config.getRange("A1:B1").format = headerFormat;
config.getRange("A2:A8").format.font = { bold: true, color: dark };
config.getRange("A1:B8").format.borders = { preset: "insideHorizontal", style: "thin", color: line };
config.getRange("A1:A8").format.columnWidthPx = 190;
config.getRange("B1:B8").format.columnWidthPx = 540;
config.getRange("B2:B8").format.wrapText = true;
config.freezePanes.freezeRows(1);

participants.showGridLines = false;
participants.getRange("A1:F1").values = [[
  "aluno_id", "trilha_id", "versao", "primeiro_acesso_servidor", "ativo", "criacao_id",
]];
participants.getRange("A1:F1").format = tableHeaderFormat;
participants.getRange("D2:D1000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
participants.getRange("A1:F1").format.columnWidthPx = 180;
participants.getRange("D1:D1").format.columnWidthPx = 190;
participants.freezePanes.freezeRows(1);

const checkpointLastRow = checkpointRows.length + 1;
checkpoints.showGridLines = false;
checkpoints.getRange("A1:G1").values = [[
  "checkpoint_id", "ordem", "pagina", "titulo", "ativo", "concluintes", "percentual",
]];
checkpoints.getRange(`A2:E${checkpointLastRow}`).values = checkpointRows;
checkpoints.getRange("F2").formulas = [[
  "=IF(A2=\"\",0,COUNTIFS('EVENTOS'!$B$2:$B$5000,'CONFIG'!$B$2,'EVENTOS'!$C$2:$C$5000,'CONFIG'!$B$3,'EVENTOS'!$E$2:$E$5000,A2))",
]];
checkpoints.getRange(`F2:F${checkpointLastRow}`).fillDown();
checkpoints.getRange("G2").formulas = [["=IF('CONFIG'!$B$4=0,0,F2/'CONFIG'!$B$4)"]];
checkpoints.getRange(`G2:G${checkpointLastRow}`).fillDown();
checkpoints.getRange(`G2:G${checkpointLastRow}`).format.numberFormat = "0%";
checkpoints.getRange("A1:G1").format = tableHeaderFormat;
checkpoints.getRange(`A1:A${checkpointLastRow}`).format.columnWidthPx = 390;
checkpoints.getRange(`B1:B${checkpointLastRow}`).format.columnWidthPx = 80;
checkpoints.getRange(`C1:C${checkpointLastRow}`).format.columnWidthPx = 220;
checkpoints.getRange(`D1:D${checkpointLastRow}`).format.columnWidthPx = 340;
checkpoints.getRange(`D2:D${checkpointLastRow}`).format.wrapText = true;
checkpoints.getRange(`E1:E${checkpointLastRow}`).format.columnWidthPx = 80;
checkpoints.getRange(`F1:G${checkpointLastRow}`).format.columnWidthPx = 120;
checkpoints.freezePanes.freezeRows(1);

events.showGridLines = false;
events.getRange("A1:H1").values = [[
  "evento_id", "trilha_id", "versao", "aluno_id", "checkpoint_id", "ocorrido_em_cliente",
  "fuso_cliente_minutos", "recebido_em_servidor",
]];
events.getRange("A1:H1").format = tableHeaderFormat;
events.getRange("F2:F5000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
events.getRange("H2:H5000").format.numberFormat = "yyyy-mm-dd hh:mm:ss";
events.getRange("A1:H1").format.columnWidthPx = 150;
events.getRange("A1:A5000").format.columnWidthPx = 290;
events.getRange("E1:E5000").format.columnWidthPx = 390;
events.getRange("F1:F5000").format.columnWidthPx = 190;
events.getRange("H1:H5000").format.columnWidthPx = 190;
events.freezePanes.freezeRows(1);

const dashboardFirstDataRow = 8;
const dashboardLastRow = dashboardFirstDataRow + checkpointRows.length - 1;
dashboard.showGridLines = false;
dashboard.getRange("A1:D1").merge();
dashboard.getRange("A1").values = [[`Acompanhamento — ${trail.titulo}`]];
dashboard.getRange("A1:D1").format = {
  fill: dark, font: { bold: true, color: "#FFFFFF", size: 16 }, rowHeight: 34,
};
dashboard.getRange("A3:B5").values = [
  ["Indicador", "Valor"], ["Total configurado", null], ["Participantes registrados", null],
];
dashboard.getRange("B4").formulas = [["='CONFIG'!B4"]];
dashboard.getRange("B5").formulas = [["=COUNTA('PARTICIPANTES'!A2:A1000)"]];
dashboard.getRange("A3:B3").format = headerFormat;
dashboard.getRange("A4:B5").format = { fill: pale, font: { color: dark } };
dashboard.getRange("A7:D7").values = [["Checkpoint", "Ordem", "Concluíram", "% da turma"]];
dashboard.getRange(`A${dashboardFirstDataRow}:D${dashboardLastRow}`).formulas = checkpointRows.map((_, index) => {
  const checkpointRow = index + 2;
  return [
    `='CHECKPOINTS'!A${checkpointRow}`,
    `='CHECKPOINTS'!B${checkpointRow}`,
    `='CHECKPOINTS'!F${checkpointRow}`,
    `='CHECKPOINTS'!G${checkpointRow}`,
  ];
});
dashboard.getRange("A7:D7").format = tableHeaderFormat;
dashboard.getRange(`D${dashboardFirstDataRow}:D${dashboardLastRow}`).format.numberFormat = "0%";
dashboard.getRange(`A1:A${dashboardLastRow}`).format.columnWidthPx = 390;
dashboard.getRange(`B1:D${dashboardLastRow}`).format.columnWidthPx = 125;
dashboard.freezePanes.freezeRows(1);

const summary = await workbook.inspect({
  kind: "table", range: `CHECKPOINTS!A1:G${checkpointLastRow}`, include: "values,formulas",
  tableMaxRows: checkpointLastRow, tableMaxCols: 7,
});
console.log(summary.ndjson);
const dashboardCheck = await workbook.inspect({
  kind: "table", range: `DASHBOARD!A1:D${dashboardLastRow}`, include: "values,formulas",
  tableMaxRows: dashboardLastRow, tableMaxCols: 4,
});
console.log(dashboardCheck.ndjson);
const errors = await workbook.inspect({
  kind: "match", searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 100 }, summary: "formula error scan",
});
console.log(errors.ndjson);

await fs.mkdir(path.dirname(outputPath), { recursive: true });
const previewRanges = {
  CONFIG: "A1:B8", PARTICIPANTES: "A1:F6", CHECKPOINTS: `A1:G${checkpointLastRow}`,
  EVENTOS: "A1:H6", DASHBOARD: `A1:D${dashboardLastRow}`,
};
for (const [sheetName, range] of Object.entries(previewRanges)) {
  const preview = await workbook.render({ sheetName, range, scale: 1.2, format: "png" });
  const previewPath = outputPath.replace(/\.xlsx$/i, `_${sheetName.toLowerCase()}_preview.png`);
  await fs.writeFile(previewPath, new Uint8Array(await preview.arrayBuffer()));
}
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);
console.log(`Workbook saved to ${outputPath}`);
