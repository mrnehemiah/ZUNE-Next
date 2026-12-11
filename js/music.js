(() => {
 const audio=document.getElementById('audioPlayer');
 const playToggle=document.getElementById('playToggle');
 const seek=document.getElementById('seekBar');
 const volume=document.getElementById('volumeBar');
 const title=document.getElementById('nowTitle');
 const artist=document.getElementById('nowArtist');
 const current=document.getElementById('currentTime');
 const duration=document.getElementById('duration');
 const cards=[...document.querySelectorAll('.track-card')];
 let active=-1;
 const time=s=>{if(!Number.isFinite(s))return '0:00';return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
 function selectTrack(index,autoplay=true){
  const card=cards[index];if(!card)return;active=index;
  title.textContent=card.dataset.title;artist.textContent=card.dataset.artist;
  document.getElementById('playerArt').textContent=['◉','✳','✺','≈'][index]||'♫';
  audio.src=card.dataset.audio;seek.value=0;current.textContent='0:00';duration.textContent='0:00';
  if(autoplay){audio.play().then(()=>playToggle.textContent='Ⅱ').catch(()=>{playToggle.textContent='▶';artist.textContent='Audio preview haijapatikana. Jaribu tena.'})}
  else playToggle.textContent='▶';
 }
 cards.forEach((card,i)=>card.querySelector('.cover-play').addEventListener('click',()=>selectTrack(i)));
 document.querySelectorAll('.row-play').forEach(btn=>btn.addEventListener('click',()=>selectTrack(Number(btn.dataset.track))));
 playToggle.addEventListener('click',()=>{if(active<0){selectTrack(0);return}if(audio.paused){audio.play().then(()=>playToggle.textContent='Ⅱ').catch(()=>{});}else{audio.pause();playToggle.textContent='▶'}});
 audio.addEventListener('play',()=>playToggle.textContent='Ⅱ');
 audio.addEventListener('pause',()=>playToggle.textContent='▶');
 audio.addEventListener('loadedmetadata',()=>duration.textContent=time(audio.duration));
 audio.addEventListener('timeupdate',()=>{if(audio.duration){seek.value=audio.currentTime/audio.duration*100;current.textContent=time(audio.currentTime)}});
 seek.addEventListener('input',()=>{if(audio.duration)audio.currentTime=Number(seek.value)/100*audio.duration});
 volume.addEventListener('input',()=>audio.volume=Number(volume.value));audio.volume=.75;
 audio.addEventListener('ended',()=>{if(active<cards.length-1)selectTrack(active+1);else playToggle.textContent='▶'});
 document.getElementById('searchInput').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();let count=0;cards.forEach(c=>{const show=(c.dataset.title+' '+c.dataset.artist).toLowerCase().includes(q);c.hidden=!show;if(show)count++});document.getElementById('emptyState').hidden=count!==0});
 document.querySelectorAll('.nav-link').forEach(link=>link.addEventListener('click',()=>{document.querySelectorAll('.nav-link').forEach(a=>a.classList.remove('active'));link.classList.add('active')}));
 document.querySelector('.like-btn').addEventListener('click',e=>{e.currentTarget.textContent=e.currentTarget.textContent==='♡'?'♥':'♡';e.currentTarget.style.color=e.currentTarget.textContent==='♥'?'#ff7b9b':''});
 document.querySelectorAll('.history button').forEach((b,i)=>b.addEventListener('click',()=>{if(i===0)history.back();else history.forward()}));
})();