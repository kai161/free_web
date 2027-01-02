(() => {
    const {main, byId, status}=toolUI;
    const t = toolUI.text;
    main.innerHTML=`<div class="split">
        <label>${t('源时区','From')}<select id="from"></select></label>
        <label>${t('目标时区','To')}<select id="to"></select></label>
        <label>${t('当地日期和时间','Local date and time')}<input type="datetime-local" id="when" min="1900-01-01T00:00" max="2099-12-31T23:59"></label>
        <label id="fold" hidden>${t('重复时段','Repeated time')}<select id="occurrence">
            <option>${t('较早一次','Earlier')}</option><option>${t('较晚一次','Later')}</option>
        </select></label></div>
        <div class="toolbar"><button id="now">${t('当前时间','Now')}</button>
        <button id="swap">${t('交换时区','Swap zones')}</button></div>
        <output id="answer"></output><div class="toolbar"><p id="notice" role="status"></p>
        <button class="primary" id="copy">${t('复制结果','Copy result')}</button></div>`;
    const from=byId('from'), to=byId('to'), when=byId('when'), occurrence=byId('occurrence');
    const answer=byId('answer'), copy=byId('copy');
    const local=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const common=['UTC',local,'America/New_York','America/Los_Angeles','Europe/London','Europe/Paris',
        'Asia/Shanghai','Asia/Tokyo','Asia/Kolkata','Australia/Sydney'];
    for (const zone of new Set([...common,...(Intl.supportedValuesOf?.('timeZone') || [])])) {
        for (const select of [from,to]) select.add(new Option(zone.replaceAll('_',' '),zone));
    }
    from.value=local;
    to.value=local==='UTC'?'America/New_York':'UTC';
    const formats=new Map();
    function wallTime(time,zone) {
        if (!formats.has(zone)) formats.set(zone,new Intl.DateTimeFormat('en-GB',{
            timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
        }));
        const p=Object.fromEntries(formats.get(zone).formatToParts(time).map(x=>[x.type,x.value]));
        return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
    }
    const minute=60000;
    const offset=(time,zone)=>Date.parse(wallTime(time,zone)+'Z')-time;
    function label(time,zone) {
        const m=offset(time,zone)/minute;
        const two=n=>String(Math.abs(n)).padStart(2,'0');
        return wallTime(time,zone).replace('T',' ')+' · '+zone+' (UTC'+(m<0?'-':'+')+two(Math.trunc(m/60))+':'+two(m%60)+')';
    }
    let instant;
    function update(preferred) {
        answer.value='';
        copy.disabled=true;
        byId('fold').hidden=true;
        instant=undefined;
        if (!when.value || !when.validity.valid) return status(t('请选择 1900 至 2099 年的时间。','Choose a time between 1900 and 2099.'),true);
        // Try offsets on both sides of a clock change and verify each local time.
        const wall=when.valueAsNumber;
        const offsets=new Set([-36,0,36].map(h=>offset(wall+h*3600000,from.value)));
        const matches=[...offsets].map(o=>wall-o).filter(ms=>wallTime(ms,from.value)===when.value).sort((a,b)=>a-b);
        if (!matches.length) return status(t('时钟跳过了此时间，请重新选择。','This local time was skipped. Choose another time.'),true);
        byId('fold').hidden=matches.length<2;
        if (matches.length===1 || preferred!==undefined) occurrence.selectedIndex=Math.max(0,matches.indexOf(preferred));
        instant=matches[occurrence.selectedIndex];
        answer.value=label(instant,to.value);
        status(label(instant,from.value));
        copy.disabled=false;
    }
    function setTime(time) {
        when.value=wallTime(time,from.value);
        update(time);
    }
    byId('now').onclick=()=>setTime(Math.floor(Date.now()/minute)*minute);
    byId('swap').onclick=()=>{
        [from.value,to.value]=[to.value,from.value];
        if (instant===undefined) update(); else setTime(instant);
    };
    main.oninput=()=>update();
    copy.onclick=async()=>{
        try { await navigator.clipboard.writeText(answer.value); status(t('已复制','Copied')); }
        catch { status(t('请手动复制','Copy the result manually.')); }
    };
    byId('now').click();
})();
