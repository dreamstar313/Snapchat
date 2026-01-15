(function(){
  function api(){
    return (window && window.snapify) ? window.snapify : null;
  }

  async function main(){
    const slider = document.getElementById("slider");
    const val = document.getElementById("val");

    // Always wire UI first so slider works even if IPC/preload isn't available.
    const syncVal = () => { val.textContent = String(slider.value); };
    slider.addEventListener("input", syncVal);
    slider.addEventListener("change", syncVal);
    syncVal();

    // Window controls (guarded)
    const a = api();
    const safeAction = (action) => {
      const s = api();
      if (s && typeof s.delayWindowAction === "function") return s.delayWindowAction(action);
    };
    document.getElementById("btnClose").addEventListener("click", () => safeAction("close"));
    document.getElementById("btnMin").addEventListener("click", () => safeAction("minimize"));
    document.getElementById("btnMax").addEventListener("click", () => safeAction("maximize"));

    // Load current value (guarded)
    try{
      const s = api();
      if (s && typeof s.getDelayMs === "function") {
        const st = await s.getDelayMs();
        const v = Math.max(0, Math.min(15, Number(st) || 0));
        slider.value = String(v);
        syncVal();
      }
    }catch(e){
      // ignore
    }

    document.getElementById("save").addEventListener("click", async () => {
      const s = api();
      const v = Math.max(0, Math.min(15, Number(slider.value) || 0));
      try{
        if (s && typeof s.setDelayMs === "function") await s.setDelayMs(v);
      }catch(e){
        // ignore
      }
      safeAction("close");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main);
  } else {
    main();
  }
})();