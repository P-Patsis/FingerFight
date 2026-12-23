export function exportableLab(state) {
  return state.report?.runs?.length || state.isolation?.stages?.length || state.trackingDiagnostics?.length || state.acquisition?.length || state.cameraX?.length;
}

export function reportPayload(state) {
  return JSON.stringify({
    report: state.report ?? null, isolation: state.isolation ?? null,
    nativeFailure: state.nativeFailure ?? null, trackingDiagnostics: state.trackingDiagnostics ?? [],
    ...(state.acquisition?{acquisition:state.acquisition}:{}), ...(state.cameraX?{cameraX:state.cameraX}:{}),
  }, null, 2);
}

export function bindReportExport(readState, root = document) {
  const element = id => root.getElementById(id);
  const status = element('exportStatus');
  const manual = element('copy');
  const controls = {record:'copy', shareReport:'share', saveReport:'save'};
  const update = () => {
    const enabled = !!exportableLab(readState());
    for (const id of Object.keys(controls)) element(id).disabled = !enabled;
  };

  for (const [id, action] of Object.entries(controls)) {
    element(id).onclick = async () => {
      const state = readState();
      if (!exportableLab(state)) return;
      const json = reportPayload(state);
      const reportId = state.report?.id;
      const filename = 'FingerFight-report'+(/^[0-9a-f-]{36}$/.test(reportId) ? '-'+reportId : '')+'.json';
      const native = globalThis.Capacitor?.Plugins?.LabReport;
      try {
        if (native) {
          const result = await native[action]({json, filename});
          status.textContent = result?.cancelled ? 'Save cancelled.' :
            {copy:'Report copied.',share:'Share sheet opened.',save:'JSON saved.'}[action];
          return;
        }
        if (action === 'copy') {
          await navigator.clipboard.writeText(json);
          status.textContent = 'Report copied.';
        } else if (action === 'share') {
          const file = new File([json],filename,{type:'application/json'});
          if (navigator.canShare?.({files:[file]})) await navigator.share({files:[file]});
          else if (navigator.share) await navigator.share({title:'Finger Fight report',text:json});
          else throw Error('Sharing is unavailable in this browser.');
          status.textContent = 'Report shared.';
        } else {
          const url = URL.createObjectURL(new Blob([json],{type:'application/json'}));
          const link = root.createElement('a');
          link.href=url;
          link.download=filename;
          root.body.append(link);
          link.click();
          link.remove();
          setTimeout(()=>URL.revokeObjectURL(url),30000);
          status.textContent = 'JSON download requested.';
        }
      } catch (error) {
        if (error?.name === 'AbortError') { status.textContent = 'Export cancelled.'; return; }
        manual.hidden=false;
        manual.value=json;
        manual.focus({preventScroll:true});
        manual.select();
        manual.scrollIntoView({block:'nearest'});
        status.textContent = 'Automatic export unavailable. The JSON is selected below for manual copying.';
      }
    };
  }
  update();
  return update;
}
