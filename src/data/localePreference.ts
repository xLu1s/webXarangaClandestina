import { routes } from './routes';

/** Browser key written by the language switch before it navigates. */
export const LOCALE_STORAGE_KEY = 'clandestina-lang';

/**
 * Visitor default is Valencian, without moving indexed URLs.
 * Loading `/` with no saved Spanish choice sends the browser to `/va/`.
 * Every other path stays as published so crawlers and shared links keep their language.
 */
export function localeBootScript(): string {
  const key = JSON.stringify(LOCALE_STORAGE_KEY);
  const home = JSON.stringify(routes.home.es);
  const valencian = JSON.stringify(routes.home.va);
  return `(function(){
var KEY=${key};
var HOME=${home};
var VALENCIAN=${valencian};
document.addEventListener('click',function(event){
var node=event.target&&event.target.closest?event.target.closest('[data-set-locale]'):null;
if(!node)return;
var value=node.getAttribute('data-set-locale');
if(value!=='es'&&value!=='va')return;
try{localStorage.setItem(KEY,value);}catch(e){}
},true);
var stored=null;
try{stored=localStorage.getItem(KEY);}catch(e){}
var path=location.pathname||HOME;
if(path.length>1&&path.charAt(path.length-1)!=='/')path+='/';
if(path!==HOME||stored==='es')return;
try{document.documentElement.style.visibility='hidden';}catch(e){}
location.replace(VALENCIAN+location.search+location.hash);
})();`;
}
