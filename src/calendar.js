class Calendar {
    
    static selectedDate = Utils.todayISO();
    static cursor = (()=>{
        const d = new Date();
        d.setDate(1);
        return d;
    })();

    static renderCalendar() {
        const y = Calendar.cursor.getFullYear(), m = Calendar.cursor.getMonth();
        Utils.$('#calendar-month').textContent = Calendar.cursor.toLocaleDateString('ja-JP', {year: 'numeric', month: 'long'});
        Utils.$('#month-visits').textContent = Utils.uniqueDates(Records.monthRecords(y, m)).size;
        Utils.$('#year-visits').textContent = Utils.uniqueDates(Records.yearRecords(new Date().getFullYear())).size;

        const grid = Utils.$('#calendar-grid');
        grid.innerHTML = '';
        const first = new Date(y, m, 1).getDay(), days = new Date(y, m+1, 0).getDate();

        for (let i = 0; i < first; i++) {
            const blank = document.createElement('button');
            blank.type = 'button';
            blank.className = 'calendar-day blnak';
            blank.setAttribute('aria-label', '月の集計');
            blank.addEventListener('click', ()=>Calendar.renderMonthDetail(y, m));
            grid.appendChild(blank);
        }

        const today = Utils.todayISO();

        for (let d = 1; d <= days; d++) {
            const iso = `${y}-${Utils.pad(m+1)}-${Utils.pad(d)}`, day = document.createElement('button');
            day.type = 'button';
            day.className = 'calendar-day' + (Records.records.some(r=>r.date === iso) ? ' has-record'  : '') + (iso === Calendar.selectedDate ? ' selected' : '') + (iso === today ? ' today' : '');
            day.textContent = d;
            day.setAttribute('aria-label', Utils.fmtDate(iso));
            day.addEventListener('click', ()=>{
                Calendar.selectedDate = iso;
                Calendar.renderCalendar();
                Calendar.renderCalendarDetail(iso);
            });
            grid.appendChild(day);
        }

        const trailing = (7 - (grid.children.length % 7)) % 7;

        for (let i = 0;  i < trailing; i++) {
            const blank = document.createElement('button');
            blank.type = 'button';
            blank.className = 'calendar-day blank';
            blank.setAttribute('aria-label', '月の集計');
            blank.addEventListener('click', ()=> Calendar.renderMonthDetail(y, m));
            grid.appendChild(blank);
        }
    }

    static renderCalendarDetail(date) {
        const list = Records.recordsForDate(date), el = Utils.$('#calendar-detail');

        if (!list.length) {
            el.innerHTML = `
                <div class="detail-heading">
                    <div>
                        <h3>${Utils.escapeHTML(Utils.fmtDate(date))}</h3>
                        <p>この日のトレーニング</p>
                    </div>
                    <div class="detail-heading-actions">
                        <button type="button" class="new-record">新規記録</button>
                        <span class="mini-tag">0 RECORD</span>
                    </div>
                </div>
                <div class="empty-state">
                    <span>＋</span>
                    <h3>記録はありません</h3>
                    <p>新規記録からトレーニングを追加できます。</p>
                </div>`;
            
            Utils.$('.new-record', el).addEventListener('click', ()=>Calendar.startNewRecord(date));
            return;
        }

        el.innerHTML = `
            <div class="detail-heading">
                <div>
                    <h3>${Utils.escapeHTML(Utils.fmtDate(date))}</h3>
                    <p>この日のトレーニング</p>
                </div>
                <div class="detail-heading-actions">
                    <button type="button" class="new-record">新規記録</button>
                    <span class="mini-tag">${list.length} RECORD</span>
                </div>
            </div>
            ${list.map(r=>`<div class="detail-exercise"><div class="exercise-title"><span>${Utils.escapeHTML(r.exercise)}</span><span class="exercise-part">${Utils.escapeHTML(r.part)}</span></div><div class="set-summary">${r.sets.map((s,i)=>`<span class="set-chip">${i+1}set · ${r.isTreadmill?`${s.duration}分${s.note?' · '+Utils.escapeHTML(s.note):''}`:`${s.weight}kg × ${s.reps}rep`}</span>`).join('')}</div><div class="record-actions"><button type="button" class="edit-record" data-id="${r.id}">編集する</button><button type="button" class="delete-record" data-id="${r.id}">削除</button></div></div>`).join('')}
            <h3 class="subheading" style="margin-top:22px">この日の部位内訳</h3><div class="chart-wrap">${Utils.donutHTML(list,'当日')}</div>`;
        
        Utils.drawDonut(Utils.$('.donut-canvas', el), list);
        Utils.$('.new-record',el).addEventListener('click',()=>Calendar.startNewRecord(date));
        Utils.$$ ('.edit-record',el).forEach(btn=>btn.addEventListener('click',()=>Records.startEditingRecord(btn.dataset.id)));
        Utils.$$ ('.delete-record',el).forEach(btn=>btn.addEventListener('click',()=>{if(!confirm('このトレーニング記録を削除しますか？'))return;Records.records=Records.records.filter(r=>String(r.id)!==btn.dataset.id);Records.persist();Calendar.renderCalendar();Calendar.renderCalendarDetail(date);Graph.renderGraphs();Settings.renderSettings();Records.showToast('記録を削除しました');}));
    }

    static renderMonthDetail(y, m) {
        const list = Records.monthRecords(y, m), el = Utils.$('#calendar-detail');
        el.innerHTML = `
            <div class="detail-heading">
                <div>
                    <h3>${y}年${m+1}月の内訳部位</h3>
                    <p>月間サマリー ・ ジム ${Utils.uniqueDates(list).size} 回</p>
                </div>
                <span class="mini-tag">${list.length} RECORD</span>
            </div>
            <div class="chart-wrap">${Utils.donutHTML(list, '月間')}</div>`;

        Utils.drawDonut(Utils.$('.donut-canvas', el), list);
    }

    static startNewRecord(date) {
        Records.resetRecordFrom();

        Utils.$('#record-date').value = date;
        Records.updateStoreFieldForDate();

        Utils.$$('.tab').forEach(btn=>{
            btn.classList.toggle('active', btn.dataset.tab === 'record');
        });

        Utils.$$('.panel').forEach(panel=>{
            panel.classList.toggle('active', panel.id === 'panel-record');
        });
    }
}