class Graph {

    static period = 'month';
    static cursor = (()=>{
        const d = new Date();
        d.setDate(1);
        return d;
    })();

    static renderGraphs() {
        const y = Graph.cursor.getFullYear(),m = Graph.cursor.getMonth();
        const list = Graph.period === 'month' ? Records.monthRecords(y, m) : Records.yearRecords(y);
        
        Utils.$('#graph-period-title').textContent = Graph.period === 'month' ? `${y}年${m+1}月` : `${y}年`;
        const chart = Utils.$('#graph-parts-chart');
        chart.innerHTML = Utils.donutHTML(list, '期間集計');
        Utils.drawDonut(Utils.$('.donut-canvas', chart), list);
        Graph.renderTrendOptions();
        Graph.renderTrend();
    }

    static renderTrend() {
        const part = Utils.$('#trend-part').value || '胸', exercise = Utils.$('#trend-exercise').value;
        const relevant = Records.records.filter(r=>r.part === part && !r.isTreadmill && (!exercise || r.exercise === exercise));
        const byDate = {};

        relevant.forEach(r=>{
            byDate[r.date] = (byDate[r.date] || 0) + Utils.sumVolume([r]);
        });

        const points = Object.entries(byDate).sort((a, b)=>a[0].localeCompare(b[0])).map(([date, volume]) => ({date, volume}));
        const chart = Utils.$('#trend-chart');
        chart.innerHTML = '';

        if (!points.length) {
            chart.innerHTML = '<div class="empty-state"><span>⌁</span><h3>まだ推移を表示できません</h3><p>選択した部位の筋トレ記録を追加すると、ここに表示されます。</p></div>';
            Utils.$('#trend-summary').innerHTML = '';
            return;
        }

        const canvas=document.createElement('canvas');
        canvas.className='line-canvas';
        canvas.width=680;canvas.height=300;
        canvas.setAttribute('aria-label','トレーニングボリュームの推移');
        chart.appendChild(canvas);
        Graph.drawLine(canvas,points);
        const latest=points[points.length-1].volume, first=points[0].volume, change=first ? Math.round((latest-first) / first * 100) : 0;
        Utils.$('#trend-summary').innerHTML=`<div><span>直近のボリューム</span><strong>${Math.round(latest).toLocaleString()} kg·rep</strong></div><div><span>初回からの変化</span><strong>${change>0?'+':''}${change}%</strong></div>`;
    }

    static renderTrendOptions() {
        const part = Utils.$('#trend-part').value || '胸', sel = Utils.$('#trend-exercise'), prev = sel.value;
        const names = [...new Set(Records.records.filter(r=>r.part === part && !r.isTreadmill).map(r=>r.exercise))];
        sel.innerHTML = '<option value="">すべての種目</option>' + names.map(n=>`<option value="${Utils.escapeHTML(n)}">${Utils.escapeHTML(n)}</option>`).join('');
        if (names.includes(prev))sel.value=prev;
    }

    static drawLine(canvas, points) {
        const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
        ctx.clearRect(0,0,w,h);
        const padL = 54, padR = 18, padT = 25, padB = 48, plotW = w - padL - padR, plotH = h - padT - padB;
        const max = Math.max(...points.map(p=>p.volume), 1) * 1.15;
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= 4; i++) {
            const y = padT + plotH * i / 4;
            ctx.strokeStyle = '#e9eee6';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(w - padR, y);
            ctx.stroke();
            ctx.fillStyle = '#8b958b';
            ctx.fillText(Math.round(max * (1-i/4)).toLocaleString(), padL-9, y);
        }

        const coords = points.map((p,i)=>({x:points.length === 1 ? padL+plotW/2 : padL+i*plotW/(points.length-1), y: padT+plotH-(p.volume/max)*plotH,p}));
        if (coords.length > 1) {
            ctx.beginPath();
            coords.forEach((p,i)=>i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#20c997';
            ctx.lineJoin = 'round';
            ctx.stroke();
            ctx.lineTo(coords[coords.length-1].x, padT+plotH);
            ctx.lineTo(coords[0].x,padT+plotH);
            ctx.closePath();
            ctx.fillStyle = '#20c99725';ctx.fill();
        }

        coords.forEach(c=>{
            ctx.beginPath();
            ctx.arc(c.x,c.y,4.5,0,Math.PI*2);
            ctx.fillStyle = '#20c997';
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth=2;ctx.stroke();
        });

        const tickIndices = [...new Set([0,Math.floor((points.length-1)/2),points.length-1])];
        ctx.fillStyle = '#7c877f';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        tickIndices.forEach(i=>{
            const c=coords[i];
            ctx.fillText(`${Utils.parseDate(c.p.date).getMonth()+1}/${Utils.parseDate(c.p.date).getDate()}`,c.x,h-padB+15);
        });  
    }

}