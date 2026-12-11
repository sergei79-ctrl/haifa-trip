import './vendor/jspdf-4.2.1.min.js';

const pageWidth = 900;
const pageHeight = 1273;
const margin = 48;
const contentWidth = pageWidth - margin * 2;
const thumbWidth = 184;
const thumbHeight = 128;
const thumbGap = 12;
const thumbsPerRow = Math.floor((contentWidth + thumbGap) / (thumbWidth + thumbGap));

async function drawThumbnail(context, file, x, y) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(thumbWidth / image.naturalWidth, thumbHeight / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.fillStyle = '#edf0e8';
    context.fillRect(x, y, thumbWidth, thumbHeight);
    context.drawImage(image, x + (thumbWidth - width) / 2, y + (thumbHeight - height) / 2, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function createQuizReport({ name, result, sections }) {
  const documentPdf = new globalThis.jspdf.jsPDF({ format: 'a4' });
  const { width, height } = documentPdf.internal.pageSize;
  const canvas = document.createElement('canvas');
  canvas.width = pageWidth;
  canvas.height = pageHeight;
  const context = canvas.getContext('2d');
  const right = pageWidth - margin;
  const bottom = pageHeight - margin;
  let position;
  let pageNumber = 1;

  function startPage() {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, pageWidth, pageHeight);
    context.fillStyle = '#e8eee4';
    context.fillRect(0, 0, pageWidth, 178);
    context.fillStyle = '#173b32';
    context.textAlign = 'right';
    context.direction = 'rtl';
    context.font = 'bold 42px Arial';
    context.fillText('תוצאות אתגר חוקרי חיפה', right, 62, contentWidth);
    context.font = 'bold 31px Arial';
    context.fillText(`שם הילד או הילדה: ${name}`, right, 111, contentWidth);
    context.font = '27px Arial';
    context.fillText(result, right, 150, contentWidth);
    context.font = '19px Arial';
    context.fillText(`עמוד ${pageNumber}`, right, pageHeight - 20);
    position = 208;
  }

  function savePage() {
    documentPdf.addImage(canvas.toDataURL('image/jpeg', .88), 'JPEG', 0, 0, width, height, `page-${pageNumber}`);
  }

  function nextPage() {
    savePage();
    documentPdf.addPage();
    pageNumber++;
    startPage();
  }

  function drawSectionTitle(section, continued = false) {
    context.fillStyle = '#173b32';
    context.font = 'bold 27px Arial';
    context.fillText(continued ? `${section.title} (המשך)` : section.title, right, position + 27, contentWidth);
    context.font = '21px Arial';
    context.fillStyle = '#445b52';
    context.fillText(section.completed ? 'הושלמה' : 'טרם הושלמה', right, position + 54);
    position += 68;
  }

  startPage();
  for (const section of sections) {
    if (position + 68 + (section.photos.length ? thumbHeight : 0) > bottom) nextPage();
    drawSectionTitle(section);

    for (let offset = 0; offset < section.photos.length; offset += thumbsPerRow) {
      if (position + thumbHeight > bottom) {
        nextPage();
        drawSectionTitle(section, true);
      }
      const row = section.photos.slice(offset, offset + thumbsPerRow);
      for (const [column, file] of row.entries()) {
        const x = right - thumbWidth - column * (thumbWidth + thumbGap);
        await drawThumbnail(context, file, x, position);
      }
      position += thumbHeight + thumbGap;
    }
    position += 18;
  }
  savePage();

  return new File([documentPdf.output('blob')], 'haifa-quiz-report.pdf', { type: 'application/pdf' });
}
