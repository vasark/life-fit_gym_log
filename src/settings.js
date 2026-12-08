class Settings{
    
    static settings = Settings.loadSettings();

    static get exercises(){
        return Settings.settings.exercises;
    }

    static set exercises(value){
        Settings.settings.exercises=value;
    }


    static loadSettings() {
        let saved = null;

        try {
            saved = JSON.parse(
                localStorage.getItem(Utils.SETTINGS_KEY) || 'null'
            );
        } catch (e) {
            saved = null;
        }

        const savedExercises = saved?.exercises || {};

        // 部位ごとに種目データを読み込む
        const exercises = {};

        Utils.parts.forEach(part => {
            exercises[part] = Array.isArray(savedExercises[part])
                ? savedExercises[part]
                : [...Utils.defaultExercise[part]];
        });

        return {
            contractStart: saved?.contractStart || '2026-10-31',
            contractEnd: saved?.contractEnd || '2027-10-25',

            stores: Array.isArray(saved?.stores)
                ? saved.stores
                : Utils.defaultStores,

            exercises: exercises
        };
    }

    static saveSettings() {
        localStorage.setItem(Utils.SETTINGS_KEY, JSON.stringify(Settings.settings));
    }

    static renderStoreOptions() {
        const select = Utils.$('#gym-store');
        if (!select)return;

        const current = select.value;
        select.innerHTML = '<option value="">店舗を選択してください</option>' + Settings.settings.stores.map(store=>
        `<option value="${Utils.escapeHTML(store.id)}">${Utils.escapeHTML(store.name)}（${store.price === null ? '料金未登録' : Number(store.price).toLocaleString()+'円'}）</option>`
        ).join('')+'<option value="custom">その他（自由入力）</option>';
        if ([...select.options].some(option=>option.value === current))select.value = current;
    }

    static refreshExerciseSelectors() {
        const part = Utils.$('#body-part').value;
        const exercise = Utils.$('#exercise');
        const current = exercise.value;
        const choices = part ? (Settings.exercises[part] || []) : [];
        exercise.innerHTML = part
        ? '<option value="">種目を選択</option>' + choices.map(name=>`<option value="${Utils.escapeHTML(name)}">${Utils.escapeHTML(name)}</option>`).join('')
        : '<option value="">先に部位を選択</option>';
        exercise.disabled = !part;
        if (choices.includes(current))exercise.value = current;
        Graph.renderTrendOptions();
    }

    static renderStoreSettings() {
        const list = Utils.$('#store-list');

        if (!list) return;

        if (!Settings.settings.stores.length){
            list.innerHTML = '<p class="muted small">登録されている店舗はありません。</p>';
            return;
        }

        list.innerHTML = Settings.settings.stores.map(store=>`
            <div class="setting-row">
                <div class="setting-row-info">
                    <strong>${Utils.escapeHTML(store.name)}</strong>
                    <span>${store.price === null ? '料金未登録' : Number(store.price).toLocaleString()+'円／月'}</span>
                </div>
                <div class="setting-row-actions">
                    <button type="button" class="setting-edit-store" data-id="${Utils.escapeHTML(store.id)}">編集</button>
                    <button type="button" class="setting-delete-store" data-id="${Utils.escapeHTML(store.id)}">削除</button>
                </div>
            </div>`).join('');

        Utils.$$ ('.setting-edit-store',list).forEach(button=>button.addEventListener('click',()=>{
            const store = Settings.settings.stores.find(item=>item.id===button.dataset.id);

            if (!store) return;

            const name = prompt('店舗名を入力してください',store.name);
            if (name===null) return;

            const trimmed = name.trim();

            if (!trimmed) {
                Records.showToast('店舗名を入力してください');
                return;
            }

            const priceText = prompt('月額料金を入力してください（料金未登録の場合は空欄）', store.price === null ? '' : String(store.price));

            if(priceText === null) return;

            const price = priceText.trim() === '' ? null : Number(priceText);

            if (price !== null && (!Number.isFinite(price) || price<1)) {
                Records.showToast('料金は1円以上で入力してください');
                return;
            }

            if (Settings.settings.stores.some(item=>item.id !== store.id && item.name === trimmed)) {
                Records.showToast('同じ店舗名が登録されています');
                return;
            }

            store.name = trimmed;
            store.price = price;
            Settings.saveSettings();
            Settings.renderSettings();
            Records.updateStoreFieldForDate();
            Records.showToast('店舗情報を更新しました');
        }));

        Utils.$$('.setting-delete-store',list).forEach(button=>button.addEventListener('click',()=>{
            const store = Settings.settings.stores.find(item=>item.id===button.dataset.id);

            if (!store || !confirm(`「${store.name}」を店舗一覧から削除しますか？\n過去の記録に保存された店舗情報は残ります。`)) return;

            Settings.settings.stores = Settings.settings.stores.filter(item=>item.id!==store.id);
            Settings.exercises = Settings.settings.exercises;
            Settings.saveSettings();
            Settings.renderSettings();
            Records.updateStoreFieldForDate();
            Records.showToast('店舗を削除しました');
        }));
    }

    static renderExerciseSettings() {
        const part = Utils.$('#settings-part').value;
        const list = Utils.$('#exercise-settings-list');

        if (!list) return;

        const names = Settings.exercises?.[part] || [];
        list.innerHTML = names.map((name,index)=>{
            const pinned = name === 'その他（自由入力）';
            return `
                <div class="setting-row">
                    <div class="setting-row-info"><strong>${Utils.escapeHTML(name)}</strong>${pinned?'<span>固定項目</span>':''}</div>
                    <div class="setting-row-actions">
                    ${pinned?'':`<button type="button" class="setting-edit-exercise" data-index="${index}">編集</button><button type="button" class="setting-delete-exercise" data-index="${index}">削除</button>`}
                </div>
            </div>`;
        }).join('');

        Utils.$$ ('.setting-edit-exercise',list).forEach(button=>button.addEventListener('click',()=>{
            const index = Number(button.dataset.index), oldName = names[index];
            const nextName = prompt('種目名を入力してください',oldName);

            if (nextName === null) return;

            const trimmed = nextName.trim();

            if (!trimmed) {
                Records.showToast('種目名を入力してください');
                return;
            }

            if (names.some((name, i)=>i !== index && name === trimmed)) {
                Records.showToast('同じ種目が登録されています');
                return;
            }

            names[index] = trimmed;

            // 過去のトレーニング記録の種目名は変更しない
            Settings.saveSettings();
            Settings.renderSettings();
            Settings.refreshExerciseSelectors();
            Records.showToast('種目名を更新しました');
        }));

        Utils.$$ ('.setting-delete-exercise',list).forEach(button=>button.addEventListener('click',()=>{
            const index = Number(button.dataset.index), name = names[index];

            if (!confirm(`「${name}」を種目一覧から削除しますか？\n過去の記録は削除されません。`)) return;

            names.splice(index, 1);
            Settings.saveSettings();
            Settings.renderSettings();
            Settings.refreshExerciseSelectors();
            Records.showToast('種目を削除しました');
        }));
    }

    static addStore() {
        const name = Utils.$('#new-store-name').value.trim();
        const priceText = Utils.$('#new-store-price').value.trim();

        if (!name) {
            Records.showToast('店舗名を入力してください');
            return;
        }

        if (!priceText || !Number.isFinite(Number(priceText)) || Number(priceText) < 1) {
            Records.showToast('月額料金を1円以上で入力してください');
            return;
        }

        if (Settings.settings.stores.some(store=>store.name === name)) {
            Records.showToast('同じ店舗名が登録されています');
            return;
        }

        Settings.settings.stores.push({id:'store-'+Date.now() + '-'+Math.random().toString(16).slice(2), name, price :Number(priceText)});
        Settings.saveSettings();
        Utils.$('#new-store-name').value = '';
        Utils.$('#new-store-price').value = '';
        Settings.renderSettings();
        Records.updateStoreFieldForDate();
        Records.showToast('店舗を追加しました');
    }

    static addExercise() {
        const part = Utils.$('#settings-part').value;
        const name = Utils.$('#new-exercise-name').value.trim();

        if (!name) {
            Records.showToast('種目名を入力してください');
            return;
        }

        if (name==='その他（自由入力）') {
            Records.showToast('この項目名は使用できません');
            return;
        }

        const names = Settings.exercises[part] || (Settings.exercises[part]=[]);

        if (names.includes(name)) {
            Records.showToast('同じ種目が登録されています');
            return;
        }

        const customIndex = names.indexOf('その他（自由入力）');

        if (customIndex >= 0) names.splice(customIndex,0,name); else names.push(name);

        Settings.settings.exercises = Settings.exercises;
        Settings.saveSettings();
        Utils.$('#new-exercise-name').value='';
        Settings.renderSettings();
        Settings.refreshExerciseSelectors();
        Records.showToast('種目を追加しました');
    }

    static saveContract() {
        const start = Utils.$('#contract-start').value;
        const end = Utils.$('#contract-end').value;

        if (!start || !end) {
            Records.showToast('契約開始日と終了日を入力してください');
            return;
        }

        if(start > end) {
            Records.showToast('終了日は開始日以降にしてください');
            return;
        }

        Settings.settings.contractStart = start;
        Settings.settings.contractEnd = end;
        Settings.saveSettings();
        Settings.renderSettings();
        Records.showToast('契約期間を保存しました');
    }

    static addDaysISO(date, days) {
        const d = Utils.parseDate(date);
        d.setDate(d.getDate()+days);
        return Utils.dateISO(d);
    }

    static renderGymCostSummary() {
        const target = Utils.$('#gym-cost-summary');

        if (!target) return;

        const start = Settings.settings.contractStart, end = Settings.settings.contractEnd;

        if (!start || !end || start > end) {
            target.innerHTML = '<p class="muted small">契約期間を正しく設定してください。</p>';
            return;
        }

        const visitByDate = new Map();
        Records.records.forEach(record=>{
            if (record.date < start || record.date > end) return;

            if (!visitByDate.has(record.date))visitByDate.set(record.date, record.gymStore || null);
        });

        const cycles = [];

        for(let cycleStart = start; cycleStart <= end; cycleStart = Settings.addDaysISO(cycleStart,30)) {
            const cycleEnd = Settings.addDaysISO(cycleStart,29) > end ? end : Settings.addDaysISO(cycleStart, 29);
            const visits = [...visitByDate.entries()].filter(([date])=>date >= cycleStart && date <= cycleEnd).map(([date, store])=>({date, store}));
            const counts = new Map();
            visits.forEach(visit=>{
                const store = visit.store||{id: 'unknown', name: '店舗情報なし', price: null};
                const key = store.name || '店舗情報なし';

                if (!counts.has(key)) counts.set(key, {name: key, price: store.price ?? null, count: 0, lastDate: visit.date});
                
                const item = counts.get(key);
                item.count++;

                if(visit.date >= item.lastDate) {
                    item.lastDate = visit.date;
                    item.price = store.price ?? null;
                }
            });
            const ranked = [...counts.values()].sort((a, b)=>b.count - a.count || b.lastDate.localeCompare(a.lastDate));
            cycles.push({start: cycleStart, end: cycleEnd, visits, winner: ranked[0] || null});
        }

        // 契約期間全体（30日×周期数）の集計
        const usedCycles = cycles.filter(c=>c.winner);
        const totalVisits = cycles.reduce((sum, c)=>sum + c.visits.length, 0);
        const hasUnpriced = usedCycles.some(c=>c.winner.price === null);
        const totalFee = usedCycles.reduce((sum, c)=>sum + (Number(c.winner.price) || 0), 0);
        const yearCost = totalVisits > 0 && !hasUnpriced ? totalFee / totalVisits : null;
        const totalDays = Math.round((Utils.parseDate(end) - Utils.parseDate(start)) / 86400000) + 1;

        const yearHTML = `
            <div class="cost-year">
                <div class="cost-cycle-head">
                    <strong>契約期間の合計（${totalDays}日・${cycles.length}周期）</strong>
                    <span>${totalVisits}回</span>
                </div>
                ${totalVisits
                    ? `<p class="cost-value">${yearCost === null ? '算出不可' : Math.round(yearCost).toLocaleString() + '円／回'}</p>
                    <p class="muted small">${hasUnpriced
                            ? '料金未登録の店舗が含まれるため算出できません'
                            : `料金合計 ${totalFee.toLocaleString()}円 ÷ ${totalVisits}回`}</p>`
                    : '<p class="muted small">この期間の利用記録はありません。</p>'}
            </div>`;

        target.innerHTML = yearHTML + cycles.map(cycle=>{
            const winner = cycle.winner;
            const cost = winner && winner.price !== null && winner.count > 0 ? (Number(winner.price)/cycle.visits.length) : null;
            return `
                <div class="cost-cycle">
                    <div class="cost-cycle-head">
                        <strong>${Utils.fmtDate(cycle.start,{year: 'numeric', month: 'short', day: 'numeric'})}〜${Utils.fmtDate(cycle.end,{year: 'numeric' , month: 'short' , day: 'numeric'})}</strong>
                        <span>${cycle.visits.length}回</span>
                    </div>
                    ${winner?`<p>最多利用店舗：<strong>${Utils.escapeHTML(winner.name)}</strong>（${winner.count}回）</p>
                    <p class="cost-value">${cost === null ? '算出不可' : Math.round(cost).toLocaleString()+'円／回'}</p>
                    <p class="muted small">適用料金：${winner.price === null ? '未登録' : Number(winner.price).toLocaleString()+'円'} ÷ ${cycle.visits.length}回</p>`:'<p class="muted small">この期間の利用記録はありません。</p>'}
                </div>`;
        }).join('');
    }

    static renderSettings() {
        if (!Utils.$('#contract-start')) return;

        Utils.$('#contract-start').value = Settings.settings.contractStart||'';
        Utils.$('#contract-end').value = Settings.settings.contractEnd||'';
        Settings.renderStoreSettings();
        Settings.renderExerciseSettings();
        Settings.renderGymCostSummary();
        Settings.renderStoreOptions();
    }

}