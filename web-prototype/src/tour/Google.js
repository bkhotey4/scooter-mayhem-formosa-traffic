// Google imagery lives in its own interactive viewer. The game sends only
// the parked position/heading, never samples imagery or saves panoramas.
export function panoramaUrl({lat,lng,heading}) {
  const url = new URL('https://www.google.com/maps/@');
  url.search = new URLSearchParams({api:'1',map_action:'pano',viewpoint:lat+','+lng,heading,pitch:'0'});
  return url.href;
}

let loading;
function loadMaps(key) {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (!loading) loading = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    window.tourMapsReady = () => { delete window.tourMapsReady; resolve(window.google.maps); };
    script.onerror = () => {
      script.remove(); loading = null; delete window.tourMapsReady;
      reject(new Error('Google Maps 未能連線，請確認網路後再試。'));
    };
    const url = new URL('https://maps.googleapis.com/maps/api/js');
    url.search = new URLSearchParams({key,v:'beta',loading:'async',callback:'tourMapsReady',language:'zh-TW',region:'TW'});
    script.src = url.href;
    document.head.appendChild(script);
  });
  return loading;
}

export function setupViewer(getPosition, brake) {
  const el = id => document.getElementById(id);
  const modal=el('explore'), host=el('maps'), status=el('status'), form=el('configure');
  const box=document.createElement('div');
  let key=import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || '';
  let position, generation=0, mode='street', pano, map, failed=false;
  function clear() {
    generation++;
    pano?.setVisible(false);
    host.replaceChildren();
  }
  window.gm_authFailure=()=>{
    failed=true; clear();
    status.textContent='Google Maps 授權失敗，請確認金鑰、網站限制與帳單設定後重新載入。仍可開啟外部街景。';
  };
  async function show(which) {
    mode=which;
    clear();
    const id=generation, active=()=>id===generation && modal.open;
    form.hidden=!!key;
    el('street').classList.toggle('accent', mode==='street');
    el('three').classList.toggle('accent', mode==='three');
    if(failed)return;
    if(!key) {
      status.textContent='已停車。可直接開啟 Google 街景，或使用已啟用 Maps JavaScript API 的金鑰在遊戲內查看。';
      return;
    }
    status.textContent='正在尋找附近影像…';
    const {lat,lng,heading}=position;
    try {
      const maps=await loadMaps(key);
      if(!active())return;
      if(mode==='street') {
        const {StreetViewService,StreetViewPanorama,StreetViewSource}=await maps.importLibrary('streetView');
        if(!active())return;
        const {data}=await new StreetViewService().getPanorama({
          location:{lat,lng},radius:80,sources:[StreetViewSource.OUTDOOR]
        });
        if(!active())return;
        host.replaceChildren(box);
        if(!pano)pano=new StreetViewPanorama(box,{visible:false,enableCloseButton:false});
        pano.setPano(data.location.pano);
        pano.setPov({heading,pitch:0});
        pano.setVisible(true);
        status.textContent='附近 80 公尺內的戶外街景 · 可拖曳轉向或點箭頭移動，回遊戲時仍在停車處。';
      } else {
        const {Map3DElement}=await maps.importLibrary('maps3d');
        if(!active())return;
        let altitude=0, range=430;
        try {
          const {ElevationService}=await maps.importLibrary('elevation');
          if(!active())return;
          const result=await new ElevationService().getElevationForLocations({locations:[{lat,lng}]});
          altitude=result.results[0].elevation;
        } catch { range=6500; }
        if(!active())return;
        const camera={center:{lat,lng,altitude},heading,range,tilt:54};
        if(!map) {
          map=new Map3DElement({...camera,mode:'HYBRID'});
          map.addEventListener('gmp-error',()=>{
            if(mode==='three' && modal.open)status.textContent='此裝置無法顯示 3D 地圖，請改用街景全景。';
          });
        } else Object.assign(map,camera);
        host.replaceChildren(map);
        status.textContent='停車處上空 · 拖曳旋轉、滾輪縮放。沒有立體建物的區域只顯示地形。';
      }
    } catch(err) {
      if(active())status.textContent=String(err?.code || err).includes('ZERO_RESULTS')
        ? '附近沒有戶外街景，請試試 3D 地圖。' : '影像無法載入，請確認網路與 Google Maps 服務權限，或開啟外部街景。';
    }
  }
  el('look').onclick=()=>{
    brake();
    position=getPosition();
    el('external').href=panoramaUrl(position);
    modal.showModal();
    show(mode);
  };
  el('three').onclick=()=>show('three');
  el('street').onclick=()=>show('street');
  el('back').onclick=()=>modal.close();
  modal.onclose=()=>{clear();brake();};
  form.onsubmit=e=>{
    e.preventDefault();
    key=el('key').value.trim(); el('key').value='';
    show(mode);
  };
  return ()=>modal.open;
}
