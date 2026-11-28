// Shows the Arabic store to a phone that's set to Arabic, the first time someone lands on an English page.
// Once someone taps the language button, their choice wins. The ad tags stay on the address, and the site the visitor
// really came from is kept (a redirect would otherwise replace it with our own address).

export const LANG_CHOICE = "reeta-lang";
export const LANDING_REF = "reeta-ref";

/** Runs in the page before anything is shown (English pages only). */
export const PHONE_LANGUAGE_SCRIPT = `(function(){try{
if(localStorage.getItem("${LANG_CHOICE}"))return;
var l=(navigator.languages&&navigator.languages[0])||navigator.language||"";
if(!/^ar(-|$)/i.test(l))return;
var p=location.pathname;
if(p==="/ar"||p.indexOf("/ar/")===0)return;
if(document.referrer){var r=new URL(document.referrer);if(r.origin===location.origin)return;sessionStorage.setItem("${LANDING_REF}",document.referrer);}
location.replace("/ar"+(p==="/"?"":p)+location.search+location.hash);
}catch(e){}})();`;

/** The page the visitor came from, as it was before any language redirect. */
export function landingReferrer() {
  try {
    return window.sessionStorage.getItem(LANDING_REF) || document.referrer;
  } catch {
    return document.referrer;
  }
}
