(() => {
  'use strict';
  const closed = new Set(['已完成', '已取消']);
  const nextStatuses = new Set(['待開始', '進行中', '延期', '已完成']);
  const tidy = (value, limit = 240) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const compareTask = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
  const validDay = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date);

  function summarize(tasks, records, today, tomorrow) {
    const candidates = tasks.filter(task => validDay(task.date) && task.date <= tomorrow && task.status !== '已取消');
    const flagged = candidates.filter(task => tidy(task.handoffNote)).sort(compareTask);
    const pending = candidates.filter(task => !closed.has(task.status) && !tidy(task.handoffNote)).sort(compareTask);
    const recent = records.slice().reverse().slice(0, 8);
    return {flagged, pending, recent};
  }

  function edit(task, input, actor, metadata) {
    if (!nextStatuses.has(input.status)) return null;
    const note = typeof input.note === 'string' ? input.note.trim() : '';
    const previous = tidy(task.handoffNote);
    const handoffNote = tidy(input.handoffNote);
    const changes = {status:input.status, note, handoffNote};
    if (previous !== handoffNote) {
      changes.handoffBy = tidy(actor, 80);
      changes.handoffAt = metadata.savedAt;
    }
    return {
      changes,
      record: {
        id: metadata.id, taskId: task.id, dogId: task.dogId, activity: task.activity,
        date: metadata.date, taskDate: task.date, status: input.status, note,
        assigneeName: tidy(metadata.assigneeName, 80),
        author: tidy(actor, 80), savedAt: metadata.savedAt,
        ...(previous !== handoffNote ? {handoffNote, handoffChanged:true} : {}),
      },
    };
  }
  function render(summary, names) {
    const {flagged,pending,recent} = summary;
    const openTask = (id, label) => '<button class="small-btn" type="button" data-action="task" data-id="'+escape(id)+'">'+escape(label)+'</button>';
    function taskItem(task, isFlagged) {
      const detail = isFlagged ? '<p class="eb-handoff-note">'+escape(tidy(task.handoffNote))+'</p>'+
        (task.handoffBy ? '<p class="subtext">留言：'+escape(task.handoffBy)+'</p>' : '') : '';
      return '<li><article class="eb-handoff-card"><div><p class="eb-handoff-title"><strong>'+escape(names.dog(task.dogId))+
        '</strong> · '+escape(task.activity)+'</p><p class="subtext">'+escape(task.date)+' · 負責 '+escape(names.staff(task.staffId))+
        ' · '+escape(task.status || '待開始')+'</p>'+detail+'</div>'+openTask(task.id,isFlagged?'查看交班':'記錄狀況')+'</article></li>';
    }
    function list(items, flaggedList, empty) {
      if (!items.length) return '<p class="eb-handoff-empty">'+empty+'</p>';
      const visible = '<ul class="eb-handoff-list">'+items.slice(0,4).map(t=>taskItem(t,flaggedList)).join('')+'</ul>';
      return visible + (items.length > 4 ? '<details><summary>還有 '+(items.length - 4)+' 項</summary><ul class="eb-handoff-list">'+items.slice(4).map(t=>taskItem(t,flaggedList)).join('')+'</ul></details>' : '');
    }
    const recentList = recent.length ? '<ul class="eb-handoff-list">'+recent.map(record => {
      const actor = record.author ? '回報人：'+escape(record.author) : '未記錄回報人';
      const status = record.status ? ' · '+escape(record.status) : '';
      const assignee = record.assigneeName ? ' · 負責：'+escape(record.assigneeName) : '';
      const actualDate = validDay(record.actualCareDate) ? '實際照護：'+escape(record.actualCareDate)+' · 回報：' : '';
      const note = record.note ? '<p class="eb-handoff-note">'+escape(record.note)+'</p>' :
        record.handoffChanged && record.handoffNote ? '<p class="eb-handoff-note">'+escape(record.handoffNote)+'</p>' : '';
      return '<li><article class="eb-handoff-card"><div><p class="eb-handoff-title"><strong>'+escape(names.dog(record.dogId))+
        '</strong> · '+escape(record.activity)+status+'</p><p class="subtext">'+actualDate+escape(record.date)+assignee+' · '+actor+'</p>'+note+'</div></article></li>';
    }).join('')+'</ul>' : '<p class="eb-handoff-empty">尚無回報紀錄。更新照護任務後會顯示在這裡。</p>';
    return '<section class="glass panel eb-handoff" aria-labelledby="eb-handoff-heading"><h2 id="eb-handoff-heading">交班摘要</h2>'+
      '<p class="description">先看交班留言，再確認未完成活動。交班留言處理完後，可清空並儲存。</p><div class="eb-handoff-grid">'+
      '<section aria-labelledby="eb-handoff-flagged"><h3 id="eb-handoff-flagged">需要接續 <small>'+flagged.length+' 項</small></h3>'+
      list(flagged,true,'目前沒有交班留言。')+'</section><section aria-labelledby="eb-handoff-pending"><h3 id="eb-handoff-pending">仍待完成 <small>'+pending.length+' 項</small></h3>'+
      '<p class="subtext">截至明天的未結案活動，含逾期、未另外留言的項目。</p>'+list(pending,false,'截至明天，沒有其他待完成的活動。')+
      '</section></div><details class="eb-handoff-history" open><summary>最近回報（'+recent.length+' 筆）</summary>'+recentList+'</details></section>';
  }
  const api = {summarize,edit,render};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.EbondHandoff = api;
})();
