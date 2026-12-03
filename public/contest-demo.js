(() => {
  'use strict';

  const scenario = {
    dog: '旺旺',
    task: '陪伴活動',
    start: 16 * 60,
    end: 16 * 60 + 20,
    skill: '犬隻陪伴',
    volunteers: [
      {name: '小周', available: false, skills: ['犬隻陪伴'], shift: [15 * 60, 18 * 60], busy: []},
      {name: '小林', available: true, skills: ['犬隻陪伴'], shift: [15 * 60 + 30, 17 * 60 + 30], busy: []},
      {name: '小陳', available: true, skills: ['犬隻陪伴'], shift: [15 * 60, 18 * 60], busy: [[15 * 60 + 50, 16 * 60 + 30]]},
    ],
  };
  const chooseReplacement = ({start, end, skill, volunteers}) =>
    volunteers.find(({available, skills, shift, busy}) =>
      available && skills.includes(skill) && shift[0] <= start && shift[1] >= end &&
      busy.every(([from, to]) => end <= from || start >= to)) ?? null;
  const time = minute => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');

  if (typeof module === 'object' && module.exports) {
    module.exports = {chooseReplacement, scenario};
    return;
  }
  const appRoot = document.getElementById('app');
  const dialog = document.getElementById('eb-contest-demo');
  if (!appRoot || !dialog) return;

  const startButton = dialog.querySelector('[data-demo="suggest"]');
  const confirmButton = dialog.querySelector('[data-demo="confirm"]');
  const resetButton = dialog.querySelector('[data-demo="reset"]');
  const step = dialog.querySelector('[data-demo="step"]');
  const box = dialog.querySelector('[data-demo="suggestion"]');
  const headline = dialog.querySelector('[data-demo="replacement"]');
  const reasons = dialog.querySelector('[data-demo="reasons"]');
  const status = dialog.querySelector('[data-demo="status"]');
  const after = dialog.querySelector('[data-demo="result"]');
  const outcome = dialog.querySelector('[data-demo="outcome"]');
  let proposal = null;
  let opener = null;

  const reset = () => {
    proposal = null;
    step.textContent = '步驟 1 / 3 · 發現缺班';
    box.hidden = true;
    after.hidden = true;
    startButton.hidden = false;
    confirmButton.hidden = true;
    resetButton.hidden = true;
    status.textContent = '待補排';
    status.dataset.state = 'open';
  };
  const open = button => {
    opener = button;
    reset();
    if (!dialog.open) dialog.showModal();
    startButton.focus();
  };
  const insertEntry = () => {
    const form = appRoot.querySelector('#auth-form[data-mode="login"]');
    if (!form || !form.closest('.auth-card') || form.parentElement.querySelector('[data-eb-contest-entry]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'eb-contest-entry';
    button.setAttribute('data-eb-contest-entry', '');
    button.textContent = '免登入｜試跑照護缺班';
    button.addEventListener('click', () => open(button));
    form.insertAdjacentElement('afterend', button);
  };
  insertEntry();
  // Auth re-renders replace the login card. Reattach only to the public login form.
  new MutationObserver(insertEntry).observe(appRoot, {childList: true, subtree: true});

  startButton.addEventListener('click', () => {
    proposal = chooseReplacement(scenario);
    step.textContent = '步驟 2 / 3 · 檢查補排建議';
    startButton.hidden = true;
    box.hidden = false;
    headline.textContent = proposal ? '建議由 ' + proposal.name + ' 接手' : '目前沒有符合條件的志工';
    reasons.replaceChildren();
    const notes = proposal ? [
      '當日到班：' + time(proposal.shift[0]) + '–' + time(proposal.shift[1]) + '，涵蓋任務時段。',
      '志工具備「' + scenario.skill + '」能力，且任務時段無重疊。',
      '原值班小周請假；另一位志工小陳同時段已有任務。',
    ] : ['請管理員確認其他時段或安排可支援的人力。'];
    notes.forEach(note => { const li = document.createElement('li'); li.textContent = note; reasons.append(li); });
    confirmButton.hidden = !proposal;
    resetButton.hidden = !!proposal;
    (proposal ? confirmButton : resetButton).focus();
  });
  confirmButton.addEventListener('click', () => {
    if (!proposal || confirmButton.hidden) return;
    step.textContent = '步驟 3 / 3 · 人工確認完成';
    outcome.textContent = scenario.dog + '的' + scenario.task + '已補排，由' + proposal.name + '接手。';
    status.textContent = '已補排・待照護';
    status.dataset.state = 'assigned';
    after.hidden = false;
    confirmButton.hidden = true;
    resetButton.hidden = false;
    resetButton.focus();
  });
  resetButton.addEventListener('click', () => { reset(); startButton.focus(); });
  dialog.querySelector('[data-demo="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    reset();
    if (opener?.isConnected) opener.focus();
    opener = null;
  });
})();
