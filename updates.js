import { APP_VERSION } from './version.js?v=1.3.32';
export function compareVersions(a,b) {
  const left=String(a).split('.').map(Number),right=String(b).split('.').map(Number);
  for(let i=0;i<Math.max(left.length,right.length);i++){
    const difference=(left[i]||0)-(right[i]||0);
    if(difference)return Math.sign(difference);
  }
  return 0;
}
export function validRelease(value) {
  if (!value || typeof value.version!=='string' || !/^\d+\.\d+\.\d+$/.test(value.version) ||
    (value.build!==undefined && (typeof value.build!=='string' || !/^[a-zA-Z0-9._-]{1,100}$/.test(value.build)))) throw new Error('Não foi possível conferir a versão publicada');
  return {version:value.version,build:value.build || value.version};
}
export function newerRelease(release,currentVersion=APP_VERSION) { return compareVersions(release.version,currentVersion)>0; }
export function canApplyUpdate({latest,currentVersion=APP_VERSION,online=true,busy=false,safe=true}) {
  return !!latest && newerRelease(latest,currentVersion) && online && !busy && safe;
}
export function updateURL(base,release,time=Date.now()) {
  const url=new URL(base);
  url.searchParams.set('v',release.version);
  url.searchParams.set('t',String(time));
  url.searchParams.set('app-update',release.build);
  return url.href;
}
export async function fetchRelease({ fetcher = fetch, base = location.href, time = Date.now() } = {}) {
  const url = new URL('./version.json', base);
  url.searchParams.set('_', String(time));
  const response = await fetcher(url.href, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Não foi possível verificar atualizações agora');
  return validRelease(await response.json());
}
async function waitForActivation(registration) {
  const worker = registration.installing || registration.waiting;
  if (!worker || worker.state === 'activated') return;
  await new Promise((resolve, reject) => {
    const done = error => { clearTimeout(timer); worker.removeEventListener('statechange', changed); error ? reject(error) : resolve(); };
    const changed = () => { if (worker.state === 'activated') done(); else if (worker.state === 'redundant') done(new Error('A atualização não pôde ser instalada, tente novamente')); };
    const timer = setTimeout(() => done(new Error('A atualização demorou, tente novamente em instantes')), 20000);
    worker.addEventListener('statechange', changed); changed();
  });
}
export function watchAppUpdates({versionLabel,button,checkButton,status,canReload=()=>true,notify=()=>{},
  fetcher=fetchRelease,prepare=async()=>{
    const registration=await navigator.serviceWorker?.getRegistration();
    if(registration){await registration.update();await waitForActivation(registration);}
  },navigate=url=>location.replace(url),page=location,doc=document,win=window,net=navigator,now=Date.now}) {
  versionLabel.textContent=`Versão ${APP_VERSION}`;
  let latest=null,pending=null,busy=false,error='',disposed=false;
  const began=now();
  let automaticAllowed=!doc.hidden;
  // A late startup response must never reload a page the user has begun using
  const cancelAutomatic=()=>{automaticAllowed=false;};
  const visibility=()=>{if(doc.hidden)cancelAutomatic();};
  for(const event of ['pointerdown','keydown','input'])doc.addEventListener(event,cancelAutomatic,{once:true,capture:true});
  doc.addEventListener('visibilitychange',visibility);
  const safe=()=>canReload()&&!new URL(page.href).searchParams.has('code');
  const render=()=>{
    const available=latest&&newerRelease(latest);
    button.textContent=busy?'Atualizando…':'Atualizar o app';
    button.disabled=!canApplyUpdate({latest,online:net.onLine,busy,safe:safe()});
    button.classList.toggle('update-available',!!available);
    checkButton.disabled=busy||!!pending;
    status.textContent=busy?'Baixando a versão publicada, aguarde':pending?'Verificando…':error||(!net.onLine?'Sem internet, toque em Verificar quando estiver conectado':available?'Nova versão disponível':latest?'Atualizado':'Não foi possível verificar');
  };
  const apply=async(automatic=false)=>{
    if(disposed||!canApplyUpdate({latest,online:net.onLine,busy,safe:safe()}))return;
    if(automatic&&(!automaticAllowed||now()-began>3000))return;
    const release=latest;
    // Keep the marker in the URL if the hosting layer returns obsolete HTML
    if(automatic&&new URL(page.href).searchParams.get('app-update')===release.build){error='A versão nova ainda não carregou, tente atualizar novamente';render();return;}
    busy=true;render();
    try{
      await prepare();
      if(disposed||!safe()||!net.onLine||(automatic&&(!automaticAllowed||doc.hidden||now()-began>3000))){busy=false;render();return;}
      navigate(updateURL(page.href,release,now()));
    }catch(failure){error=failure.message||'Não foi possível atualizar';busy=false;render();if(!automatic)notify(error);}
  };
  const check=(automatic=false)=>{
    if(disposed||busy)return Promise.resolve(null);
    if(pending)return pending;
    pending=Promise.resolve().then(fetcher).then(value=>{latest=validRelease(value);error='';return latest;},failure=>{latest=null;error=failure.message||'Não foi possível verificar';return null;})
      .catch(failure=>{latest=null;error=failure.message;return null;})
      .then(async release=>{pending=null;if(!disposed){render();if(release&&automatic)await apply(true);}return release;});
    render();return pending;
  };
  const connectionChanged=()=>render();
  win.addEventListener('online',connectionChanged);win.addEventListener('offline',connectionChanged);
  checkButton.onclick=()=>{cancelAutomatic();return check(false);};
  button.onclick=()=>{cancelAutomatic();return apply(false);};
  render();
  const ready=check(true);
  return {ready,check:()=>check(false),render,dispose(){
    disposed=true;cancelAutomatic();
    for(const event of ['pointerdown','keydown','input'])doc.removeEventListener(event,cancelAutomatic,true);
    doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('online',connectionChanged);win.removeEventListener('offline',connectionChanged);
  }};
}
