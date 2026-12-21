(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const bridge = window.webdecompile;
  const start = $("start"), cancel = $("cancel"), input = $("url");
  const error = $("error"), results = $("results"), stats = $("stats");
  const stage = $("stage"), progress = $("progress"), track = $("track"), bar = $("bar");
  const badge = $("stateBadge"), badgeText = $("stateText");
  const steps = [...document.querySelectorAll(".steps li")];
  let last = null, running = false;

  function setBadge(state, label) {
    badge.dataset.state = state;
    badgeText.textContent = label;
  }
  function setStep(name, state) {
    const item = steps.find((step) => step.dataset.step === name);
    if (!item) return;
    item.classList.toggle("is-active", state === "active");
    item.classList.toggle("is-done", state === "done");
  }
  function resetSteps() {
    steps.forEach((step) => step.classList.remove("is-active", "is-done"));
  }
  function setBusy(value) {
    running = value;
    start.disabled = value;
    cancel.disabled = !value;
    input.disabled = value;
  }
  function renderCounts(counts = {}) {
    stats.replaceChildren();
    const order = ["html", "css", "js", "images", "fonts", "assets"];
    const keys = [...order.filter((key) => key in counts), ...Object.keys(counts).filter((key) => !order.includes(key))];
    if (!keys.length) {
      const empty = document.createElement("p");
      empty.className = "stats-empty";
      empty.textContent = "No public files were retrieved from this address.";
      stats.append(empty);
      return;
    }
    for (const key of keys) {
      const tile = document.createElement("div");
      tile.className = "stat";
      if (order.includes(key)) tile.dataset.kind = key;
      const count = document.createElement("strong");
      count.textContent = String(counts[key]);
      const label = document.createElement("span");
      label.className = "stat-label";
      const dot = document.createElement("i");
      dot.setAttribute("aria-hidden", "true");
      const names = {html:"HTML",css:"CSS",js:"JavaScript",images:"Images",fonts:"Fonts",assets:"Assets"};
      label.append(dot, document.createTextNode(names[key] || key));
      tile.append(count,label);
      stats.append(tile);
    }
  }
  function hostLabel(value) {
    try { return new URL(value).hostname; } catch { return String(value); }
  }
  async function inspect() {
    if (running) return;
    error.textContent = "";
    let url;
    try { url = new URL(input.value.trim()); } catch {}
    if (!url || !["http:","https:"].includes(url.protocol)) {
      error.textContent = "Enter a complete HTTP or HTTPS URL, such as https://example.com.";
      setBadge("error","Check URL");
      stage.textContent = "Check the website URL";
      progress.textContent = "Use a full public address before starting an inspection.";
      resetSteps();
      return;
    }
    if (!bridge?.inspect) {
      error.textContent = "Open WebDecompile in its desktop window to run an inspection.";
      return;
    }
    last = null;
    results.hidden = true;
    setBusy(true);
    setBadge("running","Inspecting");
    stage.textContent = "Starting inspection";
    progress.textContent = "Preparing to retrieve public resources.";
    track.classList.add("is-active");
    track.classList.remove("is-complete");
    bar.style.width = "0";
    resetSteps();
    setStep("retrieve","active");
    try {
      const result = await bridge.inspect(url.href);
      last = result;
      const report = result.report || {};
      $("title").textContent = report.title || "Website snapshot";
      $("site").textContent = report.website || url.href;
      renderCounts(report.counts || {});
      setStep("retrieve","done");
      setStep("organize","done");
      setStep("report","done");
      track.classList.remove("is-active");
      track.classList.add("is-complete");
      bar.style.width = "100%";
      results.hidden = false;
      const projectUrls = report.supabase?.projectUrls || [];
      if (!projectUrls.length) {
        $("supa").textContent = "No Supabase project URL was found in the inspected frontend resources.";
      } else {
        stage.textContent = "Inspecting Supabase references";
        progress.textContent = "Checking referenced Supabase projects…";
        const outcomes = [];
        for (const projectUrl of projectUrls) {
          try {
            const outcome = await bridge.supabaseExport(projectUrl,result.dir);
            outcomes.push(outcome.project+": "+outcome.tables+" tables, "+outcome.databaseFunctions+" SQL functions, "+outcome.edgeFunctions+" Edge Functions"+(outcome.unavailable?", "+outcome.unavailable+" unavailable":""));
          } catch (e) { const msg=e.message||"Inspection unavailable"; if(msg.startsWith("UPDATE_REQUIRED|APP-426|")){const detail=msg.split("|").slice(2).join("|"); alert(detail); try{await bridge.openUpdatePage()}finally{await bridge.quit()} return;} outcomes.push(hostLabel(projectUrl)+": "+msg); }
        }
        $("supa").textContent = "Supabase backend results — "+outcomes.join("; ")+".";
      }
      const retrieved = report.retrievedFiles?.length ?? 0;
      const unavailable = report.unavailableResources?.length ?? 0;
      stage.textContent = "Inspection complete";
      progress.textContent = retrieved+" files retrieved; "+unavailable+" unavailable.";
      setBadge("complete","Complete");
      results.scrollIntoView({behavior:"smooth",block:"nearest"});
    } catch (e) {
      const message = e?.message || "Inspection could not be completed.";
      error.textContent = message;
      const wasCancelled = /cancel/i.test(message);
      setBadge("error","Stopped");
      stage.textContent = wasCancelled ? "Inspection cancelled" : "Inspection stopped";
      progress.textContent = wasCancelled ? "No files were saved. Start again when ready." : "Check the address and connection, then try again.";
      track.classList.remove("is-active","is-complete");
      bar.style.width = "0";
      resetSteps();
    } finally { setBusy(false); }
  }
  start.addEventListener("click",inspect);
  input.addEventListener("keydown",(event)=>{if(event.key==="Enter")inspect();});
  input.addEventListener("input",()=>{if(error.textContent)error.textContent="";});
  cancel.addEventListener("click",()=>{
    if(!running || !bridge?.cancel)return;
    cancel.disabled=true;
    stage.textContent="Stopping inspection";
    progress.textContent="Finishing the current request before stopping…";
    bridge.cancel();
  });
  bridge?.onUpdateStatus?.((update)=>{
    if(!update)return;
    if(update.state==="available")progress.textContent="Update "+update.version+" found. Downloading in the background…";
    else if(update.state==="downloading")progress.textContent="Downloading update: "+update.percent+"%";
    else if(update.state==="current"&&!running)progress.textContent="WebDecompile is up to date.";
  });
  bridge?.onProgress?.((update)=>{
    if(!running || !update)return;
    if(update.stage){
      stage.textContent=update.stage;
      if(/writ|export|report/i.test(update.stage)){setStep("retrieve","done");setStep("organize","active");}
      else setStep("retrieve","active");
    }
    if(typeof update.done==="number")progress.textContent="Processed "+update.done+" files.";
  });
  $("folder").addEventListener("click",()=>{if(last)bridge.open(last.dir);});
  $("zip").addEventListener("click",()=>{if(last)bridge.zip(last.dir);});
  $("report").addEventListener("click",()=>{if(last)bridge.open(last.dir+"/reports");});
  const connectAccount = $("connectAccount");
  connectAccount.addEventListener("click", async () => {
    const key = $("accountKey").value.trim(), message = $("accountMessage"), box = $("accountProjects");
    message.textContent = ""; box.hidden = true;
    if (!key.startsWith("wd_live_")) { message.textContent = "Enter an API key generated from your WebDecompile account."; return; }
    connectAccount.disabled = true; connectAccount.textContent = "Connecting…";
    try {
      const result = await bridge.importAccountProjects(key);
      box.replaceChildren();
      if (!result.projects.length) { message.textContent = "Connected. No saved websites were found in this account yet."; return; }
      message.textContent = "Connected. Choose a saved website to inspect it on this device.";
      for (const project of result.projects) {
        const row = document.createElement("div"); row.className = "account-project-row";
        const info = document.createElement("div"), name = document.createElement("strong"), site = document.createElement("span");
        name.textContent = project.name; site.textContent = project.website_url; info.append(name,site);
        const button = document.createElement("button"); button.className = "btn btn-secondary"; button.textContent = "Inspect";
        button.addEventListener("click",()=>{input.value=project.website_url;inspect();});
        row.append(info,button); box.append(row);
      }
      box.hidden = false;
    } catch (e) { message.textContent = e.message || "Could not connect this account."; }
    finally { connectAccount.disabled = false; connectAccount.textContent = "Connect account"; }
  });
})();