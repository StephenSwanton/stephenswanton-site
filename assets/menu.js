// Mobile menu: one button opens and closes the main navigation; Escape or choosing a link closes it.
(function(){var b=document.querySelector('.menu-btn'),n=document.getElementById('site-nav');if(!b||!n)return;
function set(o){n.classList.toggle('open',o);b.setAttribute('aria-expanded',String(o))}
b.addEventListener('click',function(){set(b.getAttribute('aria-expanded')!=='true')});
n.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&n.classList.contains('open')){set(false);b.focus()}});})();
