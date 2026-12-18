// Only coarse environment labels are shared with the form. Never pass saves or player identifiers.
function reportEnvironment(nav, standalone) {
  const ua = nav.userAgent;
  const os = /iPhone|iPad|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
    ? 'iOS / iPadOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '不明';
  const browser = /Edg(A|iOS)?\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /; wv\)/.test(ua) ? 'アプリ内ブラウザ'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '不明';
  return [os, browser, standalone ? 'ホーム画面アプリ（PWA）' : 'ブラウザ'];
}
function reportLink(formUrl, fields, version, nav, standalone) {
  const url = new URL(formUrl);
  const values = [version, ...reportEnvironment(nav, standalone)];
  fields.forEach((key, i) => url.searchParams.set('entry.' + key, values[i]));
  return url.href;
}

(() => {
  const form='https://docs.google.com/forms/d/e/1FAIpQLScOiRxdPuCMK8Ok-Z3Ppb-t4iKs93kD12P62p4kQky9Q_6yCw/viewform';
  const button=document.querySelector('.titleBottomline');
  const root=document.createElement('div');
  button.before(root);
  const ui=root.attachShadow({mode:'open'});
  ui.innerHTML=`<style>
    *{box-sizing:border-box}
    nav{display:flex;gap:8px;max-width:480px;margin:10px auto 0}
    a,button{font:600 13px system-ui;color:#def1ff;text-decoration:none;cursor:pointer}
    nav a,button,.open{display:flex;align-items:center;justify-content:center;gap:7px;background:#102536e8;border:1px solid #456078;min-height:44px;border-radius:9px;padding:6px}
    nav a{flex:1.4}nav button{flex:1}svg{width:18px;height:18px;stroke:#92dbea;fill:none;stroke-width:1.7;stroke-linejoin:round}
    dialog{width:min(92vw,390px);max-height:92dvh;background:linear-gradient(145deg,#153146,#091523);color:#edf7ff;border:1px solid #bfa372;border-radius:16px;padding:20px;font:14px/1.65 system-ui}
    dialog::backdrop{background:#020917cb}
    h2{font-size:20px;color:#ffe3a2;margin:0}p{color:#c4d9e9}
    dl{display:grid;grid-template-columns:auto 1fr;gap:7px;background:#071728;padding:12px;border-radius:8px}dd{margin:0;text-align:right;color:#84e2d6}
    .open{color:#301e0c;background:linear-gradient(120deg,#fff1c9,#deb36e);font-size:15px}
    dialog button{width:100%;margin-top:9px}dialog p a{text-decoration:underline}
    @media(max-width:360px){nav a,nav button{font-size:11px;gap:4px}}
  </style><nav aria-label="サポート">
    <button type="button"><svg viewBox="0 0 24 24"><path d="M4 3h16a2 2 0 0 1 2 2v12H9l-6 5V5zM12 6v5m0 2v2"/></svg>不具合報告</button>
    <a href="./privacy.html"><svg viewBox="0 0 24 24"><path d="M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6"/></svg>プライバシーポリシー</a>
  </nav><dialog aria-labelledby="reportTitle"><h2 id="reportTitle">不具合報告</h2>
  <p>Googleフォームを開くと、以下の情報がGoogleに渡り、回答欄に入力されます。誤りがあれば修正できます。</p>
  <dl></dl><p>選手名やセーブデータは含みません。返信先の入力は任意です。<a href="./privacy.html">情報の取り扱い</a></p>
  <a class="open" target="_blank" rel="noopener noreferrer">Googleフォームを開く ↗</a>
  <button type="button">閉じる</button></dialog>`;
  const dialog=ui.querySelector('dialog');
  dialog.querySelector('button').onclick=()=>dialog.close();
  ui.querySelector('nav button').onclick=()=>{
    const version=document.documentElement.dataset.appVersion, standalone=isInstalledPWA();
    const values=[version,...reportEnvironment(navigator,standalone)];
    const list=ui.querySelector('dl');
    list.replaceChildren();
    ['バージョン','OS','ブラウザ','起動方法'].forEach((label,i)=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=values[i];list.append(dt,dd);
    });
    ui.querySelector('.open').href=reportLink(form,[824252573,575268318,128153224,1606507699],version,navigator,standalone);
    dialog.showModal();
  };
})();
