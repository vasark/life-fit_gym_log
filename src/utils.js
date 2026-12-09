class Utils {

    static STORAGE_KEY = 'gym_log_records';

    static SETTINGS_KEY = 'gym_log_settings';

    static parts = ['胸', '肩', '背中', '腕', '足', 'その他'];

    static colors = ['#FF6B6B','#FFAA5B','#FFE066','#8FE388','#55D6BE','#65B5FF'];

    static defaultExercise = {
        '胸':['ベンチプレス','インクラインベンチプレス','インクラインダンベルプレス','ディップス','ケーブルクロスオーバー','その他（自由入力）'],
        '肩':['ダンベルショルダープレス','スミスマシンショルダープレス','ミリタリープレス','サイドレイズ','マシンショルダープレス','フェイスプル','その他（自由入力）'],
        '背中':['ラットプルダウン','チンニング','ケーブルローイング','ベントオーバーロー','ケーブルプルオーバー','その他（自由入力）'],
        '腕':['インクラインダンベルカール','プリチャーカール','ライイングエクステンション','ケーブルトライセプスエクステンション','ケーブルプレスダウン','その他（自由入力）'],
        '足':['スクワット','レッグプレス','レッグエクステンション','レッグカール','カーフレイズ','その他（自由入力）'],
        'その他':['トレッドミル','アブドミナルクランチ','レッグレイズ','その他（自由入力）']
    };

    static defaultStores = [
        {id:'ichijoji',name:'一乗寺店',price:3058},
        {id:'shimogamo',name:'下鴨本通店',price:3278},
        {id:'sangidaimae',name:'京都産業大学前店',price:3058},
        {id:'kitayama',name:'北山大橋店',price:3278}
    ];

    static $(s, root=document) {
        return root.querySelector(s);
    }

    static $$(s, root=document) {
        return [...root.querySelectorAll(s)];
    }

    static pad(n) {
        return String(n).padStart(2, '0');
    }

    static dateISO(d) {
        return `${d.getFullYear()}-${Utils.pad(d.getMonth()+1)}-${Utils.pad(d.getDate())}`;
    }

    static todayISO() {
        const d = new Date();
        return `${d.getFullYear()}-${Utils.pad(d.getMonth()+1)}-${Utils.pad(d.getDate())}`;
    }

    static parseDate(s) {
        const [y, m ,d] = s.split('-').map(Number);
        return new Date(y, m-1, d);
    }

    static fmtDate(s, opts = {year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'}) {
        return Utils.parseDate(s).toLocaleDateString('ja-JP', opts);
    }

    static escapeHTML(s) {
        return String(s).replace(/[&<>"']/g, c=>({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    static uniqueDates(list) {
        return new Set(list.map(r=>r.date));
    }

    static partCounts(list) {
        const counts = Object.fromEntries(Utils.parts.map(p=>[p, 0]));
        list.forEach(r=>{counts[r.part] = (counts[r.part]||0)+1;});
        return counts;
    }

    static sumVolume(list) {
        return list.reduce((sum, r)=>sum+(r.sets||[]).reduce((s, set)=>s+(Number(set.weight)||0) * (Number(set.reps)||0), 0), 0);
    }

    static donutHTML(list, title) {
        const counts = Utils.partCounts(list), total = Utils.parts.reduce((s, p)=>s+counts[p], 0);

        if (!total) {
            return `<div class="empty-state"><span>◌</span><h3>まだ記録がありません</h3><p>トレーニングを記録すると、部位の内訳が表示されます。</p></div>`;
        }

        return `
            <div class="donut-layout">
                <canvas class="donut-canvas" width="300" height="300"
                    aria-label = ${Utils.escapeHTML(title)}の部位別円グラフ></canvas>
                    
                <div class="legend">
                    ${Utils.parts.filter(p=>counts[p]).map(p=>`
                        <div class="legend-item">
                        <i class="legend-dot" style="background:${Utils.colors[Utils.parts.indexOf(p)]}"></i>
                        <span>${Utils.escapeHTML(p)}</span>
                        <span class="legend-dots"></span>
                        <strong>${Math.round(counts[p]/total*100)}%</strong>
                        </div>
                    `).join('')}
                </div>
            </div>`;
    }

    static drawDonut(canvas, list) {
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const counts =  Utils.partCounts(list);
        const values = Utils.parts.map(p=>counts[p]);
        const total = values.reduce((a, b)=>a+b, 0);
        const cx = 150, cy = 150, r = 118, inner = 75;
        ctx.clearRect(0, 0, 300, 300);

        if (!total) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI*2);
            ctx.strokeStyle = '#293a32';
            ctx.lineWidth = r - inner;
            ctx.stroke();
            return;
        }

        let angle = -Math.PI / 2;
        values.forEach((v, i)=>{
            if (!v) return;

            const end = angle + v / total * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r, angle, end);
            ctx.arc(cx, cy, inner, end, angle, true);
            ctx.closePath();
            ctx.fillStyle = Utils.colors[i];
            ctx.fill();
            angle = end;
        });

        ctx.fillStyle = '#f1f7f4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 30px DM Sans, sans-serif';
        ctx.fillText(total, cx, cy-5);
        ctx.font = '12px sans-serif';
        ctx.fillStyle = '#7c877f';
        ctx.fillText('記録数', cx, cy+22);
    }
}
