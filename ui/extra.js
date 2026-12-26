(() => {
    const {main,byId,tool,status}=toolUI;
    const t=(zh,en)=>document.documentElement.lang==='en'?en:zh;
    const field=(title,content)=>'<label>'+title+content+'</label>';
    const select=(id,names)=>'<select id="'+id+'">'+names.map(n=>'<option>'+n+'</option>').join('')+'</select>';
    const toolbar=content=>'<div class="toolbar">'+content+'</div>';
    const copy='<button id="copy" class="primary">'+t('复制结果','Copy result')+'</button>';
    const swap='<button id="swap">'+t('交换','Swap')+'</button>';
    const setup=(controls,long=false)=>{
        main.innerHTML=controls+(long?'<textarea readonly id="answer" aria-label="'+t('结果','Result')+'"></textarea>':'<output id="answer"></output>')+
            toolbar('<p role="status" id="notice"></p>'+copy);
        byId('copy').onclick=async()=>{
            try {await navigator.clipboard.writeText(byId('answer').value);status(t('已复制','Copied'));}
            catch {status(t('请手动复制','Select and copy the result manually.'),true);}
        };
    };
    function show(value,error=''){
        byId('answer').value=value;
        byId('copy').disabled=!value;
        status(error,!!error);
    }
    if(tool==='date-difference'){
        const now=new Date();
        const date=offset=>new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+offset)).toISOString().slice(0,10);
        setup(toolbar(field(t('开始日期','Start date'),'<input type="date" id="start" value="'+date(0)+'">')+
            field(t('结束日期','End date'),'<input type="date" id="end" value="'+date(7)+'">')+
            field(t('包含首尾两天','Include both dates'),' <input type="checkbox" id="inclusive">')));
        main.oninput=()=>{
            const days=Math.abs(byId('end').valueAsNumber-byId('start').valueAsNumber)/86400000+Number(byId('inclusive').checked);
            const unit=(n,cn,en)=>n+t(' '+cn,' '+en+(n===1?'':'s'));
            show(Number.isFinite(days)?unit(days,'天','day')+' · '+unit(Math.floor(days/7),'周','week')+' '+unit(days%7,'天','day'):'');
        };
    } else if(tool==='unit-converter'){
        const units=[
            {m:1,ft:0.3048,cm:.01,mm:.001,km:1000,in:.0254,yd:.9144,mi:1609.344},
            {kg:1,lb:.45359237,g:.001,mg:.000001,oz:.028349523125,t:1000},
            {'°C':1,'°F':1,K:1},
            {MB:1e6,MiB:2**20,B:1,kB:1000,KiB:1024,GB:1e9,GiB:2**30,TB:1e12,TiB:2**40}
        ];
        setup(toolbar(field(t('类别','Quantity'),select('kind',t(['长度','质量','温度','数据容量'],['Length','Mass','Temperature','Data size'])))+
            field(t('数值','Value'),'<input type="number" step="any" id="value" value="1">')+
            field(t('从','From'),select('from',[]))+swap+field(t('到','To'),select('to',[]))));
        const kind=byId('kind'),from=byId('from'),to=byId('to');
        function populate(){
            const options=Object.keys(units[kind.selectedIndex]).map(x=>'<option>'+x+'</option>').join('');
            from.innerHTML=to.innerHTML=options;
            to.selectedIndex=1;
        }
        populate();
        main.oninput=e=>{
            if(e?.target===kind)populate();
            const n=byId('value').valueAsNumber, u=units[kind.selectedIndex];
            let result=n*(u[from.value]/u[to.value]);
            if(kind.selectedIndex===2 && from.value!==to.value){
                const c=[n,(n-32)*5/9,n-273.15][from.selectedIndex];
                result=[c,c*9/5+32,c+273.15][to.selectedIndex];
                if(Math.abs(result)<1e-12)result=0;
            }
            show(Number.isFinite(result)?Number(result.toPrecision(12))+' '+to.value:'');
        };
        byId('swap').onclick=()=>{[from.value,to.value]=[to.value,from.value];main.oninput();};
    } else if(tool==='case-converter'){
        setup(toolbar(field(t('转换方式','Letter case'),select('mode',['UPPERCASE','lowercase','Title Case']))+
            '<button id="clear">'+t('清空','Clear')+'</button>')+
            field(t('输入文本','Input'),'<textarea id="source"></textarea>'),true);
        byId('clear').onclick=()=>{byId('source').value='';main.oninput();byId('source').focus();};
        main.oninput=()=>show(byId('source').value.replace(/[A-Za-z]+(?:['’][a-zA-Z]+)*/g,w=>{
            const mode=byId('mode').selectedIndex;
            return mode===0?w.toUpperCase():mode===1?w.toLowerCase():w[0].toUpperCase()+w.slice(1).toLowerCase();
        }));
    } else {
        let ids=[];
        setup(toolbar(field(t('数量','Quantity'),'<input type="number" id="count" min="1" max="1000" required value="5">')+
            field(t('大写','Uppercase'),' <input type="checkbox" id="upper">')+
            field(t('保留连字符','Hyphens'),' <input type="checkbox" id="dash" checked>')+
            '<button class="primary" id="generate">'+t('重新生成','Regenerate')+'</button>'),true);
        function generate(){
            const count=byId('count');
            ids=count.validity.valid?Array.from({length:count.valueAsNumber},()=>{
                if(crypto.randomUUID)return crypto.randomUUID();
                const a=crypto.getRandomValues(new Uint8Array(16));
                a[6]=(a[6]&15)|64;
                a[8]=(a[8]&63)|128;
                return Array.from(a,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');
            }):[];
        }
        main.oninput=e=>{
            if(!e||e.target===byId('count'))generate();
            let text=ids.join('\n');
            if(!byId('dash').checked)text=text.replaceAll('-','');
            show(byId('upper').checked?text.toUpperCase():text,ids.length?'':t('请输入 1 到 1000 的整数','Enter an integer from 1 to 1000.'));
        };
        byId('generate').onclick=()=>main.oninput();
    }
    main.oninput();
})();