(() => {
  const key='utatan-theme';
  const system=window.matchMedia('(prefers-color-scheme: dark)');
  let preference=null;
  try { const saved=window.localStorage.getItem(key); if(saved==='light'||saved==='dark')preference=saved; } catch {}
  let current;
  function updateButtons(){
    document.querySelectorAll('[data-theme-toggle]').forEach(button=>{
      button.setAttribute('aria-pressed',String(current==='dark'));
      const label=current==='dark'?'ライトモードに切り替える':'ダークモードに切り替える';
      button.setAttribute('aria-label',label);
      button.setAttribute('title',label);
    });
  }
  function apply(){
    current=preference || (system.matches?'dark':'light');
    document.documentElement.dataset.theme=current;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',current==='dark'?'#151515':'#ffffff');
    updateButtons();
  }
  apply();
  document.addEventListener('DOMContentLoaded',updateButtons);
  document.addEventListener('click',event=>{
    if(!event.target.closest('[data-theme-toggle]'))return;
    preference=current==='dark'?'light':'dark';
    try { window.localStorage.setItem(key,preference); } catch {}
    apply();
  });
  system.addEventListener('change',()=>{if(!preference)apply();});
  window.addEventListener('storage',event=>{
    if(event.key!==key && event.key!==null)return;
    preference=event.newValue==='light'||event.newValue==='dark'?event.newValue:null;
    apply();
  });
})();
