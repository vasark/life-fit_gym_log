class Records {

    static initialized = false;
    static records = Records.loadRecords();
    static setRows = [];
    static editingRecordId = null;

    static loadRecords() {
        try {
            const v = JSON.parse(localStorage.getItem(Utils.STORAGE_KEY)|| '[]');
            return Array.isArray(v) ? v : []
        } catch(e) {
            return [];
        }
    }

    static persist() {
        localStorage.setItem(Utils.STORAGE_KEY, JSON.stringify(Records.records));
    }

    static isTreadmill() {
        return Utils.$('#exercise').value === 'トレッドミル';
    }
    
    static isCustom() {
        return Utils.$('#exercise').value === 'その他（自由入力）';
    }

    static exerciseName() {
        return Records.isCustom() ? Utils.$('#custom-exercise').value.trim() : Utils.$('#exercise').value;
    }

    static showToast(msg) {
        const t = Utils.$('#toast');
        t.textContent = msg;
        t.classList.add('show');
        setTimeout(()=>t.classList.remove('show'), 2400);
    }

    static recordsForDate(date) {
        return Records.records.filter(r=>r.date===date).sort((a, b)=>a.createdAt - b.createdAt);
    }
    
    // 指定日にすでに記録があるか確認
    static getStoreForDate(date) {
        const list = Records.recordsForDate(date);
        return list.length ? list[0].gymStore || null : null;
    }
    
    // 指定日の店舗選択欄を更新
    static updateStoreFieldForDate() {
        const date = Utils.$('#record-date').value;
        const wrap = Utils.$('#gym-store-wrap');
        const select = Utils.$('#gym-store');

        if (Records.editingRecordId !== null) {
            wrap.classList.add('hidden');
            return;
        }

        const existingRecords = Records.recordsForDate(date);

        if (existingRecords.length > 0) {
            wrap.classList.add('hidden');
            return;
        }

        wrap.classList.remove('hidden');

        select.innerHTML = 
            '<option value="">店舗を選択してください</option>'+
            Settings.settings.stores.map(store=>
                `<option value="${Utils.escapeHTML(store.id)}">${Utils.escapeHTML(store.name)} (${store.price===null ? '料金未登録' : store.price.toLocaleString() + '円'})</option>`
            ).join('')+
            '<option value="custom">その他（自由入力）</option>';
        
            Utils.$('#custom-store-wrap').classList.add('hidden');
            Utils.$('#custom-store').value = '';
    }

    static selectedGymStore() {
        const value = Utils.$('#gym-store').value;

        if (value === 'custom') {
            const name = Utils.$('#custom-store').value.trim();

            if (!name) return null;

            return {
                id: 'custom-' + Date.now(),
                name,
                price: null
            };
        }

        const store = Settings.settings.stores.find(s=>s.id === value);

        if (!store) return null;

        return {
            id: store.id,
            name: store.name,
            price: store.price
        };
    }

    static monthRecords(y, m) {
        return Records.records.filter(r=>{
            const d = Utils.parseDate(r.date);
            return d.getFullYear() === y && d.getMonth() === m;
        });
    }

    static yearRecords(y) {
        return Records.records.filter(r=>Utils.parseDate(r.date).getFullYear() === y);
    }

    static makeSetCard(index, data = {}) {
        const treadmill = Records.isTreadmill();
        const card = document.createElement('div');

        card.className = 'set-card';
        card.dataset.index = index;

        card.innerHTML = `
            <div class="set-head">
                <span>${index+1}セット目</span>
                ${index > 0 ?'<button type="button" class="set-remove">削除</button>' : ''}
            </div>
            <div class="set-fields">
                ${treadmill
                    ?  `<div>
                            <label>時間（分）</label>
                            <input class="set-duration" type="number" min="1" max="1440" step="1" inputmode="numeric" placeholder="例：20" value="${data.duration??''}">
                        </div>
                        <div>
                            <label>メモ（任意）</label>
                            <input class="set-note" type="text" maxlength="40" placeholder="傾斜・速度など" value="${Utils.escapeHTML(data.note||'')}">
                        </div>`
                    :  `<div>
                            <label>重量（kg）</label>
                            <input class="set-weight" type="number" min="0" max="2000" step="0.5" inputmode="decimal" placeholder="例：40" value="${data.weight??''}">
                        </div>
                        <div>
                            <label>回数（rep）</label>
                            <input class="set-reps" type="number" min="1" max="1000" step="1" inputmode="numeric" placeholder="例：10" value="${data.reps??''}">
                        </div>`
                }
            </div>`;
        
        const remove = Utils.$('.set-remove', card);

        if (remove) {
            remove.addEventListener('click', ()=>{
                const targetIndex = Number(card.dataset.index);

                Records.captureSetInputs();

                if (Records.setRows.length <= 1) {
                    Records.showToast('最低1セットは残してください');
                    return;
                }

                Records.setRows.splice(targetIndex, 1);
                Records.renderSets();
            });
        }

        // 重量とrep数が両方入力されたら次のセットを自動追加
        if (!treadmill) {
            const weight = Utils.$('.set-weight', card);
            const reps = Utils.$('.set-reps', card);

            const checkAndAddSet = () => {
                console.log('checkAndAddSet', index, Records.setRows.length, new Error().stack);

                // 最後のセット以外は自動追加しない
                if (index !== Records.setRows.length - 1) return;
                
                if (
                    weight.value === '' ||
                    reps.value === '' ||
                    !Number.isFinite(Number(weight.value)) ||
                    !Number.isFinite(Number(reps.value)) ||
                    Number(weight.value) < 0 ||
                    Number(reps.value) <= 0
                ) return;

                // 今入力している欄を覚えておく（何番目のセットの、重量かrepか）
                const cardIndex = Utils.$$('#sets-list .set-card').indexOf(card);
                const field = document.activeElement === weight ? '.set-weight' : '.set-reps';

                Records.captureSetInputs();
                Records.setRows.push({
                    weight: '',
                    reps: '',
                });
                Records.renderSets();

                // 作り直したあとの、同じ欄にフォーカスを戻す（カーソルは文字の末尾）
                const target = Utils.$$('#sets-list .set-card')[cardIndex]?.querySelector(field);

                if (target) {
                    target.focus();
                    const v = target.value;
                    target.value = '';
                    target.value = v;
                }
                
            };

            weight.addEventListener('input', checkAndAddSet);
            reps.addEventListener('input', checkAndAddSet);
        }

        return card;
    }

    static captureSetInputs() {
        Records.setRows = Utils.$$('#sets-list .set-card').map(card=>{
            // 表示中のカードに存在する入力欄をみて種類を判定する
            const durationInput = Utils.$('.set-duration', card);

            if (durationInput) {
                return {
                    duration: durationInput.value,
                    note: Utils.$('.set-note', card) ?.value || '',
                };
            }

            const weightInput = Utils.$('.set-weight', card);
            const repsInput = Utils.$('.set-reps', card);

            if (weightInput && repsInput) {
                return {
                    weight: weightInput.value,
                    reps: repsInput.value,
                };
            }
            // 入力欄が見つからない場合も処理全体を停止させない
            return {};
        });
    }

    static renderSets() {
        console.log('renderSets', Records.setRows.length, new Error().stack);
        const list = Utils.$('#sets-list');
        list.innerHTML = '';
        Records.setRows.forEach((row, i)=>list.appendChild(Records.makeSetCard(i, row)));
        Utils.$('#set-count').textContent = `${Records.setRows.length} SET${Records.setRows.length === 1 ? '' : 'S'}`;
        Utils.$('#add-set').classList.toggle('hidden', !Records.setRows.length);
    }

    static beginExercise() {
        const chosen = Utils.$('#exercise').value;
        Utils.$('#custom-exercise-wrap').classList.toggle('hidden', !Records.isCustom());
        Utils.$('#set-entry').classList.toggle('hidden', !chosen);
        if (!chosen) {
            Records.setRows = [];
            Records.renderSets();
            return;
        }
        Utils.$('#selected-exercise-title').textContent = Records.isCustom() ? '種目を入力' : chosen;
        Records.setRows = [{}];
        Records.renderSets();
    }

    static saveRecord() {
        const date = Utils.$('#record-date').value;
        const part = Utils.$('#body-part').value;
        const name = Records.exerciseName();

        if (!date) {
            Records.showToast('日付を選択してください');
            return;
        }

        if (!Settings.settings.contractStart || !Settings.settings.contractEnd) {
            Records.showToast('設定から契約期間を登録してください');
            return;
        }

        if (Settings.settings.contractStart > Settings.settings.contractEnd) {
            Records.showToast('契約期間の日付が正しくありません');
            return;
        }

        if (date < Settings.settings.contractStart || date > Settings.settings.contractEnd) {
            Records.showToast('契約期間外の日付は記録できません');
            return;
        }

        if (!part) {
            Records.showToast('部位を選択してください');
            return;
        }

        if (!name) {
            Records.showToast('種目名を入力してください');
            return;
        }

        // 店舗情報を取得
        let gymStore;

        if (Records.editingRecordId !== null) {
            const oldRecord = Records.records.find(r=>String(r.id) === String(Records.editingRecordId));
            gymStore = oldRecord ?.gymStore || Records.getStoreForDate(date);
        } else {
            const existingRecord = Records.recordsForDate(date);

            // その日に初めて記録する場合だけ店舗を選択
            if (existingRecord.length === 0) {
                gymStore = Records.selectedGymStore();
                if (!gymStore) {
                    Records.showToast('利用店舗を選択してください');
                    return;
                }
            } else {
                // 以前の記録に店舗情報がない場合はnullのまま引き継ぐ
                gymStore = existingRecord[0].gymStore || null;
            }
        }

        const treadmill = Records.isTreadmill();
        let setCards = Utils.$$('#sets-list .set-card');

        // 最後のセットが完全な空欄なら保存対象から除外
        if (setCards.length) {
            const lastCard = setCards[setCards.length-1];
            const durationInput = Utils.$('.set-duration', lastCard);
            const weightInput = Utils.$('.set-weight', lastCard);
            const repsInput = Utils.$('.set-reps', lastCard);

            if (durationInput && durationInput.value === '') {
                setCards.pop();
            } else if (weightInput && repsInput && weightInput.value === '' && repsInput.value === '') {
                setCards.pop();
            }
        }

        if (!setCards.length) {
            Records.showToast('セットを入力してください');
            return;
        }

        const savedSets = [];

        for (let i = 0; i < setCards.length; i++) {
            const card = setCards[i];
            // 各カードに実際に表示されている入力欄で判定する
            const durationInput = Utils.$('.set-duration', card);
            if (durationInput) {
                const duration = durationInput.value;
                const note = Utils.$('.set-note', card) ?.value.trim() || '';
                if (!duration || Number(duration) <= 0) {
                    Records.showToast(`${i+1}セット目の時間を入力してください`);
                    return;
                }
                savedSets.push({duration: Number(duration), note});
            } else {
                const weightInput = Utils.$('.set-weight', card);
                const repsInput = Utils.$('.set-reps', card);
                if (!weightInput || !repsInput) {
                    Records.showToast(`${i+1}セット目の入力欄を読み取れません`);
                    return;
                }
                const weight = weightInput.value, reps = repsInput.value;
                if (weight === '' || reps === '' || Number(weight) < 0 || Number(reps) <= 0) {
                    Records.showToast(`${i+1}セット目の重量とrep数を入力してください`);
                    return;
                }
                savedSets.push({weight: Number(weight), reps: Number(reps)});
            }
        }

        if (Records.editingRecordId !== null) {
            const index = Records.records.findIndex(r=>String(r.id) === String(Records.editingRecordId))

            if (index !== -1) {
                Records.records[index] = {
                    ...Records.records[index],
                    date,
                    part,
                    exercise: name,
                    isTreadmill: treadmill,
                    sets: savedSets
                };
            }

            Records.showToast('記録を更新しました！');

        } else {
            Records.records.push({
                id: Date.now() + Math.random().toString(16).slice(2),
                date,
                part,
                exercise: name,
                isTreadmill: treadmill,
                sets: savedSets,
                gymStore,
                createdAt: Date.now()
            });

            Records.showToast('トレーニングを記録しました！');
        }

        Records.persist();
        Records.resetRecordFrom();

        Calendar.selectedDate = date;
        Calendar.cursor = Utils.parseDate(date);
        Calendar.cursor.setDate(1);
        Calendar.renderCalendar();
        Calendar.renderCalendarDetail(date);
        Graph.renderGraphs();
        Settings.renderExerciseSettings();
    }
    
    static resetRecordFrom() {
        Records.editingRecordId = null;
        Utils.$('#body-part').value = '';
        Utils.$('#exercise').innerHTML = '<option value="">先に部位を選択</option>';
        Utils.$('#exercise').disabled = true;
        Utils.$('#custom-exercise').value = '';
        Utils.$('#custom-exercise-wrap').classList.add('hidden');
        Utils.$('#set-entry').classList.add('hidden');
        Utils.$('#save-record').innerHTML = '記録する <span>→</span>';
        Utils.$('#cancel-edit').classList.add('hidden');
        Records.setRows = [];
        Records.renderSets();
        Records.updateStoreFieldForDate();
    }

    static startEditingRecord(id) {
        const record=Records.records.find(r=>String(r.id)===String(id));
        if(!record)return;
        Records.editingRecordId=record.id;
        Utils.$('#record-date').value = record.date;
        Utils.$('#body-part').value = record.part;
        const sel=Utils.$('#exercise');
        const choices=Settings.exercises[record.part]||[];
        const isKnown=choices.includes(record.exercise);
        const useCustom=!isKnown;
        sel.innerHTML='<option value="">種目を選択</option>'+choices.map(e=>`<option value="${Utils.escapeHTML(e)}">${Utils.escapeHTML(e)}</option>`).join('');
        sel.disabled=false;
        sel.value=useCustom?'その他（自由入力）': record.exercise;
        Utils.$('#custom-exercise').value = useCustom ? record.exercise : '';
        Utils.$('#custom-exercise-wrap').classList.toggle('hidden', !useCustom);
        Utils.$('#set-entry').classList.remove('hidden');
        Utils.$('#selected-exercise-title').textContent = record.exercise;
        Records.setRows=(record.sets||[]).map(s=>({...s}));
        Records.renderSets();
        Utils.$('#save-record').innerHTML='変更を保存 <span>→</span>';
        Utils.$('#cancel-edit').classList.remove('hidden');
        Utils.$$ ('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab==='record'));
        Utils.$$ ('.panel').forEach(p=>p.classList.toggle('active',p.id==='panel-record'));
        window.scrollTo({top:0,behavior:'smooth'});
    }

    static init() {
        if (Records.initialized) return;
        Records.initialized = true;

        Utils.$('#record-date').value = Utils.todayISO();

        Body.setupTabs();

        // 日付を変更したときに店舗選択欄を更新
        Utils.$('#record-date').addEventListener('change', Records.updateStoreFieldForDate);

        // その他（自由入力）を選んだとき
        Utils.$('#gym-store').addEventListener('change', ()=>{
            const isCustom = Utils.$('#gym-store').value === 'custom';

            Utils.$('#custom-store-wrap').classList.toggle('hidden', !isCustom);

            if (isCustom) {
                Utils.$('#custom-store').focus();
            }
        });

        // 設定画面の操作
        Utils.$('#save-contract').addEventListener('click',Settings.saveContract);
        Utils.$('#add-store').addEventListener('click',Settings.addStore);
        Utils.$('#settings-part').addEventListener('change',Settings.renderExerciseSettings);
        Utils.$('#add-exercise').addEventListener('click',Settings.addExercise);
        
        Utils.$('#body-part').addEventListener('change', () => {

            // 部位に応じて種目一覧を更新
            Settings.refreshExerciseSelectors();

            // 自由入力欄をリセット
            Utils.$('#custom-exercise').value = '';

            Utils.$('#custom-exercise-wrap').classList.add('hidden');

            // 選択した部位に応じてセット入力を更新
            Records.beginExercise();
        });

        Utils.$('#exercise').addEventListener('change',Records.beginExercise);
        Utils.$('#custom-exercise').addEventListener('input',()=>{
            Utils.$('#selected-exercise-title').textContent = Utils.$('#custom-exercise').value.trim()||'種目を入力';
        });
        Utils.$('#add-set').addEventListener('click',()=>{
            Records.captureSetInputs();
            Records.setRows.push({});
            Records.renderSets();
        });
        Utils.$('#save-record').addEventListener('click',Records.saveRecord);
        Utils.$('#cancel-edit').addEventListener('click',()=>{
            Records.resetRecordFrom();
            Records.showToast('編集をキャンセルしました');
        });
        Utils.$('#prev-month').addEventListener('click',()=>{
            Calendar.cursor.setMonth(Calendar.cursor.getMonth()-1);
            Calendar.renderCalendar();
            Calendar.renderMonthDetail(Calendar.cursor.getFullYear(),Calendar.cursor.getMonth());
        });
        Utils.$('#next-month').addEventListener('click',()=>{
            Calendar.cursor.setMonth(Calendar.cursor.getMonth()+1);
            Calendar.renderCalendar();
            Calendar.renderMonthDetail(Calendar.cursor.getFullYear(),Calendar.cursor.getMonth());
        });
        Utils.$$ ('.period-button').forEach(b=>b.addEventListener('click',()=>{
            Utils.$$ ('.period-button').forEach(x=>x.classList.toggle('active',x===b));
            Graph.period=b.dataset.period;
            Graph.renderGraphs();
        }));
        Utils.$('#prev-period').addEventListener('click',()=>{
            if(Graph.period === 'month') Graph.cursor.setMonth(Graph.cursor.getMonth()-1);
            else Graph.cursor.setFullYear(Graph.cursor.getFullYear()-1);
            Graph.renderGraphs();
        });
        Utils.$('#next-period').addEventListener('click',()=>{
            if(Graph.period==='month')Graph.cursor.setMonth(Graph.cursor.getMonth()+1);
            else Graph.cursor.setFullYear(Graph.cursor.getFullYear()+1);
            Graph.renderGraphs();
        });
        Utils.$('#trend-part').addEventListener('change',()=>{
            Graph.renderTrendOptions();
            Graph.renderTrend();
        });
        Utils.$('#trend-exercise').addEventListener('change',Graph.renderTrend);
        Records.updateStoreFieldForDate();
        Calendar.renderCalendar();
        Calendar.renderCalendarDetail(Calendar.selectedDate);
        Graph.renderGraphs();
        Settings.renderSettings();  

    }
}

document.addEventListener('DOMContentLoaded', ()=>Records.init());
