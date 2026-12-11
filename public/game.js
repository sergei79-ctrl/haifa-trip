(() => {
  const tasks = [
    'מצאו עץ חג במושבה הגרמנית והצטלמו לידו',
    'חפשו שנת בנייה על בית אבן ישן בשדרות בן גוריון',
    'חפשו סמלים של שלוש דתות לאורך המסלול, מהגנים ועד המושבה',
    'מצאו וצלמו ציור קיר בסמטאות ואדי ניסנאס',
    'טעמו משהו חדש בוואדי ניסנאס ותנו לו ציון מ־1 עד 10',
    'עם אורות הערב, חפשו קישוט בצורת כוכב במושבה הגרמנית',
    'חפשו דוגמה סימטרית בטרסות העליונות וצלמו אותה מחוץ למקדש',
    'צלמו תמונה קבוצתית מצחיקה עם אורות החג ברקע'
  ];
  // Task indices identify saved scores and photos independently of display order.
  const taskOrder = [6, 3, 4, 2, 1, 0, 5, 7];
  const list = document.querySelector('#tasks');
  const score = document.querySelector('#score');
  const progress = document.querySelector('#bar');
  const reset = document.querySelector('#reset-game');
  const sharing = document.querySelector('form#game-sharing');
  const childName = sharing?.querySelector('#quiz-child-name');
  const shareButton = sharing?.querySelector('button');
  const shareFallback = sharing?.querySelector('#game-sharing-fallback');
  const shareDownloads = sharing?.querySelector('#game-photo-downloads');
  const draftLink = shareFallback?.querySelector('a');
  const dialog = document.querySelector('#task-photo-dialog');
  const fullPhoto = dialog.querySelector('img');
  const status = document.querySelector('#task-photo-status');
  const maxScore = tasks.length * 10;
  const photos = new Map();
  let completed = [];
  let database;
  let openPhoto;

  try {
    const saved = JSON.parse(localStorage.getItem('haifaTasks'));
    if (Array.isArray(saved)) completed = saved;
  } catch {}

  list.innerHTML = taskOrder.map(index => {
    const task = tasks[index];
    return `
    <div class="challenge-task">
      <label><input type="checkbox" ${completed.includes(index) ? 'checked' : ''}> ${task}</label>
      <div class="task-photo-actions">
        <button type="button" data-source="camera" aria-label="צילום למשימה: ${task}" disabled>צילום</button>
        <button type="button" data-source="gallery" aria-label="בחירת תמונות למשימה: ${task}" disabled>בחירת תמונות</button>
        <input type="file" data-picker="camera" accept="image/*" capture="environment" hidden>
        <input type="file" data-picker="gallery" accept="image/*" multiple hidden>
      </div>
      <ul class="task-photos" aria-label="תמונות למשימה: ${task}"></ul>
      <p class="task-photo-message" role="status"></p>
    </div>
    `;
  }).join('');

  const rows = [];
  Array.from(list.children).forEach((row, position) => {
    rows[taskOrder[position]] = row;
  });
  const checkboxes = rows.map(row => row.querySelector('input[type="checkbox"]'));

  function updateScore() {
    const done = checkboxes.flatMap((checkbox, index) => checkbox.checked ? [index] : []);
    const points = done.length * 10;
    score.textContent = `${points} / ${maxScore} נקודות`;
    progress.value = points;
    if (shareFallback) shareFallback.hidden = true;
    try {
      localStorage.setItem('haifaTasks', JSON.stringify(done));
    } catch {}
  }

  checkboxes.forEach(checkbox => checkbox.addEventListener('change', updateScore));
  reset.addEventListener('click', () => {
    checkboxes.forEach(checkbox => { checkbox.checked = false; });
    updateScore();
  });
  progress.max = maxScore;
  updateScore();

  function resultImage(name, result) {
    // Keep the child's name and score with the photos even if the app drops the shared text.
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 280;
    const context = canvas.getContext('2d');
    context.fillStyle = '#e8eee4';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#173b32';
    context.textAlign = 'right';
    context.direction = 'rtl';
    context.font = 'bold 46px Arial';
    context.fillText('תוצאות אתגר חוקרי חיפה', 900, 85);
    context.font = 'bold 40px Arial';
    context.fillText(name, 900, 153, 840);
    context.font = '34px Arial';
    context.fillText(result, 900, 219, 840);
    const encoded = canvas.toDataURL('image/jpeg', .9).split(',')[1];
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    return new File([bytes], 'haifa-quiz-results.jpg', { type: 'image/jpeg' });
  }

  function showShareFallback(whatsappUrl) {
    const downloads = Array.from(photos.values(), ({ file, url }, index) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.textContent = `הורדת תמונה ${index + 1}`;
      item.append(link);
      return item;
    });
    shareDownloads.replaceChildren(...downloads);
    draftLink.href = whatsappUrl;
    shareFallback.hidden = false;
    shareDownloads.querySelector('a')?.focus();
  }

  childName?.addEventListener('input', () => {
    childName.setCustomValidity('');
    shareFallback.hidden = true;
  });

  sharing?.addEventListener('submit', async event => {
    event.preventDefault();
    const name = childName.value.trim();
    if (!name) {
      childName.setCustomValidity('יש להזין את שם הילד או הילדה.');
      childName.reportValidity();
      return;
    }

    const done = taskOrder.filter(index => checkboxes[index].checked);
    const result = `${done.length * 10} מתוך ${maxScore} נקודות · ${done.length} מתוך ${tasks.length} משימות הושלמו`;
    const text = ['תוצאות אתגר חוקרי חיפה', `שם: ${name}`, result, ...done.map(index => `✓ ${tasks[index]}`)].join('\n');
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    shareFallback.hidden = true;

    if (photos.size === 0) {
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    try {
      const files = Array.from(photos.values(), photo => photo.file);
      if (navigator.share && navigator.canShare?.({ files })) {
        files.unshift(resultImage(name, result));
        if (navigator.canShare({ files })) {
          shareButton.disabled = true;
          await navigator.share({ text, files });
          return;
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
    } finally {
      shareButton.disabled = false;
    }
    showShareFallback(whatsappUrl);
  });

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('haifa-challenge-photos', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function usePhotos(mode, operation) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('photos', mode);
      const request = operation(transaction.objectStore('photos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  function showPhoto({ id, task, file }) {
    const row = rows[task];
    const url = URL.createObjectURL(file);
    const item = document.createElement('li');
    item.innerHTML = `
      <button type="button" class="task-photo-preview"><img alt=""></button>
      <button type="button" class="task-photo-remove" aria-label="מחיקת תמונה">מחיקה</button>
    `;
    const [preview, remove] = item.children;
    preview.setAttribute('aria-label', `הצגת תמונה למשימה: ${tasks[task]}`);
    preview.firstElementChild.src = url;
    preview.addEventListener('click', () => {
      openPhoto = preview;
      fullPhoto.src = url;
      fullPhoto.alt = tasks[task];
      dialog.showModal();
    });
    remove.addEventListener('click', async () => {
      if (!confirm('למחוק את התמונה מהמשימה?')) return;
      remove.disabled = true;
      const message = row.querySelector('.task-photo-message');
      try {
        await usePhotos('readwrite', store => store.delete(id));
        photos.delete(id);
        if (shareFallback) shareFallback.hidden = true;
        item.remove();
        URL.revokeObjectURL(url);
        row.querySelector('[data-source="gallery"]').focus();
        message.textContent = 'התמונה נמחקה.';
      } catch {
        remove.disabled = false;
        message.textContent = 'מחיקת התמונה נכשלה. אפשר לנסות שוב.';
      }
    });
    photos.set(id, { file, url });
    row.querySelector('.task-photos').append(item);
  }

  dialog.addEventListener('close', () => {
    fullPhoto.removeAttribute('src');
    openPhoto?.focus();
  });

  async function savePhotos(files, task, message) {
    let saved = 0;
    for (const file of files) {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const id = await usePhotos('readwrite', store => store.add({ task, file }));
        showPhoto({ id, task, file });
        saved++;
      } catch {
        // Continue saving the remaining selections if one image fails.
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    if (saved) {
      checkboxes[task].checked = true;
      updateScore();
    }
    if (saved === files.length) {
      message.textContent = saved === 1 ? 'התמונה נשמרה.' : 'התמונות נשמרו.';
    } else if (saved) {
      message.textContent = `נשמרו ${saved} מתוך ${files.length} תמונות. אפשר לנסות שוב עם התמונות שנותרו.`;
    } else {
      message.textContent = 'שמירת התמונות נכשלה. נסו לבחור תמונה אחרת או לפנות מקום במכשיר.';
    }
  }

  async function enablePhotos() {
    try {
      database = await openDatabase();
      const savedPhotos = await usePhotos('readonly', store => store.getAll());
      for (const photo of savedPhotos) showPhoto(photo);
    } catch {
      status.textContent = 'שמירת תמונות אינה זמינה בדפדפן הזה.';
      return;
    }

    rows.forEach((row, task) => {
      const buttons = [...row.querySelectorAll('[data-source]')];
      const message = row.querySelector('.task-photo-message');
      for (const button of buttons) {
        const picker = row.querySelector(`[data-picker="${button.dataset.source}"]`);
        button.disabled = false;
        button.addEventListener('click', () => picker.click());
        picker.addEventListener('change', async () => {
          const files = [...picker.files];
          picker.value = '';
          if (!files.length) return;
          buttons.forEach(action => { action.disabled = true; });
          message.textContent = 'שומר תמונות…';
          try {
            await savePhotos(files, task, message);
          } finally {
            buttons.forEach(action => { action.disabled = false; });
          }
        });
      }
    });
  }

  enablePhotos().then(() => {
    if (sharing) sharing.hidden = false;
  });
})();
