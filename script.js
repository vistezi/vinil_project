const ICONS={ur:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17 17 7M8 7h9v9"/></svg>',play:'<svg class="icon icon-fill" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg class="icon icon-fill" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>'};
const FALLBACK_PRODUCTS = [
  {id:1,artist:'MILES DAVIS',title:'Kind of Blue',price:18900,category:'Классика',tag:'ВЫБОР SIDE B',format:'LP · 180 g',image:'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&w=800&q=85'},
  {id:2,artist:'THE CURE',title:'Disintegration',price:22900,category:'Новинки',tag:'НОВИНКА',format:'2LP · Gatefold',image:'https://upload.wikimedia.org/wikipedia/en/thumb/b/b8/CureDisintegration.jpg/500px-CureDisintegration.jpg'},
  {id:3,artist:'NIRVANA',title:'Nevermind',price:20500,category:'Классика',tag:'КУЛЬТОВОЕ',format:'LP · Reissue',image:'https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?auto=format&fit=crop&w=800&q=85'},
  {id:4,artist:'TYLER, THE CREATOR',title:'IGOR',price:24900,category:'Инди',tag:'ЦВЕТНОЙ ВИНИЛ',format:'LP · Pink Vinyl',image:'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?auto=format&fit=crop&w=800&q=85'},
  {id:5,artist:'WES ANDERSON',title:'The Grand Budapest Hotel',price:21500,category:'Саундтреки',tag:'SOUNDTRACK',format:'LP · Original score',image:'https://images.unsplash.com/photo-1619983081563-430f63602796?auto=format&fit=crop&w=800&q=85'},
  {id:6,artist:'RADIOHEAD',title:'In Rainbows',price:19800,category:'Инди',tag:'ФАНАТСКИЙ ФАВОРИТ',format:'LP · 45 RPM',image:'https://images.unsplash.com/photo-1605379399642-870262d3d051?auto=format&fit=crop&w=800&q=85'},
  {id:7,artist:'FLEETWOOD MAC',title:'Rumours',price:16900,category:'Used',tag:'USED · VG+',format:'LP · Проверено',image:'https://images.unsplash.com/photo-1571330735066-03aaa9429d89?auto=format&fit=crop&w=800&q=85'},
  {id:8,artist:'DAFT PUNK',title:'Discovery',price:25900,category:'Новинки',tag:'ДЛЯ ТАНЦЕВ',format:'2LP · Reissue',image:'https://images.unsplash.com/photo-1598387993281-cecf8b71a8f8?auto=format&fit=crop&w=800&q=85'},
  {id:9,artist:'QUEEN',title:'The Game',year:1980,genre:'Rock',price:22900,category:'Классика',tag:'КУЛЬТОВОЕ',format:'LP · Reissue',image:'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/0e/93/88/0e9388c0-c842-56dc-311c-417e9c07db85/602527717517.jpg/600x600bb.jpg'},
  {id:10,artist:'THE BEATLES',title:'Abbey Road',year:1969,genre:'Rock',price:24900,category:'Классика',tag:'КУЛЬТОВОЕ',format:'LP · Reissue',image:'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/df/db/61/dfdb615d-47f8-06e9-9533-b96daccc029f/18UMGIM31076.rgb.jpg/600x600bb.jpg'}
];
const products = [];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₸';
let cart = JSON.parse(localStorage.getItem('sideb-cart') || '{}');
let activeCategory = 'Все';
const grid = document.getElementById('productGrid');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const toast = document.getElementById('toast');
let toastTimer;
function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2400)}
function saveCart(){localStorage.setItem('sideb-cart',JSON.stringify(cart));renderCart();}
function filteredProducts(){let term=searchInput.value.trim().toLowerCase();let list=products.filter(p=>(activeCategory==='Все'||p.category===activeCategory)&&`${p.artist} ${p.title} ${p.category}`.toLowerCase().includes(term));switch(sortSelect.value){case'price-up':list.sort((a,b)=>a.price-b.price);break;case'price-down':list.sort((a,b)=>b.price-a.price);break;case'name':list.sort((a,b)=>a.title.localeCompare(b.title));}return list}
function renderProducts(){const list=filteredProducts();grid.innerHTML=list.map(p=>`<article class="product-card"><div class="product-image"><img src="${esc(p.image)}" alt="Обложка пластинки ${esc(p.artist)} — ${esc(p.title)}" loading="lazy"><span class="product-tag">${esc(p.tag)}</span><button class="quick-add" data-add="${p.id}" aria-label="Добавить ${esc(p.title)} в корзину"${p.soldOut?' disabled':''}>+</button></div><div class="product-artist">${esc(p.artist)}</div><div class="product-meta"><div><h3 class="product-title">${esc(p.title)}</h3><div class="product-format">${esc(p.format)}</div></div><div class="product-price">${money(p.price)}</div></div></article>`).join('');document.getElementById('resultsCount').textContent=`${list.length} ПОЗИЦИЙ`;document.getElementById('emptyState').hidden=list.length!==0;}
function addToCart(id){cart[id]=(cart[id]||0)+1;saveCart();notify('Добавлено в твою подборку');}
const vinylTrack=document.getElementById('vinylTrack');
const vinylDetails=document.getElementById('vinylDetails');
const vinylStage=document.getElementById('vinylStage');
let selectedVinyl=0;
let wheelLocked=false;
const turntableDeck=document.getElementById('turntableDeck');
const turntableLabel=document.getElementById('turntableLabel');
const turntableState=document.getElementById('turntableState');
const putOnTurntable=document.getElementById('putOnTurntable');
const playerAlbumArtist=document.getElementById('playerAlbumArtist');
const playerAlbumTitle=document.getElementById('playerAlbumTitle');
const playerStatus=document.getElementById('playerStatus');
const playerTrackList=document.getElementById('playerTrackList');
const currentTrackTitle=document.getElementById('currentTrackTitle');
const currentTrackArtist=document.getElementById('currentTrackArtist');
const previewSource=document.getElementById('previewSource');
const previousTrackButton=document.getElementById('previousTrack');
const togglePlayback=document.getElementById('togglePlayback');
const nextTrackButton=document.getElementById('nextTrack');
const audioProgress=document.getElementById('audioProgress');
const currentTime=document.getElementById('currentTime');
const totalTime=document.getElementById('totalTime');
const audioVolume=document.getElementById('audioVolume');
const previewAudio=document.getElementById('previewAudio');
const supportsApplePreview=previewAudio.canPlayType('audio/mp4; codecs="mp4a.40.2"')!=='';
const previewTracksByAlbum=new Map();
const failedPreviewUrls=new Set();
let activePreviewTracks=[];
let activePreviewIndex=-1;
let activePreviewUrl='';
let activeAlbumRequest=null;
let audioIsReady=false;
let deckShouldSpin=false;
let deckPlacementTimer;
previewAudio.volume=Number(audioVolume.value);
previewAudio.preload='metadata';

function formatAudioTime(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return'0:00';
  const minutes=Math.floor(seconds/60);
  return`${minutes}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
}
function setPlaybackControlsEnabled(enabled){
  const canPlay=enabled&&supportsApplePreview;
  togglePlayback.disabled=!canPlay;
  audioProgress.disabled=!canPlay;
  previousTrackButton.disabled=!canPlay||activePreviewTracks.length<2;
  nextTrackButton.disabled=!canPlay||activePreviewTracks.length<2;
}
function setPlaybackButton(isPlaying){
  togglePlayback.innerHTML=isPlaying?ICONS.pause:ICONS.play;
  togglePlayback.setAttribute('aria-label',isPlaying?'Пауза':'Воспроизвести');
}
function clearCurrentPreview(){
  previewAudio.pause();
  previewAudio.removeAttribute('src');
  previewAudio.load();
  activePreviewIndex=-1;
  activePreviewUrl='';
  audioIsReady=false;
  setPlaybackControlsEnabled(false);
  currentTrackTitle.textContent='Выбери композицию';
  currentTrackArtist.textContent='Официальный preview из iTunes Store';
  previewSource.hidden=true;
  previewSource.removeAttribute('href');
  audioProgress.value='0';
  audioProgress.max='0';
  currentTime.textContent='0:00';
  totalTime.textContent='0:00';
  setPlaybackButton(false);
}
function resetTurntable(){
  clearTimeout(deckPlacementTimer);
  deckPlacementTimer=undefined;
  deckShouldSpin=false;
  turntableDeck.classList.remove('is-setting','is-placed','is-spinning','is-armed');
  putOnTurntable.disabled=false;
  putOnTurntable.innerHTML='Поставить на проигрыватель <span>'+ICONS.ur+'</span>';
  turntableState.textContent='Ждёт пластинку';
}
function finishDeckPlacement(){
  deckPlacementTimer=undefined;
  turntableDeck.classList.remove('is-setting');
  turntableDeck.classList.add('is-placed');
  putOnTurntable.disabled=false;
  putOnTurntable.innerHTML='Пластинка на проигрывателе <span>✓</span>';
  turntableDeck.classList.toggle('is-spinning',deckShouldSpin);
  turntableDeck.classList.toggle('is-armed',deckShouldSpin);
  turntableState.textContent=deckShouldSpin?'Пластинка вращается':'Пластинка остановлена';
}
function animateRecordPlacement(){
  if(turntableDeck.classList.contains('is-placed'))return;
  if(deckPlacementTimer)return;
  putOnTurntable.disabled=true;
  putOnTurntable.textContent='Ставим пластинку…';
  turntableState.textContent='Пластинка устанавливается';
  turntableDeck.classList.remove('is-setting');
  void turntableDeck.offsetWidth;
  turntableDeck.classList.add('is-setting');
  const placementDelay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:760;
  deckPlacementTimer=setTimeout(finishDeckPlacement,placementDelay);
}
function updateTrackList(){
  playerTrackList.innerHTML='';
  activePreviewTracks.forEach((track,index)=>{
    const item=document.createElement('li');
    item.className='player-track-item';
    if(index===activePreviewIndex)item.classList.add('is-current');

    const copy=document.createElement('span');
    copy.className='player-track-copy';
    const title=document.createElement('span');
    title.className='player-track-title';
    title.textContent=track.trackName;
    const artist=document.createElement('span');
    artist.className='player-track-artist';
    artist.textContent=track.artistName;
    copy.append(title,artist);

    const duration=document.createElement('span');
    duration.className='player-track-duration';
    duration.textContent=track.trackTimeMillis?formatAudioTime(track.trackTimeMillis/1000):'Preview';

    const button=document.createElement('button');
    button.className='player-track-button';
    button.type='button';
    button.dataset.trackIndex=String(index);
    button.innerHTML=index===activePreviewIndex&& !previewAudio.paused?ICONS.pause:ICONS.play;
    button.setAttribute('aria-label',`Воспроизвести ${track.trackName}`);
    button.disabled=!supportsApplePreview||failedPreviewUrls.has(track.previewUrl);
    item.append(copy,duration,button);
    playerTrackList.append(item);
  });
}
function getOfficialPreviewUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&url.hostname==='audio-ssl.itunes.apple.com'?url.href:'';
  }catch{return''}
}
function getStoreUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&['music.apple.com','itunes.apple.com'].includes(url.hostname)?url.href:'';
  }catch{return''}
}
function setCurrentPreview(index,autoplay=false){
  const track=activePreviewTracks[index];
  if(!track||!track.previewUrl)return;
  if(index===activePreviewIndex&&track.previewUrl===activePreviewUrl){
    if(autoplay)playCurrentPreview();
    return;
  }
  previewAudio.pause();
  activePreviewIndex=index;
  activePreviewUrl=track.previewUrl;
  audioIsReady=false;
  setPlaybackControlsEnabled(false);
  setPlaybackButton(false);
  currentTrackTitle.textContent=track.trackName;
  currentTrackArtist.textContent=`${track.artistName} · preview из iTunes Store`;
  const storeUrl=getStoreUrl(track.trackViewUrl);
  previewSource.hidden=!storeUrl;
  if(storeUrl)previewSource.href=storeUrl;
  audioProgress.value='0';
  audioProgress.max='0';
  currentTime.textContent='0:00';
  totalTime.textContent='0:00';
  if(!supportsApplePreview){
    playerStatus.textContent='Этот браузер не поддерживает формат аудиопревью Apple (AAC). Открой страницу в браузере с поддержкой AAC.';
    updateTrackList();
    return;
  }
  playerStatus.textContent='Загружаем аудиофрагмент…';
  updateTrackList();
  previewAudio.src=track.previewUrl;
  if(autoplay)playCurrentPreview();
}
function playCurrentPreview(){
  const track=activePreviewTracks[activePreviewIndex];
  if(!supportsApplePreview||!track||!activePreviewUrl||failedPreviewUrls.has(activePreviewUrl))return;
  deckShouldSpin=true;
  if(!turntableDeck.classList.contains('is-placed'))animateRecordPlacement();
  else{
    turntableDeck.classList.add('is-spinning','is-armed');
    turntableState.textContent='Воспроизводится preview';
  }
  let playback;
  try{playback=previewAudio.play()}catch(error){
    deckShouldSpin=false;
    turntableState.textContent='Не удалось начать воспроизведение';
    playerStatus.textContent='Браузер не смог запустить аудио. Попробуй ещё раз.';
    return;
  }
  if(playback&&typeof playback.catch==='function'){
    playback.catch(error=>{
      if(activePreviewUrl!==track.previewUrl)return;
      if(error.name==='AbortError')return;
      deckShouldSpin=false;
      turntableDeck.classList.remove('is-spinning','is-armed');
      turntableState.textContent='Воспроизведение остановлено';
      setPlaybackButton(false);
      updateTrackList();
      playerStatus.textContent='Не удалось воспроизвести preview. Проверь подключение и попробуй ещё раз.';
    });
  }
}
function setAlbumTracks(product,tracks){
  if(products[selectedVinyl]!==product)return;
  activePreviewTracks=tracks;
  updateTrackList();
  if(!tracks.length){
    clearCurrentPreview();
    playerStatus.textContent='Для этого альбома в iTunes Store нет доступных аудиофрагментов.';
    return;
  }
  playerStatus.textContent=`Найдено ${tracks.length} официальных preview. Выбери композицию для прослушивания.`;
  setCurrentPreview(0);
}
function normalizeAlbumName(value){
  return value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
}
async function loadAlbumTracks(product){
  const cached=previewTracksByAlbum.get(product.id);
  if(cached){
    setAlbumTracks(product,cached);
    return;
  }
  if(activeAlbumRequest)activeAlbumRequest.abort();
  const controller=new AbortController();
  activeAlbumRequest=controller;
  playerStatus.textContent='Ищем официальные preview в iTunes Store…';
  activePreviewTracks=[];
  updateTrackList();
  clearCurrentPreview();
  try{
    const term=product.artist==='WES ANDERSON'?product.title:`${product.artist} ${product.title}`;
    const params=new URLSearchParams({term,entity:'song',country:'US',limit:'100'});
    const response=await fetch(`https://itunes.apple.com/search?${params}`,{signal:controller.signal});
    if(!response.ok)throw new Error(`iTunes Search API вернул ${response.status}`);
    const data=await response.json();
    if(activeAlbumRequest!==controller)return;
    const albumName=normalizeAlbumName(product.title);
    const matches=(Array.isArray(data.results)?data.results:[])
      .filter(result=>normalizeAlbumName(result.collectionName||'').startsWith(albumName))
      .filter(result=>product.category==='Саундтреки'||normalizeAlbumName(result.artistName||'').includes(normalizeAlbumName(product.artist)));
    const editions=new Map();
    matches.forEach(result=>{
      const key=String(result.collectionId||result.collectionName||'');
      const edition=editions.get(key)||{
        results:[],
        name:String(result.collectionName||''),
        normalizedName:normalizeAlbumName(result.collectionName||'')
      };
      edition.results.push(result);
      editions.set(key,edition);
    });
    const allEditions=[...editions.values()];
    const exactEditions=allEditions.filter(edition=>edition.normalizedName===albumName);
    const nonSingleEditions=allEditions.filter(edition=>!/\b(live|single)\b/i.test(edition.name));
    const standardEditions=nonSingleEditions.filter(edition=>!/\b(deluxe|expanded)\b/i.test(edition.name));
    const preferredEditions=exactEditions.length?exactEditions:standardEditions.length?standardEditions:nonSingleEditions.length?nonSingleEditions:allEditions;
    const bestEdition=preferredEditions.sort((a,b)=>{
      const aRemaster=/remaster/i.test(a.name)?0:1;
      const bRemaster=/remaster/i.test(b.name)?0:1;
      return aRemaster-bRemaster||b.results.length-a.results.length||a.normalizedName.length-b.normalizedName.length;
    })[0];
    let editionResults=bestEdition?bestEdition.results:[];
    const collectionId=bestEdition&&bestEdition.results[0].collectionId;
    if(collectionId){
      const lookupParams=new URLSearchParams({id:String(collectionId),entity:'song',country:'US'});
      const lookupResponse=await fetch(`https://itunes.apple.com/lookup?${lookupParams}`,{signal:controller.signal});
      if(!lookupResponse.ok)throw new Error(`iTunes lookup API вернул ${lookupResponse.status}`);
      const lookupData=await lookupResponse.json();
      if(activeAlbumRequest!==controller)return;
      const albumTracks=(Array.isArray(lookupData.results)?lookupData.results:[])
        .filter(result=>result.wrapperType==='track');
      if(albumTracks.length)editionResults=albumTracks;
    }
    const seenTracks=new Set();
    const tracks=editionResults
      .map(result=>({
        trackName:String(result.trackName||'').trim(),
        artistName:String(result.artistName||'').trim(),
        previewUrl:getOfficialPreviewUrl(result.previewUrl),
        trackViewUrl:result.trackViewUrl,
        trackTimeMillis:Number(result.trackTimeMillis)||0
      }))
      .filter(track=>{
        const key=normalizeAlbumName(track.trackName);
        if(!track.trackName||!track.artistName||!track.previewUrl||seenTracks.has(key))return false;
        seenTracks.add(key);
        return true;
      });
    previewTracksByAlbum.set(product.id,tracks);
    setAlbumTracks(product,tracks);
  }catch(error){
    if(activeAlbumRequest!==controller)return;
    console.error('Failed to load album previews:',error);
    playerStatus.textContent='Не удалось загрузить список preview. Проверь подключение к интернету и попробуй выбрать альбом снова.';
  }finally{
    if(activeAlbumRequest===controller)activeAlbumRequest=null;
  }
}
function syncPlayerAlbum(product){
  if(activeAlbumRequest){
    activeAlbumRequest.abort();
    activeAlbumRequest=null;
  }
  clearCurrentPreview();
  resetTurntable();
  activePreviewTracks=[];
  updateTrackList();
  playerAlbumArtist.textContent=product.artist;
  playerAlbumTitle.textContent=product.title;
  turntableLabel.src=product.image;
  turntableLabel.alt=`Обложка альбома ${product.artist} — ${product.title}`;
  loadAlbumTracks(product);
}
function stepPreviewTrack(direction){
  if(activePreviewTracks.length<2)return;
  const next=(activePreviewIndex+direction+activePreviewTracks.length)%activePreviewTracks.length;
  setCurrentPreview(next,!previewAudio.paused);
}
putOnTurntable.addEventListener('click',()=>{
  deckShouldSpin=true;
  animateRecordPlacement();
});
playerTrackList.addEventListener('click',event=>{
  const button=event.target.closest('[data-track-index]');
  if(button)setCurrentPreview(Number(button.dataset.trackIndex),true);
});
previousTrackButton.addEventListener('click',()=>{
  if(previewAudio.currentTime>3){
    previewAudio.currentTime=0;
    return;
  }
  stepPreviewTrack(-1);
});
nextTrackButton.addEventListener('click',()=>stepPreviewTrack(1));
togglePlayback.addEventListener('click',()=>{
  if(previewAudio.paused)playCurrentPreview();
  else previewAudio.pause();
});
audioProgress.addEventListener('input',()=>{
  if(audioIsReady&&Number.isFinite(previewAudio.duration))previewAudio.currentTime=Number(audioProgress.value);
});
audioVolume.addEventListener('input',()=>{previewAudio.volume=Number(audioVolume.value)});
previewAudio.addEventListener('canplay',()=>{
  if(!activePreviewUrl||previewAudio.currentSrc!==activePreviewUrl)return;
  audioIsReady=true;
  setPlaybackControlsEnabled(true);
  if(Number.isFinite(previewAudio.duration)){
    audioProgress.max=String(previewAudio.duration);
    totalTime.textContent=formatAudioTime(previewAudio.duration);
  }
  playerStatus.textContent='Preview готов к воспроизведению. Доступен только короткий фрагмент композиции.';
  updateTrackList();
});
previewAudio.addEventListener('timeupdate',()=>{
  if(!audioIsReady)return;
  audioProgress.value=String(previewAudio.currentTime);
  currentTime.textContent=formatAudioTime(previewAudio.currentTime);
});
previewAudio.addEventListener('play',()=>{
  setPlaybackButton(true);
  if(turntableDeck.classList.contains('is-placed')){
    deckShouldSpin=true;
    turntableDeck.classList.add('is-spinning','is-armed');
    turntableState.textContent='Воспроизводится preview';
  }
  updateTrackList();
});
previewAudio.addEventListener('pause',()=>{
  if(!previewAudio.paused)return;
  setPlaybackButton(false);
  if(activePreviewUrl){
    deckShouldSpin=false;
    turntableDeck.classList.remove('is-spinning','is-armed');
    if(turntableDeck.classList.contains('is-placed'))turntableState.textContent='Воспроизведение остановлено';
  }
  updateTrackList();
});
previewAudio.addEventListener('ended',()=>{
  if(!previewAudio.ended)return;
  deckShouldSpin=false;
  turntableDeck.classList.remove('is-spinning','is-armed');
  turntableState.textContent='Фрагмент завершён';
  playerStatus.textContent='Аудиофрагмент завершён. Выбери следующую композицию.';
  updateTrackList();
});
previewAudio.addEventListener('error',()=>{
  const failedUrl=activePreviewUrl;
  if(!failedUrl||previewAudio.currentSrc!==failedUrl)return;
  failedPreviewUrls.add(failedUrl);
  audioIsReady=false;
  setPlaybackControlsEnabled(false);
  deckShouldSpin=false;
  turntableDeck.classList.remove('is-spinning','is-armed');
  turntableState.textContent='Аудио недоступно';
  playerStatus.textContent='Не удалось загрузить этот preview. Попробуй другую композицию.';
  updateTrackList();
});

function renderVinyls(){
  vinylTrack.innerHTML=products.map((p,index)=>`<button class="vinyl-cover" type="button" data-vinyl="${index}" aria-label="Выбрать ${esc(p.artist)} — ${esc(p.title)}"><span class="vinyl-disc" aria-hidden="true"></span><img src="${esc(p.image)}" alt="" loading="lazy"></button>`).join('');
  updateVinylSelection();
}
function updateVinylSelection(updateInfo=true){
  const count=products.length;
  const product=products[selectedVinyl];
  if(!product)return;
  const step=parseFloat(getComputedStyle(vinylTrack).getPropertyValue('--cover-step'))||180;
  vinylTrack.querySelectorAll('[data-vinyl]').forEach((cover,index)=>{
    const offset=((index-selectedVinyl+count+(count/2))%count)-(count/2);
    const distance=Math.abs(offset);
    cover.style.transform=`translate(calc(-50% + ${offset*step}px), -50%) rotateY(${offset===0?0:offset>0?-36:36}deg) scale(${offset===0?1:Math.max(.58,1-distance*.12)})`;
    cover.style.opacity=distance>3?'0':'1';
    cover.style.zIndex=String(count-distance);
    cover.style.pointerEvents=distance>3?'none':'auto';
    cover.setAttribute('aria-pressed',String(offset===0));
    cover.setAttribute('aria-hidden',String(distance>3));
    cover.tabIndex=offset===0?0:-1;
  });
  document.getElementById('carouselCount').textContent=`${String(selectedVinyl+1).padStart(2,'0')} / ${String(count).padStart(2,'0')}`;
  if(!updateInfo)return;
  const albumInfo=[product.year?`Год выпуска: ${product.year}`:'',product.genre?`Жанр: ${product.genre}`:''].filter(Boolean).join(' · ');
  vinylDetails.innerHTML=`<div class="vinyl-album"><span class="vinyl-artist">${esc(product.artist)}</span><h3>${esc(product.title)}</h3><p>${esc(albumInfo||product.format)}</p></div><div class="vinyl-purchase"><strong>${money(product.price)}</strong><button class="dark-button" type="button" data-vinyl-add="${product.id}"${product.soldOut?' disabled':''}>${product.soldOut?'Нет в наличии':'Добавить в корзину'}</button></div>`;
  syncPlayerAlbum(product);
}
function moveVinyl(direction){selectedVinyl=(selectedVinyl+direction+products.length)%products.length;updateVinylSelection()}
let vinylResizeTimer;
window.addEventListener('resize',()=>{clearTimeout(vinylResizeTimer);vinylResizeTimer=setTimeout(()=>updateVinylSelection(false),100)});
function cartCount(){return Object.values(cart).reduce((sum,n)=>sum+n,0)}
function cartTotal(){return Object.entries(cart).reduce((sum,[id,n])=>sum+(products.find(p=>p.id===Number(id))?.price||0)*n,0)}
function renderCart(){const count=cartCount(),total=cartTotal();document.getElementById('cartCount').textContent=count;document.getElementById('panelCount').textContent=`(${count})`;document.getElementById('cartTotal').textContent=money(total);document.getElementById('checkoutTotal').textContent=money(total);const items=document.getElementById('cartItems');const entries=Object.entries(cart).filter(([,n])=>n>0);items.innerHTML=entries.length?entries.map(([id,n])=>{const p=products.find(x=>x.id===Number(id));if(!p)return'';return `<div class="cart-row"><img src="${esc(p.image)}" alt=""><div><h4>${esc(p.artist)} — ${esc(p.title)}</h4><p>${money(p.price)}</p><div class="quantity"><button data-quantity="${id}" data-change="-1" aria-label="Уменьшить количество">−</button><span>${n}</span><button data-quantity="${id}" data-change="1" aria-label="Увеличить количество">+</button></div></div><div class="cart-row-price">${money(p.price*n)}</div></div>`}).join(''):'<div class="empty-state">Корзина пока пустая.<br>Пора найти что-нибудь хорошее.</div>';}
function openCart(){document.getElementById('overlay').hidden=false;document.getElementById('cartPanel').classList.add('open');document.getElementById('cartPanel').setAttribute('aria-hidden','false');document.body.style.overflow='hidden'}
function closeCart(){document.getElementById('overlay').hidden=true;document.getElementById('cartPanel').classList.remove('open');document.getElementById('cartPanel').setAttribute('aria-hidden','true');document.body.style.overflow=''}
document.getElementById('categories').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;activeCategory=b.dataset.category;document.querySelectorAll('.category').forEach(x=>x.classList.toggle('active',x===b));renderProducts()});
searchInput.addEventListener('input',renderProducts);sortSelect.addEventListener('change',renderProducts);grid.addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b)addToCart(Number(b.dataset.add))});
vinylTrack.addEventListener('click',e=>{if(suppressCoverClick){e.preventDefault();return}const cover=e.target.closest('[data-vinyl]');if(cover){selectedVinyl=Number(cover.dataset.vinyl);updateVinylSelection()}});
vinylDetails.addEventListener('click',e=>{const button=e.target.closest('[data-vinyl-add]');if(button)addToCart(Number(button.dataset.vinylAdd))});
document.getElementById('carouselPrevious').addEventListener('click',()=>moveVinyl(-1));
document.getElementById('carouselNext').addEventListener('click',()=>moveVinyl(1));
let swipeStart=null;
let suppressCoverClick=false;
vinylStage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')swipeStart={x:e.clientX,y:e.clientY}});
vinylStage.addEventListener('pointerup',e=>{if(!swipeStart)return;const deltaX=e.clientX-swipeStart.x;const deltaY=e.clientY-swipeStart.y;swipeStart=null;if(Math.abs(deltaX)>45&&Math.abs(deltaX)>Math.abs(deltaY)){moveVinyl(deltaX<0?1:-1);suppressCoverClick=true;setTimeout(()=>{suppressCoverClick=false},0)}});
vinylStage.addEventListener('pointercancel',()=>{swipeStart=null});
vinylStage.addEventListener('wheel',e=>{if(wheelLocked)return;e.preventDefault();const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;moveVinyl(delta>0?1:-1);wheelLocked=true;setTimeout(()=>{wheelLocked=false},380)},{passive:false});
document.getElementById('cartItems').addEventListener('click',e=>{const b=e.target.closest('[data-quantity]');if(!b)return;const id=b.dataset.quantity;cart[id]=(cart[id]||0)+Number(b.dataset.change);if(cart[id]<=0)delete cart[id];saveCart()});
document.getElementById('openCart').addEventListener('click',openCart);document.getElementById('closeCart').addEventListener('click',closeCart);document.getElementById('overlay').addEventListener('click',closeCart);
document.getElementById('checkoutButton').addEventListener('click',()=>{if(!cartCount()){notify('Сначала добавь пластинку в корзину');return}closeCart();document.getElementById('checkoutDialog').showModal()});document.getElementById('closeCheckout').addEventListener('click',()=>document.getElementById('checkoutDialog').close());

/* Checkout validation: strict name, city and phone (+7 777 123 45 67) */
const NAME_RE=/^\p{L}[\p{L}\s'’-]*$/u;
const CITY_RE=/^\p{L}[\p{L}\s.'’-]*$/u;
function phoneDigits(raw){
  let digits=String(raw).replace(/\D/g,'');
  const hasPlus=String(raw).trim().startsWith('+');
  if(hasPlus&&digits.startsWith('7'))digits=digits.slice(1);
  if(digits.startsWith('8'))digits=digits.slice(1);
  else if(digits.length>10&&digits.startsWith('7'))digits=digits.slice(1);
  return digits.slice(0,10);
}
function formatPhone(digits){
  if(!digits)return '';
  const parts=[digits.slice(0,3),digits.slice(3,6),digits.slice(6,8),digits.slice(8,10)].filter(Boolean);
  return '+7 '+parts.join(' ');
}
function checkName(value){
  const v=value.replace(/\s+/g,' ').trim();
  if(v.length<2)return 'Введи имя, минимум 2 буквы';
  if(v.length>60)return 'Имя слишком длинное';
  if(!NAME_RE.test(v))return 'Имя может содержать только буквы, пробел и дефис';
  return '';
}
function checkPhone(value){
  const digits=phoneDigits(value);
  if(!digits)return 'Введи номер телефона';
  if(digits.length<10)return 'Номер неполный: нужно 10 цифр после +7';
  if(!/^[79]/.test(digits))return 'Мобильный номер начинается с 7 или 9, например +7 777 123 45 67';
  if(/^(\d)\1+$/.test(digits))return 'Проверь номер: похоже на случайные цифры';
  return '';
}
function checkCity(value){
  const v=value.replace(/\s+/g,' ').trim();
  if(v.length<2)return 'Введи город, минимум 2 буквы';
  if(v.length>60)return 'Название города слишком длинное';
  if(!CITY_RE.test(v))return 'Город может содержать только буквы, пробел и дефис';
  return '';
}
const checkoutChecks={customerName:checkName,phone:checkPhone,city:checkCity};
function showFieldError(input,message){
  const label=input.closest('label');
  let note=label.querySelector('.field-error');
  if(message){
    if(!note){note=document.createElement('p');note.className='field-error';note.id=input.name+'Error';note.setAttribute('role','alert');label.appendChild(note)}
    note.textContent=message;
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-errormessage',note.id);
  }else{
    if(note)note.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-errormessage');
  }
}
function validateField(input){
  const message=checkoutChecks[input.name](input.value);
  showFieldError(input,message);
  return !message;
}
(function(){
  const form=document.getElementById('checkoutForm');
  const phone=form.elements.phone;
  phone.addEventListener('focus',()=>{if(!phone.value){phone.value='+7 ';requestAnimationFrame(()=>phone.setSelectionRange(3,3))}});
  phone.addEventListener('blur',()=>{if(phone.value.trim()==='+7')phone.value=''});
  phone.addEventListener('input',()=>{
    const caret=phone.selectionStart??phone.value.length;
    const digitsBefore=phoneDigits(phone.value.slice(0,caret)).length;
    const formatted=formatPhone(phoneDigits(phone.value))||(phone.value.trim()?'+7 ':'');
    phone.value=formatted;
    let position=0,seen=0;
    while(position<formatted.length&&seen<digitsBefore){if(/\d/.test(formatted[position])&&position>=3)seen++;position++}
    if(!digitsBefore)position=formatted.length;
    phone.setSelectionRange(position,position);
    if(phone.hasAttribute('aria-invalid'))validateField(phone);
  });
  ['customerName','city'].forEach(name=>{
    const input=form.elements[name];
    input.addEventListener('input',()=>{if(input.hasAttribute('aria-invalid'))validateField(input)});
  });
  Object.keys(checkoutChecks).forEach(name=>form.elements[name].addEventListener('blur',e=>{if(e.target.value.trim()&&e.target.value.trim()!=='+7')validateField(e.target)}));
  form.addEventListener('reset',()=>Object.keys(checkoutChecks).forEach(name=>showFieldError(form.elements[name],'')));
  form.addEventListener('submit',e=>{
    const invalid=Object.keys(checkoutChecks).map(name=>form.elements[name]).filter(input=>!validateField(input));
    if(invalid.length){e.preventDefault();e.stopImmediatePropagation();invalid[0].focus()}
  },true);
})();
document.getElementById('checkoutForm').addEventListener('submit',async e=>{e.preventDefault();if(!cartCount()){notify('Корзина пуста');return}const form=e.currentTarget;const submit=form.querySelector('[type="submit"]');submit.disabled=true;submit.textContent='Отправляем…';const order={customer:{name:form.customerName.value.replace(/\s+/g,' ').trim(),phone:formatPhone(phoneDigits(form.phone.value)),city:form.city.value.replace(/\s+/g,' ').trim()},comment:form.comment.value.trim(),items:Object.entries(cart).map(([id,quantity])=>{const p=products.find(x=>x.id===Number(id));return{id:p.id,artist:p.artist,title:p.title,price:p.price,quantity}}),total:cartTotal(),currency:'KZT'};try{const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order)});const data=await response.json().catch(()=>null);if(!data)throw new Error('Сервер вернул не тот ответ. Открой сайт через запущенный сервер: http://localhost:3000');if(!response.ok)throw new Error(data.error||'Не удалось сохранить заказ');cart={};saveCart();form.reset();document.getElementById('checkoutDialog').close();notify(`Заказ №${data.orderId} сохранён. Скоро свяжемся!`)}catch(err){notify(err.message==='Failed to fetch'?'Сервер не запущен. Запусти npm start.':err.message)}finally{submit.disabled=false;submit.innerHTML='Отправить заказ <span>'+ICONS.ur+'</span>'}});
const requestDialog=document.getElementById('requestDialog');
document.getElementById('openRequest').addEventListener('click',()=>requestDialog.showModal());
document.getElementById('closeRequest').addEventListener('click',()=>requestDialog.close());
document.getElementById('requestForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const submit=form.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Отправляем…';const payload={name:form.elements.name.value.trim(),record:form.elements.record.value.trim(),contact:form.elements.contact.value.trim(),details:form.elements.details.value.trim()};try{const response=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await response.json().catch(()=>null);if(!data)throw new Error('Сервер вернул не тот ответ. Открой сайт через запущенный сервер: http://localhost:3000');if(!response.ok)throw new Error(data.error||'Не удалось отправить запрос');form.reset();requestDialog.close();notify(`Запрос ${data.requestId} сохранён. Напишем тебе!`)}catch(err){notify(err.message==='Failed to fetch'?'Сервер не запущен. Запусти npm start.':err.message)}finally{submit.disabled=false;submit.innerHTML='Отправить запрос <span>'+ICONS.ur+'</span>'}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCart();if(!document.querySelector('dialog[open]')&&!document.getElementById('cartPanel').classList.contains('open')&&!e.target.matches('input,textarea,select,[contenteditable="true"]')){if(e.key==='ArrowLeft')moveVinyl(-1);if(e.key==='ArrowRight')moveVinyl(1)}});bootCatalog();
async function bootCatalog(){
  let list=FALLBACK_PRODUCTS;
  try{
    const response=await fetch('/api/products',{cache:'no-store',signal:AbortSignal.timeout(4000)});
    if(response.ok){const data=await response.json();if(Array.isArray(data.products))list=data.products}
  }catch(error){/* no server (static hosting): keep the built-in catalog */}
  products.splice(0,products.length,...list);
  Object.keys(cart).forEach(id=>{if(!products.some(p=>p.id===Number(id)))delete cart[id]});
  localStorage.setItem('sideb-cart',JSON.stringify(cart));
  selectedVinyl=0;
  if(products.length){renderVinyls()}else{vinylDetails.textContent='Каталог пока пуст.'}
  renderProducts();renderCart();
}

/* Scroll reveal animation */
(function () {
  const targets = document.querySelectorAll('.hero-copy, .vinyl-heading, .vinyl-carousel, .turntable-heading, .turntable-layout, .section-heading, .catalog-tools, .quote-band p, .request-section > div');
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  targets.forEach((el) => { el.classList.add('reveal'); observer.observe(el); });
})();
