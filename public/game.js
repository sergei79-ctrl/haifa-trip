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
  const finalTask = taskOrder.at(-1);
  const list = document.querySelector('#tasks');
  const score = document.querySelector('#score');
  const progress = document.querySelector('#bar');
  const reset = document.querySelector('#reset-game');
  const finish = document.querySelector('#quiz-finish');
  const finishStatus = document.querySelector('#quiz-finish-status');
  const photoNeeded = document.querySelector('#quiz-photo-needed');
  const sharing = document.querySelector('form#game-sharing');
  const childName = sharing?.querySelector('#quiz-child-name');
  const prepareButton = sharing?.querySelector('button[type="submit"]');
  const shareButton = sharing?.querySelector('#game-share-report');
  const reportStatus = sharing?.querySelector('#game-report-status');
  const reportReady = sharing?.querySelector('#game-report-ready');
  const shareFallback = sharing?.querySelector('#game-sharing-fallback');
  const reportDownload = sharing?.querySelector('#game-download-report');
  const draftLink = shareFallback?.querySelector('a');
  const dialog = document.querySelector('#task-photo-dialog');
  const fullPhoto = dialog.querySelector('img');
  const status = document.querySelector('#task-photo-status');
  const maxScore = tasks.length * 10;
  const photos = new Map();
  let completed = [];
  let database;
  let openPhoto;
  let report;
  let reportVersion = 0;
  let photosLoaded = false;
  let finalPhotoSaving = false;
  let wasComplete = false;
  let roundId = crypto.randomUUID();

  try {
    roundId = localStorage.getItem('haifaQuizRound') || roundId;
    localStorage.setItem('haifaQuizRound', roundId);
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
  function celebrateFinish() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    finish.classList.add('is-celebrating');
    document.querySelector('.quiz-confetti')?.remove();
    const confetti = document.createElement('div');
    confetti.className = 'quiz-confetti';
    confetti.setAttribute('aria-hidden', 'true');
    const colors = ['#edb549', '#318572', '#397bad', '#c45b64', '#e28247'];

    for (let index = 0; index < 36; index++) {
      const piece = document.createElement('span');
      piece.style.setProperty('--start', `${(index + .5) * 100 / 36}%`);
      piece.style.setProperty('--drift', `${Math.random() * 150 - 75}px`);
      piece.style.setProperty('--turn', `${Math.random() * 900 - 450}deg`);
      piece.style.setProperty('--delay', `${Math.random() * 280}ms`);
      piece.style.setProperty('--duration', `${1350 + Math.random() * 850}ms`);
      piece.style.background = colors[index % colors.length];
      confetti.append(piece);
    }
    document.body.append(confetti);
    window.setTimeout(() => confetti.remove(), 2600);
  }

  function updateFinish(animate = true) {
    if (!finish || !photosLoaded) return;
    const allTasksChecked = checkboxes.every(checkbox => checkbox.checked);
    const hasFinalPhoto = Array.from(photos.values()).some(photo => photo.task === finalTask && photo.roundId === roundId);
    const isComplete = allTasksChecked && hasFinalPhoto && !finalPhotoSaving;
    finish.hidden = !isComplete;
    if (photoNeeded) photoNeeded.hidden = !allTasksChecked || hasFinalPhoto;

    if (isComplete && !wasComplete && animate) {
      finishStatus.textContent = `כל הכבוד! סיימת את החידון עם ${maxScore} נקודות. כדאי לשתף את הדוח בקבוצת הטיול.`;
      celebrateFinish();
    } else if (!isComplete && wasComplete) {
      finishStatus.textContent = '';
      finish.classList.remove('is-celebrating');
      document.querySelector('.quiz-confetti')?.remove();
    }
    wasComplete = isComplete;
  }

  function updateScore() {
    const done = checkboxes.flatMap((checkbox, index) => checkbox.checked ? [index] : []);
    const points = done.length * 10;
    score.textContent = `${points} / ${maxScore} נקודות`;
    progress.value = points;
    updateFinish();
    invalidateReport();
    try {
      localStorage.setItem('haifaTasks', JSON.stringify(done));
    } catch {}
  }

  checkboxes.forEach(checkbox => checkbox.addEventListener('change', updateScore));
  reset.addEventListener('click', () => {
    roundId = crypto.randomUUID();
    try {
      localStorage.setItem('haifaQuizRound', roundId);
    } catch {}
    checkboxes.forEach(checkbox => { checkbox.checked = false; });
    updateScore();
  });
  progress.max = maxScore;
  updateScore();

  function invalidateReport() {
    if (!reportReady) return;
    reportVersion++;
    if (report) URL.revokeObjectURL(report.url);
    report = undefined;
    reportReady.hidden = true;
    reportStatus.textContent = '';
  }

  childName?.addEventListener('input', () => {
    childName.setCustomValidity('');
    invalidateReport();
  });

  sharing?.addEventListener('submit', async event => {
    event.preventDefault();
    const name = childName.value.trim();
    if (!name) {
      childName.setCustomValidity('יש להזין את שם הילד או הילדה.');
      childName.reportValidity();
      return;
    }

    if (prepareButton.disabled) return;
    invalidateReport();
    const version = reportVersion;
    const sections = taskOrder.map(index => ({ title: tasks[index], completed: checkboxes[index].checked, photos: [] }));
    for (const { task, file } of photos.values()) sections[taskOrder.indexOf(task)].photos.push(file);
    const done = sections.filter(section => section.completed).length;
    const result = `${done * 10} מתוך ${maxScore} נקודות · ${done} מתוך ${tasks.length} משימות הושלמו`;
    const text = ['תוצאות אתגר חוקרי חיפה', `שם: ${name}`, result].join('\n');

    prepareButton.disabled = true;
    reportStatus.textContent = 'מכין את הדוח…';
    try {
      const { createQuizReport } = await import('./quiz-report.js');
      const file = await createQuizReport({ name, result, sections });
      if (version !== reportVersion) return;

      report = { url: URL.createObjectURL(file), data: { text, files: [file] } };
      reportDownload.href = report.url;
      draftLink.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
      shareButton.hidden = !navigator.share || !navigator.canShare?.({ files: [file] });
      shareFallback.hidden = !shareButton.hidden;
      reportReady.hidden = false;
      reportStatus.textContent = 'הדוח מוכן.';
      (shareButton.hidden ? reportDownload : shareButton).focus();
    } catch {
      if (version === reportVersion) reportStatus.textContent = 'הכנת הדוח נכשלה. אפשר לנסות שוב.';
    } finally {
      prepareButton.disabled = false;
    }
  });

  shareButton?.addEventListener('click', async () => {
    if (!report) return;
    const version = reportVersion;
    shareButton.disabled = true;
    try {
      await navigator.share(report.data);
    } catch (error) {
      if (error.name !== 'AbortError' && version === reportVersion) {
        shareFallback.hidden = false;
        reportDownload.focus();
      }
    } finally {
      shareButton.disabled = false;
    }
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

  function showPhoto({ id, task, file, roundId: photoRoundId }) {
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
        updateFinish();
        invalidateReport();
        item.remove();
        URL.revokeObjectURL(url);
        row.querySelector('[data-source="gallery"]').focus();
        message.textContent = 'התמונה נמחקה.';
      } catch {
        remove.disabled = false;
        message.textContent = 'מחיקת התמונה נכשלה. אפשר לנסות שוב.';
      }
    });
    photos.set(id, { task, file, roundId: photoRoundId });
    invalidateReport();
    row.querySelector('.task-photos').append(item);
  }

  dialog.addEventListener('close', () => {
    fullPhoto.removeAttribute('src');
    openPhoto?.focus();
  });

  async function savePhotos(files, task, message) {
    const photoRoundId = roundId;
    let saved = 0;
    for (const file of files) {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const record = { task, file, roundId: photoRoundId };
        const id = await usePhotos('readwrite', store => store.add(record));
        showPhoto({ id, ...record });
        saved++;
      } catch {
        // Continue saving the remaining selections if one image fails.
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    if (saved && photoRoundId === roundId) {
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
          if (task === finalTask) finalPhotoSaving = true;
          try {
            await savePhotos(files, task, message);
          } finally {
            if (task === finalTask) {
              finalPhotoSaving = false;
              updateFinish();
            }
            buttons.forEach(action => { action.disabled = false; });
          }
        });
      }
    });
  }

  enablePhotos().then(() => {
    photosLoaded = true;
    updateFinish(false);
    if (sharing) sharing.hidden = false;
  });
})();
