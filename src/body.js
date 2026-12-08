class Body {

    static setupTabs() {
        Utils.$$('.tab').forEach(btn=>btn.addEventListener('click', ()=>{
            Utils.$$('.tab').forEach(b=>b.classList.toggle('active', b === btn));
            Utils.$$('.panel').forEach(p=>p.classList.toggle('active', p.id === `panel-${btn.dataset.tab}`));
            if (btn.dataset.tab === 'calendar') {
                Calendar.renderCalendar();
                Calendar.renderCalendarDetail(Calendar.selectedDate);
            }
            if (btn.dataset.tab === 'graph') Graph.renderGraphs();
            if (btn.dataset.tab === 'settings') Settings.renderSettings();
        }));
    }
}