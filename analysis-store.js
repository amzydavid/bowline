export function setupAnalysisStore({getReport,openReport}){
  const $=id=>document.getElementById(id),status=$('storage-status'),save=$('save-analysis'),history=$('analysis-history');
  let available=false,saving=false,savedReport=null,refreshVersion=0;
  const controls=()=>{save.disabled=!available||saving||!getReport()||getReport()===savedReport;};
  async function api(path,options={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try{
      const response=await fetch('/api/'+path,{...options,signal:controller.signal,headers:{'Content-Type':'application/json',...options.headers}});
      if(!response.ok){let detail;try{detail=(await response.json()).error;}catch{}throw new Error(detail||`Request failed (${response.status})`);}
      return response.status===204?null:response.json();
    }finally{clearTimeout(timer);}
  }
  function showSaved(data){
    history.replaceChildren();
    if(!data.reviews?.length){const li=document.createElement('li');li.textContent='No saved analyses yet. Analyze a clip, then save the report.';history.append(li);return;}
    for(const item of data.reviews){
      const li=document.createElement('li'),open=document.createElement('button'),remove=document.createElement('button'),description=document.createElement('span');
      open.type=remove.type='button';open.textContent='Open report';remove.textContent='Delete';remove.className='quiet-button';remove.setAttribute('aria-label',`Delete analysis for ${item.source?.filename||'clip'}`);
      description.textContent=`${item.source?.filename||'Clip'} · ${item.context?.string||'Unspecified'} string · ${new Date(item.createdAt).toLocaleString()}`;
      open.addEventListener('click',async()=>{
        open.disabled=true;
        try{const stored=await api(`reviews/${encodeURIComponent(item.id)}`);openReport(stored.report);savedReport=stored.report;status.textContent='Saved report opened. Evidence can seek only when the original video is selected.';controls();}
        catch(error){status.textContent=`Could not open report: ${error.message}`;}finally{open.disabled=false;}
      });
      remove.addEventListener('click',async()=>{
        remove.disabled=true;
        try{await api(`reviews/${encodeURIComponent(item.id)}`,{method:'DELETE'});savedReport=null;await refresh();status.textContent='Saved analysis deleted from the local database.';controls();}
        catch(error){status.textContent=`Could not delete report: ${error.message}`;remove.disabled=false;}
      });
      li.append(description,open,remove);history.append(li);
    }
  }
  async function refresh(){
    const run=++refreshVersion;
    try{await api('health');const data=await api('reviews');if(run!==refreshVersion)return;available=true;showSaved(data);status.textContent='Local database connected. Only reports and landmark coordinates are saved; video stays in your browser.';}
    catch{if(run!==refreshVersion)return;available=false;status.textContent='Database unavailable. Run python3 server.py to enable saved history. Analysis and JSON export still work.';}
    controls();
  }
  save.addEventListener('click',async()=>{
    const report=getReport();if(!report||saving||!available)return;
    saving=true;status.textContent='Saving the report to your local database…';controls();
    try{await api('reviews',{method:'POST',body:JSON.stringify(report)});savedReport=report;await refresh();status.textContent='Analysis saved locally. You can reopen it from history after refreshing the page.';}
    catch(error){status.textContent=`Could not save report: ${error.message}. You can still export JSON.`;}
    finally{saving=false;controls();}
  });
  $('refresh-history').addEventListener('click',refresh);
  refresh();return {reportChanged:controls};
}
