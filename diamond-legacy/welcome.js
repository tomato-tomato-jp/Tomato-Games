// First-run guidance. Keep this preference outside career saves and backups.
(() => {
  const key = 'diamond-legacy.install-guide.seen';
  const installed = () => isInstalledPWA();
  if (installed()) return;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    *{box-sizing:border-box}
    dialog{position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,440px);max-width:100%;max-height:100vh;max-height:100dvh;border:0;background:none;color:#f5f7fc;font:14px system-ui,sans-serif;padding:12px 12px calc(14px + env(safe-area-inset-bottom));overscroll-behavior:contain}
    dialog::backdrop{background:linear-gradient(#02091622 19%,#020914cc 47%,#020913f7)}
    article{width:100%;background:linear-gradient(145deg,#163447,#0d1e2e 54%,#0a1724);border:1px solid #b7985e;border-radius:19px;overflow:hidden}
    header{padding:22px 19px 16px;background:linear-gradient(90deg,#0a192af7,#0c213a 40%,#0c213aa0 63%,#12304714),url(./art-v2/events/event-04.webp) right 20%/63% auto no-repeat;border-bottom:1px solid #97a7aa44}
    small{font:bold 10px Arial;letter-spacing:2px;color:#ffdc9b}
    h1{font-size:22px;line-height:1.45;margin:7px 0 0}
    section{padding:8px 18px 12px}
    div{display:flex;align-items:center;gap:13px;min-height:52px;border-bottom:1px solid #92bfd422;font-weight:bold}
    svg{color:#94dcee;flex:none}
    p{color:#c5d6e3;line-height:1.7;font-size:12px;margin:14px 0 16px}
    button{width:100%;cursor:pointer;min-height:48px;border:none;border-radius:9px;background:none;color:#d8e4ed;font:inherit;font-weight:bold;display:flex;align-items:center;justify-content:center;gap:9px}
    button:first-of-type{background:linear-gradient(110deg,#ffefc1,#d9ab62);border:1px solid #ffe4a7;color:#261b0c;font-size:15px}
    button svg{color:inherit;width:19px}
    b{color:#ffdc9b;font:16px Georgia}
    #how div{min-height:68px;font-size:13px}
    em{margin-left:auto;background:#4abf78;border-radius:16px;width:36px;padding:3px}
    em:after{content:'';display:block;background:white;border-radius:50%;width:16px;height:16px;margin-left:auto}
     [hidden]{display:none}
     @media(max-width:365px){section{padding-inline:12px}
    h1{font-size:20px}
    #how div{gap:7px}
    }
     
    @media(max-width:360px){#how div{font-size:12px}button{font-size:13px!important}}
  </style><dialog aria-label="ホーム画面への追加"><article id=intro>
<header>
<small>WELCOME</small>
<h1>ホーム画面に追加して<br>プレイしませんか？</h1>
</header>
<section>
<div>
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M4 21v-9L12 4l8 8v9h-6v-6h-4v6z"/>
</svg>アイコンからすぐに起動</div>
<div>
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>
</svg>画面を広く使ってプレイ</div>
<div>
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6"/>
</svg>Safariとは別にセーブを保存</div>
<p>Safariで始めたセーブは自動で引き継がれません。追加後はホーム画面からゲームを始めましょう。</p>
<button data-step="1">
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M8 10H4v12h16V10h-4 M12 15V2m-5 5 5-5 5 5"/>
</svg>ホーム画面への追加方法を見る</button>
<button data-step="2">ブラウザでプレイする</button>
</section>
</article>
<article id=how hidden>
<header>
<small>iPHONE 　/　 SAFARI</small>
<h1>ホーム画面に追加する</h1>
</header>
<section>
<div>
<b>01</b>
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M8 10H4v12h16V10h-4 M12 15V2m-5 5 5-5 5 5"/>
</svg>Safariの「共有」をタップ</div>
<div>
<b>02</b>
<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
<path d="M4 3h16v18H4z M7 12h10M12 7v10"/>
</svg>「ホーム画面に追加」を選択</div>
<div>
<b>03</b>「Webアプリとして開く」をオン<em>
</em>
</div>
<p>スイッチが表示されない場合はそのまま進み、最後に「追加」をタップします。ホーム画面に戻り、THE LEGACYのアイコンから起動してください。</p>
<button data-step="0">案内に戻る</button>
<button data-step="2">ブラウザでプレイする</button>
</section>
</article></dialog>`;
  const dialog = root.querySelector('dialog');
  const intro = root.querySelector('#intro');
  const how = root.querySelector('#how');
  const primary = intro.querySelector('button');
  const remember = () => {try { localStorage.setItem(key,'1'); } catch {}};

  function dismiss() {
    remember();
    dialog.close();
  }
  function show(help, settings=false) {
    if (installed()) return;

    intro.hidden = help;
    how.hidden = !help;
    how.querySelector('button').hidden = settings;
    how.querySelector('button:last-child').textContent = settings ? '設定に戻る' : 'ブラウザでプレイする';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    (help ? how : intro).querySelector('button:not([hidden])').focus({preventScroll:true});
  }
  if (!ios) {
    intro.querySelector('div:last-of-type').lastChild.textContent='ブラウザのタブを探さず再開';
    intro.querySelector('p').textContent='追加後はアイコンから起動してください。機種変更の前には設定から完全バックアップを保存しましょう。';
    how.querySelector('small').textContent='ANDROID  /  PC';
    const instructions=['ブラウザのメニューを開く','「アプリをインストール」または「ホーム画面に追加」を選択','追加を確認する'];
    how.querySelectorAll('div').forEach((row,i)=>row.replaceChildren(row.firstElementChild,instructions[i]));
    how.querySelector('p').textContent='項目が見つからない場合は、ChromeやEdgeでこのページを開くか、ブラウザのままプレイできます。';
    const refresh = () => primary.lastChild.textContent = installPrompt ? 'アプリをインストール' : 'ホーム画面への追加方法を見る';
    refresh();
    window.addEventListener('beforeinstallprompt', refresh);
  }
  dialog.addEventListener('cancel',remember);
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if (!button) return;
    if (button.dataset.step==='2') return dismiss();
    if (button.dataset.step==='0') return show(false);
    if (!ios && installPrompt) {
      dismiss();
      await installPWA();
      return;
    }
    show(true);
  });
  window.addEventListener('appinstalled',dismiss);
  document.getElementById('installApp').onclick=()=> {
    if (!ios && installPrompt) return installPWA();
    show(true,true);
  };
  try { if(localStorage.getItem(key)) return; } catch {}
  show(false);
})();
