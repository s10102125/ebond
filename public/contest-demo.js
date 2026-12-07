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
      {name: '小林', familiarWithDog: true, available: true, skills: ['犬隻陪伴'], shift: [15 * 60 + 30, 17 * 60 + 30], busy: []},
      {name: '小陳', available: true, skills: ['犬隻陪伴'], shift: [15 * 60, 18 * 60], busy: [[15 * 60 + 50, 16 * 60 + 30]]},
    ],
  };
  const chooseReplacement = ({start, end, skill, volunteers}) =>
    volunteers.filter(({available, skills, shift, busy}) =>
      available && skills.includes(skill) && shift[0] <= start && shift[1] >= end &&
      busy.every(([from, to]) => end <= from || start >= to))
      .sort((a, b) => Number(!!b.familiarWithDog) - Number(!!a.familiarWithDog))[0] ?? null;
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
  const workbench = dialog.querySelector('[data-demo="workbench"]');
  const tip = dialog.querySelector('[data-demo="tip"]');
  const afterSummary = dialog.querySelector('[data-demo="after-summary"]');
  const step = dialog.querySelector('[data-demo="step"]');
  const box = dialog.querySelector('[data-demo="suggestion"]');
  const headline = dialog.querySelector('[data-demo="replacement"]');
  const reasons = dialog.querySelector('[data-demo="reasons"]');
  const status = dialog.querySelector('[data-demo="status"]');
  const after = dialog.querySelector('[data-demo="result"]');
  const outcome = dialog.querySelector('[data-demo="outcome"]');
  let proposal = null;
  let confirmed = false;
  let opener = null;

  const reset = () => {
    proposal = null;
    confirmed = false;
    step.textContent = '步驟 1 / 3 · 發現缺班';
    box.hidden = true;
    after.hidden = true;
    startButton.hidden = false;
    confirmButton.hidden = true;
    resetButton.hidden = true;
    workbench.hidden = true;
    tip.hidden = true;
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
    const button = form?.parentElement.querySelector('[data-eb-contest-entry]');
    if (!button || button.dataset.bound) return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => open(button));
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
      ...(proposal.familiarWithDog ? ['旺旺熟悉這位志工，先前的安靜陪伴紀錄良好。'] : []),
      '原值班小周請假；另一位志工小陳同時段已有任務。',
    ] : ['請管理員確認其他時段或安排可支援的人力。'];
    notes.forEach(note => { const li = document.createElement('li'); li.textContent = note; reasons.append(li); });
    tip.hidden = !proposal;
    confirmButton.hidden = !proposal;
    resetButton.hidden = !!proposal;
    (proposal ? confirmButton : resetButton).focus();
  });
  confirmButton.addEventListener('click', () => {
    if (!proposal || confirmButton.hidden) return;
    confirmed = true;
    step.textContent = '步驟 3 / 3 · 人工確認完成';
    outcome.textContent = scenario.dog + '的' + scenario.task + '已補排，由' + proposal.name + '接手。';
    status.textContent = '已補排・待照護';
    status.dataset.state = 'assigned';
    afterSummary.textContent = proposal.name + '接手，待執行';
    after.hidden = false;
    confirmButton.hidden = true;
    resetButton.hidden = false;
    workbench.hidden = false;
    workbench.focus();
  });
  workbench.addEventListener('click', () => {
    if (!confirmed || workbench.hidden) return;
    const entry = appRoot.querySelector('[data-action="public-workbench"]');
    dialog.close();
    entry?.dispatchEvent(new CustomEvent('ebond:continue-care-demo', {bubbles:true}));
  });
  resetButton.addEventListener('click', () => { reset(); startButton.focus(); });
  dialog.querySelector('[data-demo="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    reset();
    if (opener?.isConnected) opener.focus();
    opener = null;
  });
})();
